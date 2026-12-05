import {
  ModelCapabilities,
  ServerProviderFreebuffBalance,
  ServerProviderFreebuffModelEligibility,
  ServerProviderFreebuffSession,
  ServerProviderFreebuffUsageMultiplier,
  TrimmedNonEmptyString,
} from "@t3tools/contracts";
import * as Schema from "effect/Schema";

const FreebuffAdapterModel = Schema.Struct({
  slug: TrimmedNonEmptyString,
  name: TrimmedNonEmptyString,
  eligibility: ServerProviderFreebuffModelEligibility,
  usageMultiplier: Schema.optional(ServerProviderFreebuffUsageMultiplier),
  capabilities: Schema.optional(Schema.NullOr(ModelCapabilities)),
});

/** Validated snapshot from Freebuff's versioned ACP metadata extension. */
export const FreebuffAdapterSnapshot = Schema.Struct({
  models: Schema.Array(FreebuffAdapterModel),
  balance: ServerProviderFreebuffBalance,
  session: ServerProviderFreebuffSession,
});
export type FreebuffAdapterSnapshot = typeof FreebuffAdapterSnapshot.Type;

export const FREEBUFF_ACP_METADATA_KEY = "com.freebuff.v1";

/** Unknown extension versions are ignored; malformed v1 values fail closed. */
export const parseFreebuffAcpMetadata = (meta: unknown): FreebuffAdapterSnapshot | undefined => {
  if (typeof meta !== "object" || meta === null || Array.isArray(meta)) return undefined;
  const value = (meta as Record<string, unknown>)[FREEBUFF_ACP_METADATA_KEY];
  return value === undefined ? undefined : Schema.decodeUnknownSync(FreebuffAdapterSnapshot)(value);
};
