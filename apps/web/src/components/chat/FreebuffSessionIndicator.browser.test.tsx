import { EnvironmentId, type ServerProviderFreebuffSession } from "@t3tools/contracts";
import { describe, expect, it } from "vite-plus/test";

import { render } from "../../../test/render";
import { FreebuffSessionIndicator } from "./FreebuffSessionIndicator";

const environmentId = EnvironmentId.make("freebuff-session-test");
const checkedAt = "2026-04-10T00:00:00.000Z";
const activeSession: ServerProviderFreebuffSession = {
  state: "active",
  expiresAt: "2999-04-10T00:00:00.000Z",
  checkedAt,
};

const indicator = (session: ServerProviderFreebuffSession | undefined) => (
  <FreebuffSessionIndicator environmentId={environmentId} session={session} compact={false} />
);

describe("FreebuffSessionIndicator", () => {
  it("announces state changes without announcing countdown updates", async () => {
    // The indicator reads no route.
    await using screen = await render(indicator(activeSession), { router: false });
    const status = screen.container.querySelector<HTMLElement>('[role="status"]')!;
    const timer = screen.container.querySelector<HTMLElement>('[role="timer"]')!;

    await expect.element(status).toHaveAttribute("aria-live", "polite");
    await expect.element(status).toHaveAttribute("aria-atomic", "true");
    await expect.element(status).toHaveTextContent("Freebuff session active");
    await expect.element(timer).toHaveAttribute("aria-live", "off");
    // Read the live node directly: the countdown re-renders every second, so a
    // polling text matcher never observes a stable frame.
    expect(timer.textContent).toContain("remaining");

    for (const [session, announcement] of [
      [{ state: "stopped", checkedAt }, "Freebuff session stopped"],
      [{ state: "expired", checkedAt }, "Freebuff session expired"],
      [{ state: "unavailable" }, "Freebuff session unavailable"],
    ] as const) {
      await screen.rerender(indicator(session));
      expect(screen.container.querySelector('[role="status"]')).toBe(status);
      await expect.element(status).toHaveTextContent(announcement);
    }
  });
});
