import { ProviderDriverKind } from "@t3tools/contracts";
import { defineProviderClient } from "@t3tools/provider-core/client";

import { FreebuffSettings } from "./settings.ts";

export const freebuffClient = defineProviderClient({
  driverKind: ProviderDriverKind.make("freebuff"),
  label: "Freebuff",
  description:
    "Freebuff inference is unavailable in this build. If enabled later, prompts, selected project context, and tool results are sent to Freebuff and its model provider for inference.",
  settingsSchema: FreebuffSettings,
  featured: false,
  icon: {
    viewBox: "0 0 24 24",
    fill: { light: "#151515", dark: "#f5f5f5" },
    paths: [{ d: "M6 3H20V7H10V11H18V15H10V21H6V3Z" }],
  },
});
