import { describe, expect, it } from "vite-plus/test";

import { getProviderClient } from "./providerClients.ts";

describe("provider client registry", () => {
  it("keeps existing providers registered when adding Freebuff", () => {
    expect(getProviderClient("grok")).toBeDefined();
    expect(getProviderClient("freebuff")).toBeDefined();
  });
});
