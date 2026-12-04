import {
  isSelectableFreebuffModel,
  type ProviderDriverKind,
  type ServerProviderModel,
} from "@t3tools/contracts";

import type { ModelEsque } from "./providerIconUtils";

/** Keeps a hidden model visible while its provider is locked or turned off. */
export function retainedModelWhileProviderLocked(
  entry: {
    readonly driverKind: ProviderDriverKind;
    readonly enabled: boolean;
    readonly isAvailable: boolean;
    readonly models: ReadonlyArray<
      Pick<ModelEsque, "slug" | "name" | "shortName" | "subProvider"> &
        Partial<Pick<ServerProviderModel, "freebuffEligibility" | "freebuffUsageMultiplier">>
    >;
  } | null,
  model: string,
): ModelEsque | undefined {
  if (!entry || (entry.enabled && entry.isAvailable) || !model) return undefined;
  if (entry.driverKind === "opencode" || entry.driverKind === "antigravity") return undefined;
  const found = entry.models.find((candidate) => candidate.slug === model);
  if (entry.driverKind === "freebuff") {
    return found && isSelectableFreebuffModel(found) ? found : undefined;
  }
  return found ?? { slug: model, name: model };
}
