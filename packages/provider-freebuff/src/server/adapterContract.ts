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
  capabilities: Schema.NullOr(ModelCapabilities),
});

/** T3's normalized adapter output; this is not a claim about Freebuff's wire format. */
export const FreebuffAdapterSnapshot = Schema.Struct({
  models: Schema.Array(FreebuffAdapterModel),
  balance: ServerProviderFreebuffBalance,
  session: ServerProviderFreebuffSession,
});
export type FreebuffAdapterSnapshot = typeof FreebuffAdapterSnapshot.Type;
