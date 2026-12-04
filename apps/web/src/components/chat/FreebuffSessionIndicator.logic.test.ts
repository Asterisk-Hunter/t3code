import { describe, expect, it } from "vite-plus/test";

import { resolveFreebuffSessionDisplay } from "./FreebuffSessionIndicator.logic";

describe("resolveFreebuffSessionDisplay", () => {
  const expiresAt = "2026-04-10T01:00:00.000Z";
  const checkedAt = "2026-04-10T00:00:00.000Z";
  const expiryMs = Date.parse(expiresAt);

  it("counts down only from the provider-reported expiry", () => {
    expect(
      resolveFreebuffSessionDisplay({ state: "active", expiresAt, checkedAt }, expiryMs - 90_000),
    ).toEqual({ state: "active", remainingMs: 90_000 });
  });

  it("shows expired when the authoritative expiry has passed", () => {
    expect(
      resolveFreebuffSessionDisplay({ state: "active", expiresAt, checkedAt }, expiryMs),
    ).toEqual({ state: "expired" });
  });

  it("preserves stopped states and fails closed for missing or invalid data", () => {
    expect(resolveFreebuffSessionDisplay({ state: "stopped", checkedAt }, expiryMs)).toEqual({
      state: "stopped",
    });
    expect(resolveFreebuffSessionDisplay(undefined, expiryMs)).toEqual({ state: "unavailable" });
    expect(
      resolveFreebuffSessionDisplay(
        { state: "active", expiresAt: "not-a-date", checkedAt },
        expiryMs,
      ),
    ).toEqual({ state: "unavailable" });
    expect(resolveFreebuffSessionDisplay({ state: "stale", checkedAt }, expiryMs)).toEqual({
      state: "unavailable",
    });
  });
});
