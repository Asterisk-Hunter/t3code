import type { ServerProviderFreebuffSession } from "@t3tools/contracts";

export type FreebuffSessionDisplay =
  | { readonly state: "active"; readonly remainingMs: number }
  | { readonly state: "expired" | "stopped" | "unavailable" };

export function resolveFreebuffSessionDisplay(
  session: ServerProviderFreebuffSession | undefined,
  nowMs: number,
): FreebuffSessionDisplay {
  if (!session || session.state === "unavailable" || session.state === "stale") {
    return { state: "unavailable" };
  }
  if (session.state === "expired" || session.state === "stopped") {
    return { state: session.state };
  }

  const expiresAtMs = Date.parse(session.expiresAt);
  if (!Number.isFinite(expiresAtMs) || !Number.isFinite(nowMs)) {
    return { state: "unavailable" };
  }
  const remainingMs = expiresAtMs - nowMs;
  return remainingMs > 0 ? { state: "active", remainingMs } : { state: "expired" };
}
