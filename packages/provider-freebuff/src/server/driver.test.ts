import { ProviderInstanceId } from "@t3tools/contracts";
import { ProviderDriverError } from "@t3tools/provider-core/server/errors";
import { assert, it } from "@effect/vitest";
import * as Effect from "effect/Effect";

import { FreebuffDriver } from "./driver.ts";

it.effect("keeps Freebuff unavailable without an authorized host interface", () =>
  Effect.gen(function* () {
    const error = yield* Effect.scoped(
      Effect.flip(
        FreebuffDriver.create({
          instanceId: ProviderInstanceId.make("freebuff"),
          displayName: undefined,
          environment: [],
          enabled: true,
          config: FreebuffDriver.defaultConfig(),
        }),
      ),
    );

    assert.instanceOf(error, ProviderDriverError);
    assert.include(error.detail, "no documented, authorized host interface is configured");
    assert.deepEqual(FreebuffDriver.defaultConfig(), {});
  }),
);
