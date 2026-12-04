import { makeBinaryPathSetting, makeProviderSettingsSchema } from "@t3tools/contracts";
import * as Schema from "effect/Schema";

export const FreebuffSettings = makeProviderSettingsSchema(
  {
    binaryPath: Schema.optionalKey(makeBinaryPathSetting("freebuff")).pipe(
      Schema.annotateKey({
        title: "Freebuff CLI path",
        description: "Path to the Freebuff CLI. Sign in with `freebuff login` on this machine.",
        providerSettingsForm: { placeholder: "freebuff", clearWhenEmpty: "omit" },
      }),
    ),
  },
  { order: ["binaryPath"] },
);
export type FreebuffSettings = typeof FreebuffSettings.Type;
