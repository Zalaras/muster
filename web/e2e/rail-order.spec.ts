import {
  type APIRequestContext,
  expect,
  type Page,
  type ScratchDaemon,
  settleFor,
  test,
} from "./helpers/fixtures";
import { envelopedSessionStart, rawNotification, rawUserPromptSubmit } from "./helpers/payloads";
import {
  envelopeOpts,
  getState,
  launchSession,
  scratchDirectory,
  type SessionObject,
  stateBadge,
} from "./helpers/session";
import {
  enterTiles,
  gridSessionIds,
  gridTiles,
  liveTileById,
  openMenu,
  tileSessionActions,
} from "./helpers/tiles-tabs";
import {
  expectedManualOrder,
  hasClass,
  pinButton,
  railCard,
  railOrderIds,
  railSortSelect,
} from "./helpers/railorder";

// Rail ordering,
// driven end-to-end: the real launch/pin/order endpoints and the client-side
// `orderRail`/`moveCard` wiring.
//
// Every test here takes the per-test `daemon` fixture (helpers/fixtures.ts; mirrors
// views.spec.ts's rationale): rail-order assertions read the FULL `#sessions` DOM order,
// so a session launched by a concurrently-running test in a shared daemon would silently
// corrupt every ordering expectation in this file. `fullyParallel: true` is safe only
// because each test's daemon, port, and tmux socket are entirely its own.

/** Launches one session per title, in order, into fresh scratch directories — the
 * common "N sessions with known titles" setup nearly every test below needs. Callers
 * must `await page.goto(daemon.dashboardUrl)` first (the launch endpoint needs the
 * page's auth cookie, same as every other launch-based spec in this suite). */
async function launchTitled(
  page: Page,
  daemon: ScratchDaemon,
  titles: string[],
): Promise<{ sessions: SessionObject[]; cleanup: () => Promise<void> }> {
  const dirs = await Promise.all(titles.map(() => scratchDirectory()));
  const sessions: SessionObject[] = [];
  for (const [i, dir] of dirs.entries()) {
    sessions.push(
      await launchSession(page, daemon, { directory: dir.path, title: titles[i] ?? "" }),
    );
  }
  return {
    sessions,
    cleanup: async () => {
      await Promise.all(dirs.map((d) => d.cleanup()));
    },
  };
}

/** Drives a session to `needs_input` via the real ingest endpoints (SessionStart ->
 * UserPromptSubmit -> a permission Notification), exactly per kb:anchor/state.transitions. */
async function makeNeedsInput(
  request: APIRequestContext,
  daemon: ScratchDaemon,
  session: SessionObject,
  claudeId: string,
): Promise<void> {
  await request.post(daemon.ingestURL("hook"), {
    data: envelopedSessionStart(claudeId, await envelopeOpts(session, daemon)),
  });
  await request.post(daemon.ingestURL("hook"), { data: rawUserPromptSubmit(claudeId) });
  await request.post(daemon.ingestURL("hook"), {
    data: rawNotification(claudeId, "p1", "permission_prompt"),
  });
}

test("a drag reorders the rail, the daemon persists it across a reload, Opt+Cmd+1 follows it, and a pin while the daemon is down changes nothing (E2, E3, E4, E16)", async ({
  page,
  daemon,
}) => {
  await page.goto(daemon.dashboardUrl);
  const { sessions, cleanup } = await launchTitled(page, daemon, [
    "order-drag-a",
    "order-drag-b",
    "order-drag-c",
  ]);
  try {
    const [a, b, c] = sessions;
    if (!a || !b || !c) throw new Error("expected 3 sessions");

    await test.step("three launched sessions appear in the rail in creation order with Manual selected (E2)", async () => {
      await expect.poll(() => railOrderIds(page)).toEqual([a.id, b.id, c.id]);
      await expect(railSortSelect(page)).toHaveValue("manual");
    });

    await test.step("dragging the third card onto the first reorders the rail (E3)", async () => {
      await railCard(page, "order-drag-c").dragTo(railCard(page, "order-drag-a"));

      await expect.poll(() => railOrderIds(page), { timeout: 15_000 }).toEqual([c.id, a.id, b.id]);
      // Independent oracle: the daemon's own persisted pinned/railPos, not just the DOM.
      const state = await getState(page, daemon);
      expect(expectedManualOrder(state.sessions)).toEqual([c.id, a.id, b.id]);

      await expect(page.locator("article.card.dragging")).toHaveCount(0);
      await expect(page.locator("article.card.drop-target")).toHaveCount(0);
    });

    // ⌥⌘1–9 (`focusNth`) indexes into the order the rail currently displays. The chord over
    // a static arrangement is a render test in web/render/rail.spec.ts; this step and the
    // pin journey's assert it tracks a mutation the daemon round-trips.
    await test.step("Opt+Cmd+1 follows the rail order after a drag reorder", async () => {
      await railCard(page, "order-drag-b").click();
      await expect(page.locator("#mainhead .name")).toHaveText("order-drag-b");

      await page.keyboard.press("Alt+Meta+Digit1");
      await expect(page.locator("#mainhead .name")).toHaveText("order-drag-c");
    });

    await test.step("a dragged order persists after a reload (E4)", async () => {
      await page.reload();
      await expect.poll(() => railOrderIds(page)).toEqual([c.id, a.id, b.id]);
    });

    await test.step("a Pin click while the daemon is down leaves the card unpinned and the order unchanged (E16)", async () => {
      await daemon.kill();
      const banner = page.getByRole("alert");
      await expect(banner).toBeVisible({ timeout: 15_000 });

      const cardA = railCard(page, "order-drag-a");
      await pinButton(cardA).click();

      // No optimistic state — the failed PUT changes nothing on screen.
      await expect(cardA.getByRole("button", { name: "Pin" })).toHaveAttribute(
        "aria-pressed",
        "false",
      );
      await expect.poll(() => hasClass(cardA, "pinned")).toBe(false);
      expect(await railOrderIds(page)).toEqual([c.id, a.id, b.id]);
    });
  } finally {
    await cleanup();
  }
});

test("pinning and unpinning moves cards in and out of the pinned block without moving focus, and Opt+Cmd+1 follows the pin (E5, E6, E7, E15)", async ({
  page,
  daemon,
}) => {
  await page.goto(daemon.dashboardUrl);
  const { sessions, cleanup } = await launchTitled(page, daemon, [
    "order-pin-a",
    "order-pin-b",
    "order-pin-c",
  ]);
  try {
    const [a, b, c] = sessions;
    if (!a || !b || !c) throw new Error("expected 3 sessions");
    await expect.poll(() => railOrderIds(page)).toEqual([a.id, b.id, c.id]);
    const cardA = railCard(page, "order-pin-a");
    const cardB = railCard(page, "order-pin-b");
    const cardC = railCard(page, "order-pin-c");

    await test.step("clicking Pin does not change the focused session (E15)", async () => {
      // A is opened first and manual order's default is opened-order, so A is the
      // default-focus fallback.
      await expect(page.locator("#mainhead .name")).toHaveText("order-pin-a");

      await pinButton(cardC).click();
      await expect(cardC.getByRole("button", { name: "Unpin" })).toHaveAttribute(
        "aria-pressed",
        "true",
      );

      // The pin click on C's card must not have focused C.
      await expect(page.locator("#mainhead .name")).toHaveText("order-pin-a");
    });

    await test.step("clicking Pin moves a card to the top of the pinned block (E5)", async () => {
      await expect.poll(() => railOrderIds(page)).toEqual([c.id, a.id, b.id]);
      await expect(cardC.getByRole("button", { name: "Unpin" })).toHaveAttribute(
        "aria-pressed",
        "true",
      );
      await expect(cardC.getByRole("button", { name: "Unpin" })).toHaveAttribute("title", "Unpin");
      await expect.poll(() => hasClass(cardC, "pinned")).toBe(true);
      await expect.poll(() => hasClass(cardC, "pinned-last")).toBe(true);

      await expect(cardA.getByRole("button", { name: "Pin" })).toHaveAttribute(
        "aria-pressed",
        "false",
      );
      await expect.poll(() => hasClass(cardA, "pinned")).toBe(false);
    });

    await test.step("Opt+Cmd+1 follows the rail order after a pin", async () => {
      // C, launched last, is now the rail's first card.
      await cardA.click();
      await expect(page.locator("#mainhead .name")).toHaveText("order-pin-a");

      await page.keyboard.press("Alt+Meta+Digit1");
      await expect(page.locator("#mainhead .name")).toHaveText("order-pin-c");
    });

    await test.step("pinning a second card places it below the first pinned card (E6)", async () => {
      await pinButton(cardB).click();
      await expect.poll(() => railOrderIds(page)).toEqual([c.id, b.id, a.id]);

      await expect(cardC.getByRole("button", { name: "Unpin" })).toHaveAttribute(
        "aria-pressed",
        "true",
      );
      await expect(cardB.getByRole("button", { name: "Unpin" })).toHaveAttribute(
        "aria-pressed",
        "true",
      );
      // pinned-last moved from C to B — the newly-pinned bottom of the block.
      await expect.poll(() => hasClass(cardC, "pinned-last")).toBe(false);
      await expect.poll(() => hasClass(cardB, "pinned-last")).toBe(true);
    });

    await test.step("unpinning the first pinned card places it after the remaining pinned card (E7)", async () => {
      await cardC.getByRole("button", { name: "Unpin" }).click();

      await expect.poll(() => railOrderIds(page)).toEqual([b.id, c.id, a.id]);
      await expect(cardC.getByRole("button", { name: "Pin" })).toHaveAttribute(
        "aria-pressed",
        "false",
      );
      await expect.poll(() => hasClass(cardC, "pinned")).toBe(false);
      // B is now the only pinned session — it carries both pinned and pinned-last.
      await expect(cardB.getByRole("button", { name: "Unpin" })).toHaveAttribute(
        "aria-pressed",
        "true",
      );
      await expect.poll(() => hasClass(cardB, "pinned-last")).toBe(true);
    });
  } finally {
    await cleanup();
  }
});

test("dragging an unpinned card onto a pinned card pins it at that position (E8)", async ({
  page,
  daemon,
}) => {
  await page.goto(daemon.dashboardUrl);
  const { sessions, cleanup } = await launchTitled(page, daemon, [
    "order-e8-a",
    "order-e8-b",
    "order-e8-c",
  ]);
  try {
    const [a, b, c] = sessions;
    if (!a || !b || !c) throw new Error("expected 3 sessions");

    await pinButton(railCard(page, "order-e8-a")).click();
    await expect.poll(() => railOrderIds(page)).toEqual([a.id, b.id, c.id]);

    // B (unpinned) dropped onto A (pinned) — inserted at A's index, taking A's
    // pinned value (true).
    await railCard(page, "order-e8-b").dragTo(railCard(page, "order-e8-a"));

    await expect.poll(() => railOrderIds(page), { timeout: 15_000 }).toEqual([b.id, a.id, c.id]);
    const cardB = railCard(page, "order-e8-b");
    const cardA = railCard(page, "order-e8-a");
    const cardC = railCard(page, "order-e8-c");
    await expect(cardB.getByRole("button", { name: "Unpin" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    await expect(cardA.getByRole("button", { name: "Unpin" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    await expect(cardC.getByRole("button", { name: "Pin" })).toHaveAttribute(
      "aria-pressed",
      "false",
    );
    // A is now last in the pinned block (index 1 of the pinned pair), so pinned-last
    // moved from A to... A: B (index 0) is not last, A (index 1) is.
    await expect.poll(() => hasClass(cardB, "pinned-last")).toBe(false);
    await expect.poll(() => hasClass(cardA, "pinned-last")).toBe(true);

    const state = await getState(page, daemon);
    expect(expectedManualOrder(state.sessions)).toEqual([b.id, a.id, c.id]);
  } finally {
    await cleanup();
  }
});

test("a state change in manual mode leaves the order alone, Attention resorts unpinned cards by need under the pinned block, and the Attention choice survives a reload (E9, E10, E11, E12, REQ-7)", async ({
  page,
  request,
  daemon,
}) => {
  await page.goto(daemon.dashboardUrl);
  const { sessions, cleanup } = await launchTitled(page, daemon, [
    "order-e10-a",
    "order-e10-b",
    "order-e10-c",
  ]);
  try {
    const [a, b, c] = sessions;
    if (!a || !b || !c) throw new Error("expected 3 sessions");
    const select = railSortSelect(page);

    await test.step("a state change in manual mode leaves the rail order unchanged (E9, REQ-7)", async () => {
      await pinButton(railCard(page, "order-e10-a")).click();
      await expect.poll(() => railOrderIds(page)).toEqual([a.id, b.id, c.id]);

      await makeNeedsInput(request, daemon, c, "claude-e10-c");
      await expect(stateBadge(railCard(page, "order-e10-c"))).toHaveText(/needs input/i);
      // The bottom card went needs_input — in manual mode this must NOT jump it up.
      expect(await railOrderIds(page)).toEqual([a.id, b.id, c.id]);
    });

    await test.step("switching to Attention resorts unpinned cards by need while the pinned block stays on top (E10, E11)", async () => {
      // Real keyboard interaction, not `selectOption` (usage-model-bar precedent): a
      // focused, closed native <select> moves by single-letter typeahead. "Manual" and
      // "Attention" start with distinct letters, so one keystroke is unambiguous.
      await select.focus();
      await page.keyboard.press("A");
      await expect(select).toHaveValue("attention");

      // Pinned A stays first; unpinned C (needs_input) now sorts ahead of unpinned B
      // (idle) — §3.4's priority order applied only within the unpinned group.
      await expect.poll(() => railOrderIds(page)).toEqual([a.id, c.id, b.id]);

      // Cards stay draggable while in attention mode — a drop there changes the group only
      // (kb:adr/rail-cards-drag-in-both-sort-modes-selection-together).
      for (const title of ["order-e10-a", "order-e10-b", "order-e10-c"]) {
        await expect(railCard(page, title)).toHaveAttribute("draggable", "true");
      }

      // Switching back to Manual (typeahead again, past the browser's native ~1s
      // concatenation window, which the page clock does not drive) restores the
      // pre-switch manual order exactly.
      await settleFor(page, 1100);
      await page.keyboard.press("M");
      await expect(select).toHaveValue("manual");
      await expect.poll(() => railOrderIds(page)).toEqual([a.id, b.id, c.id]);
      for (const title of ["order-e10-a", "order-e10-b", "order-e10-c"]) {
        await expect(railCard(page, title)).toHaveAttribute("draggable", "true");
      }
    });

    await test.step("the Attention selection persists after a reload (E12)", async () => {
      await select.selectOption("attention");
      await expect(select).toHaveValue("attention");

      await page.reload();
      await expect(railSortSelect(page)).toHaveValue("attention");
    });
  } finally {
    await cleanup();
  }
});

test("a second window sees a pin and a reorder without reloading (E13)", async ({
  page,
  browser,
  daemon,
}) => {
  await page.goto(daemon.dashboardUrl);
  const { sessions, cleanup } = await launchTitled(page, daemon, [
    "order-e13-a",
    "order-e13-b",
    "order-e13-c",
  ]);
  try {
    const [a, b, c] = sessions;
    if (!a || !b || !c) throw new Error("expected 3 sessions");

    const contextB = await browser.newContext();
    try {
      const pageB = await contextB.newPage();
      await pageB.goto(daemon.dashboardUrl);
      await expect.poll(() => railOrderIds(pageB)).toEqual([a.id, b.id, c.id]);

      // Window A pins C.
      await pinButton(railCard(page, "order-e13-c")).click();
      await expect.poll(() => railOrderIds(pageB), { timeout: 15_000 }).toEqual([c.id, a.id, b.id]);
      await expect(
        railCard(pageB, "order-e13-c").getByRole("button", { name: "Unpin" }),
      ).toHaveAttribute("aria-pressed", "true");

      // Window A drags B onto A (both unpinned) — window B sees the reorder too.
      await railCard(page, "order-e13-b").dragTo(railCard(page, "order-e13-a"));
      await expect.poll(() => railOrderIds(pageB), { timeout: 15_000 }).toEqual([c.id, b.id, a.id]);
    } finally {
      await contextB.close();
    }
  } finally {
    await cleanup();
  }
});

test("pinning from a tile's menu pins the session the same as the rail (REQ-13)", async ({
  page,
  daemon,
}) => {
  await page.goto(daemon.dashboardUrl);
  const titles = Array.from({ length: 5 }, (_, i) => `order-tile-pin-${i}`);
  const { sessions, cleanup } = await launchTitled(page, daemon, titles);
  try {
    await enterTiles(page);
    await expect(gridTiles(page)).toHaveCount(4);

    const pinnedId = (await gridSessionIds(page))[0];
    const pinned = sessions.find((s) => s.id === pinnedId);
    if (!pinned) throw new Error("expected the first tile's session");

    // The tile's menu is the card menu a rail card opens: its Pin is the same action.
    await tileSessionActions(liveTileById(page, pinned.id)).click();
    await expect(openMenu(page)).toBeVisible();
    await openMenu(page).getByRole("menuitem", { name: "Pin", exact: true }).click();
    await expect
      .poll(
        async () => (await getState(page, daemon)).sessions.find((s) => s.id === pinned.id)?.pinned,
      )
      .toBe(true);

    // The rail (still mounted, just hidden behind Tiles) reflects the same pin.
    await page.getByRole("button", { name: "Focus" }).click();
    const rail = railCard(page, pinned.title ?? "");
    await expect(rail.getByRole("button", { name: "Unpin" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
  } finally {
    await cleanup();
  }
});

// Decision `plans/order-sidebar/decisions/cmd-n-ordering/decision.md` (Option A, review
// cycle 2): ⌥⌘1–9 (`focusNth`) now indexes into `orderRail(store.values(), railSort)` —
// the exact order the rail currently displays. The chord over a static arrangement (manual
// with the needy card last, attention with a pinned card ahead of it) is a render test in
// web/render/rail.spec.ts; these two journeys assert it tracks a mutation the daemon
// round-trips — a drag reorder and a pin.
