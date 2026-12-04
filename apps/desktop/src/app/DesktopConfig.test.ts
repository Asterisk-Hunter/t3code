import { assert, it } from "@effect/vitest";
import * as Effect from "effect/Effect";

import * as DesktopConfig from "./DesktopConfig.ts";

it.effect.each([
  { env: {}, expected: true },
  { env: { T3CODE_DISABLE_AUTO_UPDATE: "true" }, expected: true },
  { env: { T3CODE_DISABLE_AUTO_UPDATE: "false" }, expected: false },
])("defaults automatic updates to disabled: $expected", ({ env, expected }) =>
  Effect.gen(function* () {
    const config = yield* DesktopConfig.DesktopConfig;
    assert.equal(config.disableAutoUpdate, expected);
  }).pipe(Effect.provide(DesktopConfig.layerTest(env))),
);
