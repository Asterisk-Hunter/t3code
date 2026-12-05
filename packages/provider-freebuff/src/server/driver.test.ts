import * as NodeCrypto from "@effect/platform-node/NodeCrypto";
import * as NodeServices from "@effect/platform-node/NodeServices";
import { expect, it } from "@effect/vitest";
import { ProviderInstanceId } from "@t3tools/contracts";
import * as IdAllocator from "@t3tools/provider-core/server/IdAllocator";
import * as McpProviderSessions from "@t3tools/provider-core/server/McpProviderSessions";
import * as ProviderEventLoggers from "@t3tools/provider-core/server/ProviderEventLoggers";
import * as TestProviderHost from "@t3tools/provider-testing/TestProviderHost";
import { writeFakeCli } from "@t3tools/provider-testing/fakeCli";
import * as Effect from "effect/Effect";
import * as Exit from "effect/Exit";
import * as FileSystem from "effect/FileSystem";
import * as Layer from "effect/Layer";

import { FreebuffDriver } from "./driver.ts";

const layerTest = Layer.mergeAll(
  TestProviderHost.layer({ runBackgroundWork: false }).pipe(
    Layer.provide(Layer.mergeAll(NodeServices.layer, NodeCrypto.layer)),
  ),
  NodeServices.layer,
  NodeCrypto.layer,
  IdAllocator.layer,
  McpProviderSessions.layer,
  Layer.succeed(
    ProviderEventLoggers.ProviderEventLoggers,
    ProviderEventLoggers.NoOpProviderEventLoggers,
  ),
);

interface FakeAgentOptions {
  /** Result returned for `session/new`; omit for a bare session with no `_meta`. */
  readonly sessionNew?: unknown;
  /** JSON-RPC error returned for `session/new`. */
  readonly sessionNewError?: { readonly code: number; readonly message: string };
  /** Exit before reading anything, simulating a CLI that dies on startup. */
  readonly exitImmediately?: boolean;
}

/** A minimal Freebuff-shaped ACP agent: NDJSON on stdio, nothing else. */
function fakeAgentSource(options: FakeAgentOptions): string {
  const sessionNew = options.sessionNewError
    ? `send({ jsonrpc: "2.0", id: message.id, error: ${JSON.stringify(options.sessionNewError)} });`
    : `send({ jsonrpc: "2.0", id: message.id, result: ${JSON.stringify(options.sessionNew ?? { sessionId: "fake-session" })} });`;
  return [
    'import { createInterface } from "node:readline";',
    options.exitImmediately ? "process.exit(1);" : "",
    'const send = (message) => process.stdout.write(JSON.stringify(message) + "\\n");',
    "const rl = createInterface({ input: process.stdin });",
    'rl.on("line", (line) => {',
    "  if (!line.trim()) return;",
    "  const message = JSON.parse(line);",
    "  if (message.id === undefined) return;",
    '  if (message.method === "initialize") {',
    '    send({ jsonrpc: "2.0", id: message.id, result: { protocolVersion: 1, agentCapabilities: { loadSession: false, promptCapabilities: {} }, agentInfo: { name: "Freebuff", version: "test" } } });',
    "    return;",
    "  }",
    '  if (message.method === "session/new") {',
    `    ${sessionNew}`,
    "    return;",
    "  }",
    '  if (message.method === "session/close" || message.method === "session/delete") {',
    '    send({ jsonrpc: "2.0", id: message.id, result: {} });',
    "    return;",
    "  }",
    '  send({ jsonrpc: "2.0", id: message.id, error: { code: -32601, message: "Method not found" } });',
    "});",
  ].join("\n");
}

const fakeFreebuff = (options: FakeAgentOptions) =>
  Effect.gen(function* () {
    const fileSystem = yield* FileSystem.FileSystem;
    const directory = yield* fileSystem.makeTempDirectoryScoped({
      prefix: "freebuff-driver-test-",
    });
    return writeFakeCli({ directory, name: "freebuff", source: fakeAgentSource(options) });
  });

const input = (binaryPath: string) => ({
  instanceId: ProviderInstanceId.make("freebuff-acp"),
  displayName: "Freebuff",
  enabled: true,
  environment: [],
  config: { binaryPath },
});

const freebuffMetadata = {
  models: [
    {
      slug: "free-model",
      name: "Free model",
      eligibility: "free",
      usageMultiplier: 0.5,
      capabilities: null,
    },
    {
      slug: "paid-model",
      name: "Paid model",
      eligibility: "paid",
    },
  ],
  balance: {
    state: "available",
    remaining: 7.5,
    unit: "Freebucks",
    checkedAt: "2026-12-04T00:00:00.000Z",
  },
  session: {
    state: "active",
    expiresAt: "2026-12-04T01:00:00.000Z",
    checkedAt: "2026-12-04T00:00:00.000Z",
  },
};

it("leaves the binary path unset so desktop resolution or PATH can supply it", () => {
  expect(FreebuffDriver.defaultConfig()).toEqual({});
});

it.layer(layerTest)("FreebuffDriver", (it) => {
  it.effect(
    "launches `freebuff --acp` and maps com.freebuff.v1 metadata into the provider snapshot",
    () =>
      Effect.gen(function* () {
        const binaryPath = yield* fakeFreebuff({
          sessionNew: {
            sessionId: "fake-session",
            _meta: { "com.freebuff.v1": freebuffMetadata },
          },
        });
        const instance = yield* FreebuffDriver.create(input(binaryPath));
        const snapshot = yield* instance.snapshot.refresh;

        expect(snapshot.status).toBe("ready");
        expect(snapshot.installed).toBe(true);
        expect(snapshot.auth).toEqual({ status: "authenticated" });
        expect(snapshot.models.map((model) => model.slug)).toEqual(["free-model", "paid-model"]);
        expect(snapshot.models[0]).toMatchObject({
          freebuffEligibility: "free",
          freebuffUsageMultiplier: 0.5,
          supportsTextGeneration: false,
        });
        expect(snapshot.models[1]).toMatchObject({ freebuffEligibility: "paid" });
        expect(snapshot.models[1]?.freebuffUsageMultiplier).toBeUndefined();
        expect(snapshot.freebuffBalance).toEqual(freebuffMetadata.balance);
        expect(snapshot.freebuffSession).toEqual(freebuffMetadata.session);
      }),
  );

  it.effect(
    "keeps an agent without the extension connected but reports metadata as unavailable",
    () =>
      Effect.gen(function* () {
        const binaryPath = yield* fakeFreebuff({});
        const instance = yield* FreebuffDriver.create(input(binaryPath));
        const snapshot = yield* instance.snapshot.refresh;

        expect(snapshot.status).toBe("ready");
        expect(snapshot.models).toEqual([]);
        expect(snapshot.message).toContain("does not publish model metadata");
        expect(snapshot.freebuffBalance).toEqual({ state: "unavailable" });
        expect(snapshot.freebuffSession).toEqual({ state: "unavailable" });
      }),
  );

  it.effect("ignores an unknown extension version instead of failing", () =>
    Effect.gen(function* () {
      const binaryPath = yield* fakeFreebuff({
        sessionNew: {
          sessionId: "fake-session",
          _meta: { "com.freebuff.v2": { models: "not our shape" } },
        },
      });
      const instance = yield* FreebuffDriver.create(input(binaryPath));
      const snapshot = yield* instance.snapshot.refresh;

      expect(snapshot.status).toBe("ready");
      expect(snapshot.models).toEqual([]);
      expect(snapshot.freebuffSession).toEqual({ state: "unavailable" });
    }),
  );

  it.effect("fails closed on malformed com.freebuff.v1 metadata", () =>
    Effect.gen(function* () {
      const binaryPath = yield* fakeFreebuff({
        sessionNew: {
          sessionId: "fake-session",
          _meta: { "com.freebuff.v1": { models: [{ slug: "free-model" }] } },
        },
      });
      const exit = yield* Effect.exit(FreebuffDriver.create(input(binaryPath)));

      expect(Exit.isFailure(exit)).toBe(true);
      expect(String(exit)).toContain("invalid com.freebuff.v1 metadata");
    }),
  );

  it.effect("surfaces an actionable login error without leaking credentials", () =>
    Effect.gen(function* () {
      const binaryPath = yield* fakeFreebuff({
        sessionNewError: {
          code: -32000,
          message:
            "Authentication required: Freebuff is not logged in. Run `freebuff login` and retry.",
        },
      });
      const exit = yield* Effect.exit(FreebuffDriver.create(input(binaryPath)));

      expect(Exit.isFailure(exit)).toBe(true);
      const rendered = String(exit);
      expect(rendered).toContain("freebuff login");
      expect(rendered).not.toMatch(/token|bearer|credential/i);
    }),
  );

  it.effect(
    "fails instead of reporting a ready provider when the CLI exits during the handshake",
    () =>
      Effect.gen(function* () {
        const binaryPath = yield* fakeFreebuff({ exitImmediately: true });
        const exit = yield* Effect.exit(FreebuffDriver.create(input(binaryPath)));

        expect(Exit.isFailure(exit)).toBe(true);
      }),
  );

  it.effect("fails instead of reporting a ready provider when the executable is missing", () =>
    Effect.gen(function* () {
      const fileSystem = yield* FileSystem.FileSystem;
      const directory = yield* fileSystem.makeTempDirectoryScoped({ prefix: "freebuff-missing-" });
      const exit = yield* Effect.exit(
        FreebuffDriver.create(input(`${directory}/definitely-not-freebuff`)),
      );

      expect(Exit.isFailure(exit)).toBe(true);
    }),
  );
});
