import { makeProviderSettingsSchema } from "@t3tools/contracts";

export const FreebuffSettings = makeProviderSettingsSchema({}, { order: [] });
export type FreebuffSettings = typeof FreebuffSettings.Type;
