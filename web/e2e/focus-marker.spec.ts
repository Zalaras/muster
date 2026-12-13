// The "shown in the Focus pane" rail marker (#16).
//
// The journeys: the marker across a view switch, a Remove and a persisted drag reorder. The
// marker for a given snapshot — the top card current by default and a click or ⌥⌘2 moving it, a
// click into the terminal leaving it, `.card.current`'s ground and ring —
// moved to the render tier on 2026-10-20: web/render/focus.spec.ts against the
// `unbound-sessions` fixture (plans/_audit/relevel/focus.md).
//
// Every test takes the per-test `daemon` fixture (helpers/fixtures.ts; mirrors
// rail-order.spec.ts's rationale): marker assertions read the exact set/position of
// `aria-current` in `#sessions`/`#view-tiles` — "exactly one current card", the
// positional Opt+Cmd+2 — so a session launched by a concurrently-running test in a
// shared daemon would corrupt those counts. `fullyParallel: true` is safe only because
// each test's daemon, port, and tmux socket are entirely its own.
import { expect, test } from "./helpers/fixtures";
import { removeFromCardMenu } from "./helpers/rail-menu";
import { enterTiles } from "./helpers/tiles-tabs";
import { railCard } from "./helpers/railorder";
import { currentRailCard, launchSession, scratchDirectory } from "./helpers/session";

// One journey on one daemon: the marker across a view switch, then a Remove, then a drag reorder
// of the sessions that are left plus two more.
test("the current-card marker holds across a view switch, a Remove and a manual drag reorder (E3, REQ-3, INV-3)", async ({
  page,
  daemon,
}) => {
  const dirs = await Promise.all([
    scratchDirectory(),
    scratchDirectory(),
    scratchDirectory(),
    scratchDirectory(),
  ]);
  try {
    await page.goto(daemon.dashboardUrl);
    // The daemon starts empty: the rail's empty line is what the first launch must take away.
    const emptyLine = page.locator("#sessions").getByText("No sessions yet");
    await expect(emptyLine).toHaveCount(1);
    const sessionA = await launchSession(page, daemon, {
      directory: dirs[0]?.path ?? "",
      title: "marker-a",
    });
    const cardA = railCard(page, "marker-a");
    await expect(cardA).toBeVisible();
    await expect(emptyLine).toHaveCount(0);
    await launchSession(page, daemon, { directory: dirs[1]?.path ?? "", title: "marker-b" });
    const cardB = railCard(page, "marker-b");

    await test.step("Tiles marks nothing as the current card (tabs mark theirs with aria-selected); switching back to Focus restores exactly one (E3)", async () => {
      await expect(currentRailCard(page)).toHaveCount(1);

      await enterTiles(page);

      // No session card in the Tiles view carries the rail's current marker: the chosen tab
      // says so with aria-selected, and a tile or an off-screen chip is never "the card shown in
      // the Focus pane" (the strip that once held cards is gone, so this holds by what Tiles
      // renders).
      await expect(
        page.locator('#view-tiles [data-testid="session-card"][aria-current="true"]'),
      ).toHaveCount(0);

      await page.getByRole("button", { name: "Focus" }).click();
      await expect(page.getByRole("button", { name: "Focus" })).toHaveAttribute(
        "aria-pressed",
        "true",
      );
      await expect(currentRailCard(page)).toHaveCount(1);
    });

    await test.step("removing the focused session falls the marker through to the remaining session (REQ-3)", async () => {
      await cardA.click();
      await expect(cardA).toHaveAttribute("aria-current", "true");
      await cardB.evaluate((el) => {
        (el as HTMLElement & { __e2eTag?: string }).__e2eTag = "survivor-b";
      });

      // End A first — a live session's Remove… opens a dialog explaining it ends the
      // session first (actions.spec.ts precedent); ending directly via the real endpoint
      // reaches the same dead-Remove path without asserting that copy again.
      const endRes = await page.request.post(`${daemon.baseURL}/api/sessions/${sessionA.id}/end`);
      expect(endRes.status()).toBe(200);
      await expect(cardA).toHaveClass(/ended/, { timeout: 15_000 });

      // The Focus header holds no Remove button: the
      // focused session is removed from its card's menu.
      await removeFromCardMenu(page, cardA);
      await expect(cardA).toHaveCount(0, { timeout: 15_000 });

      // Only B remains — the fallthrough must land the marker there.
      await expect(cardB).toHaveAttribute("aria-current", "true", { timeout: 15_000 });
      await expect(currentRailCard(page)).toHaveCount(1);
      // The survivor is the same element, not a rebuilt twin.
      const stillTagged = await cardB.evaluate(
        (el) => (el as HTMLElement & { __e2eTag?: string }).__e2eTag === "survivor-b",
      );
      expect(stillTagged).toBe(true);
    });

    await test.step("a manual drag reorder follows the current session's id, never a stale DOM slot (REQ-3, INV-3)", async () => {
      await launchSession(page, daemon, { directory: dirs[2]?.path ?? "", title: "marker-c" });
      await launchSession(page, daemon, { directory: dirs[3]?.path ?? "", title: "marker-d" });
      const first = page.locator("#sessions [data-testid='session-card']").first();
      await expect(first).toContainText("marker-b");
      const cardC = railCard(page, "marker-c");
      const cardD = railCard(page, "marker-d");

      // Focus D explicitly, then drag it to the FRONT of the rail — the slot B occupies. If
      // `reconcileCards` ever applied `aria-current` by DOM position rather than by session id,
      // B's card (now sitting where D used to be) would wrongly inherit the marker after the
      // reorder.
      await cardD.click();
      await expect(cardD).toHaveAttribute("aria-current", "true");

      await cardD.dragTo(cardB);
      await expect.poll(async () => await first.textContent()).toContain("marker-d");

      await expect(cardD).toHaveAttribute("aria-current", "true");
      await expect(cardB).not.toHaveAttribute("aria-current", "true");
      await expect(cardC).not.toHaveAttribute("aria-current", "true");
      await expect(currentRailCard(page)).toHaveCount(1);
      const dId = await cardD.getAttribute("data-session-id");
      await expect(currentRailCard(page)).toHaveAttribute("data-session-id", dId ?? "");
    });
  } finally {
    await Promise.all(dirs.map((d) => d.cleanup()));
  }
});
