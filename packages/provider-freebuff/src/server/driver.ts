import { ProviderDriverKind } from "@t3tools/contracts";
import type { ProviderDriver } from "@t3tools/provider-core/server/driver";
import { ProviderDriverError } from "@t3tools/provider-core/server/errors";
import * as Effect from "effect/Effect";

import { FreebuffSettings } from "../settings.ts";

const DRIVER_KIND = ProviderDriverKind.make("freebuff");

const UNAVAILABLE_DETAIL =
  "Freebuff inference is unavailable: no documented, authorized host interface is configured.";

export const FreebuffDriver: ProviderDriver<FreebuffSettings> = {
  driverKind: DRIVER_KIND,
  metadata: {
    displayName: "Freebuff",
    supportsMultipleInstances: false,
  },
  configSchema: FreebuffSettings,
  defaultConfig: () => ({}),
  create: ({ instanceId }) =>
    Effect.fail(
      new ProviderDriverError({
        driver: DRIVER_KIND,
        instanceId,
        detail: UNAVAILABLE_DETAIL,
      }),
    ),
};
