import { ProviderDriverKind, TextGenerationError } from "@t3tools/contracts";
import * as DateTime from "effect/DateTime";
import * as Effect from "effect/Effect";
import * as Stream from "effect/Stream";
import * as Schema from "effect/Schema";
import * as ChildProcessSpawner from "effect/process/ChildProcessSpawner";
import * as SecureRandom from "effect/crypto/SecureRandom";

import * as HostProcess from "@t3tools/shared/HostProcess";
import { mergeProviderInstanceEnvironment } from "@t3tools/provider-core/server/instanceEnvironment";
import * as ProviderHost from "@t3tools/provider-core/server/ProviderHost";
import { ProviderDriverError } from "@t3tools/provider-core/server/errors";
import { buildServerProvider } from "@t3tools/provider-core/server/snapshotProbe";
import { makeManagedServerProvider } from "@t3tools/provider-core/server/managedProvider";
import {
  defaultProviderContinuationIdentity,
  type ProviderDriver,
  type ProviderInstance,
} from "@t3tools/provider-core/server/driver";
import { withInstanceIdentity } from "@t3tools/provider-core/server/instanceIdentity";
import { makeManualOnlyProviderMaintenanceCapabilities } from "@t3tools/provider-core/server/maintenanceResolver";
import type { ProviderTextGeneration } from "@t3tools/provider-core/server/textGeneration";

import { FreebuffSettings } from "../settings.ts";
import {
  FREEBUFF_DRIVER_KIND,
  inspectFreebuffAcpMetadata,
  makeFreebuffAcpAdapterV2,
} from "./adapter.ts";
import type { FreebuffAdapterSnapshot } from "./adapterContract.ts";

const providerModelsFromMetadata = (metadata: FreebuffAdapterSnapshot) =>
  metadata.models.map((model) => ({
    slug: model.slug,
    name: model.name,
    isCustom: false,
    supportsTextGeneration: false,
    capabilities: model.capabilities ?? null,
    freebuffEligibility: model.eligibility,
    ...(model.usageMultiplier === undefined
      ? {}
      : { freebuffUsageMultiplier: model.usageMultiplier }),
  }));

const unsupportedTextGeneration: ProviderTextGeneration = (() => {
  const unsupported = (operation: string) =>
    Effect.fail(
      new TextGenerationError({
        operation,
        detail: "Freebuff does not provide application text generation.",
      }),
    );
  return {
    generateCommitMessage: () => unsupported("generateCommitMessage"),
    generatePrContent: () => unsupported("generatePrContent"),
    generateBranchName: () => unsupported("generateBranchName"),
    generateThreadTitle: () => unsupported("generateThreadTitle"),
    generateReviewGuide: () => unsupported("generateReviewGuide"),
    generateTranscriptionPostProcessing: () => unsupported("generateTranscriptionPostProcessing"),
  };
})();

const settingsWithDefaults = (
  settings: FreebuffSettings,
  environment: NodeJS.ProcessEnv,
): FreebuffSettings & { binaryPath: string } => ({
  ...settings,
  binaryPath: settings.binaryPath || environment.T3CODE_FREEBUFF_CLI_PATH || "freebuff",
});

export type FreebuffDriverEnv =
  | import("./adapter.ts").FreebuffAdapterV2DriverEnv
  | ChildProcessSpawner.ChildProcessSpawner
  | SecureRandom.SecureRandom
  | ProviderHost.ProviderHost;
// HostProcess.Environment/HomeDirectory/Platform are ambient `Context.Reference`s
// with defaults; listing them here would make the driver impossible to provide.

export const FreebuffDriver: ProviderDriver<FreebuffSettings, FreebuffDriverEnv> = {
  driverKind: FREEBUFF_DRIVER_KIND,
  metadata: {
    displayName: "Freebuff",
    supportsMultipleInstances: false,
  },
  configSchema: FreebuffSettings,
  defaultConfig: () => ({}),
  create: Effect.fn("FreebuffDriver.create")(
    function* ({ instanceId, displayName, accentColor, environment, enabled, config }) {
      const host = yield* ProviderHost.ProviderHost;
      const processEnvironment = yield* HostProcess.Environment;
      const homeDirectory = yield* HostProcess.HomeDirectory;
      const hostPlatform = yield* HostProcess.Platform;
      const spawner = yield* ChildProcessSpawner.ChildProcessSpawner;
      const secureRandom = yield* SecureRandom.SecureRandom;
      const mergedEnvironment = yield* mergeProviderInstanceEnvironment(
        environment,
        processEnvironment,
      ).pipe(
        Effect.provideService(HostProcess.HomeDirectory, homeDirectory),
        Effect.provideService(HostProcess.Platform, hostPlatform),
      );
      const effectiveConfig = settingsWithDefaults(config, mergedEnvironment);
      const continuationIdentity = defaultProviderContinuationIdentity({
        driverKind: FREEBUFF_DRIVER_KIND,
        instanceId,
      });
      const stampIdentity = withInstanceIdentity({
        instanceId,
        driverKind: FREEBUFF_DRIVER_KIND,
        displayName,
        accentColor,
        continuationGroupKey: continuationIdentity.continuationKey,
      });

      const checkProvider = Effect.gen(function* () {
        const checkedAt = yield* DateTime.now.pipe(Effect.map(DateTime.formatIso));
        if (!enabled) {
          return stampIdentity(
            buildServerProvider({
              driver: FREEBUFF_DRIVER_KIND,
              presentation: { displayName: "Freebuff" },
              enabled: false,
              checkedAt,
              models: [],
              probe: {
                installed: false,
                version: null,
                status: "warning",
                auth: { status: "unknown" },
                message: "Freebuff is disabled in T3 Code settings.",
              },
            }),
          );
        }
        const metadata = yield* inspectFreebuffAcpMetadata({
          binaryPath: effectiveConfig.binaryPath,
          cwd: host.paths.cwd,
          environment: mergedEnvironment,
        });
        const models = metadata ? providerModelsFromMetadata(metadata) : [];
        return stampIdentity({
          ...buildServerProvider({
            driver: FREEBUFF_DRIVER_KIND,
            presentation: { displayName: "Freebuff" },
            enabled: true,
            checkedAt,
            models,
            probe: {
              installed: true,
              version: null,
              status: "ready",
              auth: { status: "authenticated" },
              ...(metadata === undefined
                ? {
                    message:
                      "Freebuff is connected; this CLI version does not publish model metadata.",
                  }
                : {}),
            },
          }),
          ...(metadata === undefined
            ? {
                freebuffBalance: { state: "unavailable" as const },
                freebuffSession: { state: "unavailable" as const },
              }
            : { freebuffBalance: metadata.balance, freebuffSession: metadata.session }),
        });
      }).pipe(
        Effect.provideService(ChildProcessSpawner.ChildProcessSpawner, spawner),
        Effect.provideService(SecureRandom.SecureRandom, secureRandom),
        Effect.provideService(HostProcess.HomeDirectory, homeDirectory),
        Effect.provideService(HostProcess.Platform, hostPlatform),
      );

      const initialSnapshot = yield* checkProvider.pipe(
        Effect.mapError(
          (cause) =>
            new ProviderDriverError({
              driver: FREEBUFF_DRIVER_KIND,
              instanceId,
              detail: "Freebuff ACP startup failed. Check the CLI path and run `freebuff login`.",
              cause,
            }),
        ),
      );
      const snapshot = yield* makeManagedServerProvider({
        resolveMaintenance: () =>
          Effect.succeed(
            makeManualOnlyProviderMaintenanceCapabilities({
              provider: FREEBUFF_DRIVER_KIND,
              packageName: null,
            }),
          ),
        getSettings: Effect.succeed(effectiveConfig),
        streamSettings: Stream.empty,
        haveSettingsChanged: () => false,
        initialSnapshot: () => Effect.succeed(initialSnapshot),
        checkProvider: checkProvider.pipe(Effect.orDie),
        refreshInterval: "5 minutes",
        refreshOnInterval: true,
      }).pipe(
        Effect.mapError(
          (cause) =>
            new ProviderDriverError({
              driver: FREEBUFF_DRIVER_KIND,
              instanceId,
              detail: "Failed to initialize Freebuff provider state.",
              cause,
            }),
        ),
      );

      const publishMetadata = Effect.fn("FreebuffDriver.publishMetadata")(function* (
        metadata: FreebuffAdapterSnapshot,
      ) {
        const checkedAt = yield* DateTime.now.pipe(Effect.map(DateTime.formatIso));
        const current = yield* snapshot.getSnapshot;
        yield* snapshot.publishSnapshot({
          ...current,
          models: providerModelsFromMetadata(metadata),
          freebuffBalance: metadata.balance,
          freebuffSession: metadata.session,
          checkedAt,
        });
      });
      const orchestrationAdapter = yield* makeFreebuffAcpAdapterV2({
        instanceId,
        config: effectiveConfig,
        environment: mergedEnvironment,
        onMetadataUpdate: publishMetadata,
      }).pipe(
        Effect.mapError(
          (cause) =>
            new ProviderDriverError({
              driver: FREEBUFF_DRIVER_KIND,
              instanceId,
              detail: "Failed to create the Freebuff ACP adapter.",
              cause,
            }),
        ),
      );

      return {
        instanceId,
        driverKind: FREEBUFF_DRIVER_KIND,
        continuationIdentity,
        displayName,
        accentColor,
        enabled,
        snapshot,
        orchestrationAdapter,
        textGeneration: unsupportedTextGeneration,
      } satisfies ProviderInstance;
    },
    (effect, input) =>
      effect.pipe(
        Effect.mapError((cause) => {
          if (Schema.is(ProviderDriverError)(cause)) return cause;
          return new ProviderDriverError({
            driver: FREEBUFF_DRIVER_KIND,
            instanceId: input.instanceId,
            detail: "Freebuff provider initialization failed.",
            cause,
          });
        }),
      ),
  ),
};
