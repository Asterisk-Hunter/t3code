import * as Schema from "effect/Schema";
import { expect, it } from "vite-plus/test";

import { FreebuffAdapterSnapshot } from "@t3tools/provider-freebuff/server";
import type { FreebuffAdapterSnapshot as FreebuffAdapterSnapshotType } from "@t3tools/provider-freebuff/server";

const decodeSnapshot = Schema.decodeUnknownSync(FreebuffAdapterSnapshot);

it("parses normalized model and quota metadata without interpreting provider units", () => {
  const snapshot: FreebuffAdapterSnapshotType = decodeSnapshot({
    models: [
      {
        slug: "model-free",
        name: "Free model",
        eligibility: "free",
        usageMultiplier: 1,
        capabilities: null,
      },
      {
        slug: "model-paid",
        name: "Paid model",
        eligibility: "paid",
        usageMultiplier: 2,
        capabilities: null,
      },
    ],
    balance: {
      state: "available",
      remaining: 5,
      unit: "provider-reported unit",
      checkedAt: "2026-12-04T00:00:00.000Z",
    },
    session: { state: "unavailable" },
  });

  expect(snapshot.models.map(({ eligibility }) => eligibility)).toEqual(["free", "paid"]);
  expect(snapshot.balance).toMatchObject({ remaining: 5, unit: "provider-reported unit" });
  expect(snapshot.session.state).toBe("unavailable");
});

it("rejects incomplete active-session and balance data", () => {
  expect(() =>
    decodeSnapshot({
      models: [],
      balance: { state: "available", remaining: 5 },
      session: { state: "active" },
    }),
  ).toThrow();
});
