import { ProviderDriverKind } from "@t3tools/contracts";
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";
import * as Scope from "effect/Scope";
import * as SecureRandom from "effect/crypto/SecureRandom";
import * as FileSystem from "effect/FileSystem";
import * as Path from "effect/Path";
import * as ChildProcessSpawner from "effect/process/ChildProcessSpawner";
import * as EffectAcpErrors from "effect-acp/errors";

import * as HostProcess from "@t3tools/shared/HostProcess";
import { resolveSelfInvocation } from "@t3tools/shared/nodeRuntime";
import { mergeProviderInstanceEnvironment } from "@t3tools/provider-core/server/instanceEnvironment";
import * as ProviderEventLoggers from "@t3tools/provider-core/server/ProviderEventLoggers";
import * as McpProviderSessions from "@t3tools/provider-core/server/McpProviderSessions";
import * as ProviderHost from "@t3tools/provider-core/server/ProviderHost";
import * as IdAllocator from "@t3tools/provider-core/server/IdAllocator";
import {
  ProviderAdapterDriverCreateError,
  type ProviderAdapterDriver,
} from "@t3tools/provider-core/server/adapterDriver";
import * as AcpSessionRuntime from "@t3tools/provider-acp/server/AcpSessionRuntime";
import {
  AcpProviderCapabilitiesV2,
  makeAcpAdapterV2,
  type AcpAdapterV2RuntimeInput,
} from "@t3tools/provider-acp/server/adapter";
import { makeAcpNativeLoggerFactory } from "@t3tools/provider-acp/server/nativeLogging";

import { FreebuffSettings } from "../settings.ts";
import { parseFreebuffAcpMetadata } from "./adapterContract.ts";

/** Start a non-admitting ACP session to read the agent's authoritative metadata. */
export const inspectFreebuffAcpMetadata = Effect.fn("inspectFreebuffAcpMetadata")(
  function* (input: {
    readonly binaryPath: string;
    readonly cwd: string;
    readonly environment: NodeJS.ProcessEnv;
  }) {
    return yield* Effect.scoped(
      Effect.gen(function* () {
        const context = yield* Layer.build(
          AcpSessionRuntime.layer({
            spawn: {
              command: input.binaryPath,
              args: ["--acp"],
              cwd: input.cwd,
              env: input.environment,
            },
            cwd: input.cwd,
            clientInfo: { name: "t3-code", version: "0.0.0" },
          }),
        );
        const runtime = yield* Effect.service(AcpSessionRuntime.AcpSessionRuntime).pipe(
          Effect.provide(context),
        );
        const started = yield* runtime.start();
        yield* runtime.closeSession(started.sessionId).pipe(Effect.ignore);
        // A malformed v1 snapshot must fail the provider as a typed error, not a defect.
        return yield* Effect.try({
          try: () => parseFreebuffAcpMetadata(started.sessionSetupResult._meta),
          catch: () =>
            new EffectAcpErrors.AcpRequestError({
              code: -32603,
              errorMessage: "Freebuff returned invalid com.freebuff.v1 metadata.",
              method: "session/new",
            }),
        });
      }),
    );
  },
);

export const FREEBUFF_DRIVER_KIND = ProviderDriverKind.make("freebuff");

const makeFreebuffAcpRuntime = Effect.fn("makeFreebuffAcpRuntime")(function* (
  input: AcpAdapterV2RuntimeInput & {
    readonly binaryPath: string | undefined;
    readonly environment: NodeJS.ProcessEnv;
  },
): Effect.fn.Return<
  AcpSessionRuntime.AcpSessionRuntime["Service"],
  EffectAcpErrors.AcpError,
  ChildProcessSpawner.ChildProcessSpawner | SecureRandom.SecureRandom | Scope.Scope
> {
  const {
    binaryPath,
    environment,
    runtimePolicy: _runtimePolicy,
    processEnvironment,
    ...runtimeOptions
  } = input;
  const context = yield* Layer.build(
    AcpSessionRuntime.layer({
      ...runtimeOptions,
      spawn: {
        command: binaryPath || environment.T3CODE_FREEBUFF_CLI_PATH || "freebuff",
        args: ["--acp"],
        cwd: input.cwd,
        env: { ...environment, ...processEnvironment },
      },
      clientInfo: { name: "t3-code", version: "0.0.0" },
    }),
  );
  return yield* Effect.service(AcpSessionRuntime.AcpSessionRuntime).pipe(Effect.provide(context));
});

export type FreebuffAdapterV2DriverEnv =
  | ChildProcessSpawner.ChildProcessSpawner
  | SecureRandom.SecureRandom
  | FileSystem.FileSystem
  | Path.Path
  | IdAllocator.IdAllocatorV2
  | ProviderHost.ProviderHost
  | ProviderEventLoggers.ProviderEventLoggers
  | McpProviderSessions.McpProviderSessions;

export interface FreebuffAdapterV2Options {
  readonly instanceId: Parameters<typeof makeAcpAdapterV2>[0]["instanceId"];
  readonly config: FreebuffSettings;
  readonly environment: NodeJS.ProcessEnv;
  readonly onMetadataUpdate?: (
    metadata: NonNullable<ReturnType<typeof parseFreebuffAcpMetadata>>,
  ) => Effect.Effect<void>;
}

export const makeFreebuffAcpAdapterV2 = Effect.fn("makeFreebuffAcpAdapterV2")(function* (
  input: FreebuffAdapterV2Options,
) {
  const selfInvocation = yield* resolveSelfInvocation();
  const providerEventLoggers = yield* ProviderEventLoggers.ProviderEventLoggers;
  const makeNativeLogger = yield* makeAcpNativeLoggerFactory();
  return yield* makeAcpAdapterV2({
    instanceId: input.instanceId,
    flavor: {
      driver: FREEBUFF_DRIVER_KIND,
      runtimeHarness: "Freebuff",
      capabilities: AcpProviderCapabilitiesV2,
      makeRuntime: (runtimeInput) =>
        makeFreebuffAcpRuntime({
          ...runtimeInput,
          binaryPath: input.config.binaryPath,
          environment: { ...input.environment, ...runtimeInput.processEnvironment },
        }),
      onPromptResponse: (response) =>
        Effect.try({
          try: () => parseFreebuffAcpMetadata(response._meta),
          catch: () =>
            new EffectAcpErrors.AcpRequestError({
              code: -32603,
              errorMessage: "Freebuff returned invalid com.freebuff.v1 metadata.",
              method: "session/prompt",
            }),
        }).pipe(
          Effect.flatMap((metadata) =>
            metadata === undefined || input.onMetadataUpdate === undefined
              ? Effect.void
              : input.onMetadataUpdate(metadata),
          ),
        ),
    },
    selfInvocation,
    nativeLogging: (threadId) =>
      makeNativeLogger({
        nativeEventLogger: providerEventLoggers.native,
        provider: FREEBUFF_DRIVER_KIND,
        threadId,
      }),
  });
});

export const FreebuffAdapterV2Driver: ProviderAdapterDriver<
  FreebuffSettings,
  FreebuffAdapterV2DriverEnv
> = {
  driverKind: FREEBUFF_DRIVER_KIND,
  configSchema: FreebuffSettings,
  defaultConfig: () => ({}),
  create: Effect.fn("FreebuffAdapterV2Driver.create")(
    function* (input) {
      const hostEnvironment = yield* HostProcess.Environment;
      const environment = yield* mergeProviderInstanceEnvironment(
        input.environment,
        hostEnvironment,
      );
      return yield* makeFreebuffAcpAdapterV2({
        instanceId: input.instanceId,
        config: input.config,
        environment,
      });
    },
    (effect, input) =>
      effect.pipe(
        Effect.mapError(
          (cause) =>
            new ProviderAdapterDriverCreateError({
              driver: FREEBUFF_DRIVER_KIND,
              instanceId: input.instanceId,
              detail: "Failed to create the Freebuff ACP adapter.",
              cause,
            }),
        ),
      ),
  ),
};
