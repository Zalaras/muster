import { expect, settleFor, test } from "./helpers/fixtures";
import {
  createGroupViaApi,
  deleteGroupViaApi,
  driveToState,
  getGroupsState,
  groupSelect,
  launchTitled,
  launchTitledInBrowseRoot,
  moveToGroupViaApi,
  pickBrowseDirectory,
  trackMutations,
} from "./helpers/groups";
import { launchDialog } from "./helpers/picker";
import { newSessionButton } from "./helpers/railcards";
import { browseScratchDirectory } from "./helpers/session";
import { bindClaude } from "./helpers/rail-menu";
import { rawNotification, rawUserPromptSubmit } from "./helpers/payloads";
import {
  chooseTab,
  chooseTileLimit,
  emptyTabMessage,
  enterTiles,
  gridSessionIds,
  gridTiles,
  liveTileById,
  menuItem,
  newGroupTabButton,
  nothingOnScreenMessage,
  offScreenChip,
  openMenu,
  prefsOnWire,
  stopFromTileMenu,
  tabLabels,
  tileEndcap,
  tileBackToGrid,
  tileGroupControl,
  tileMaximise,
  tileTab,
  tileTabs,
  tilesInbox,
  tmuxSize,
} from "./helpers/tiles-tabs";
import {
  activeElementInsideAnyTerminal,
  dragTileOnto,
  expectAllTileGeometrySettled,
  expectTileGeometryMatchesTmux,
  TerminalSocketTracker,
  tileDragHandle,
} from "./helpers/terminal";
import type { SessionObject } from "./helpers/session";

// Tiles as a tab per group over a capped grid (plan grouped-tile-view): the tab bar, each tab's
// grid, the off-screen row, the inbox and the tile limit — every journey that needs the daemon
// and the dashboard together. What the display shows for a given state (tab dots and counts,
// grid shapes, header and footer contents, the empty tab's message, drop feedback, the daemon-down
// disables) is a render test under web/render/tiles.spec.ts.
//
// Daemon shape (Fixture plan): every test takes the per-test `daemon` fixture. Grid membership,
// group order, socket counts and the persisted view and tile limit are all daemon-global, and one
// test restarts the daemon.
//
// Which session is on screen and which is a chip is read from the DOM, never predicted: the
// first visit to a tab fills the grid in attention order, and a launched session that has sent
// no hook has no attention to rank, so a test that needs a particular session as a chip makes
// one by launching more sessions than the limit and reading who the chips are.

function titleOf(sessions: readonly SessionObject[], id: number | undefined): string {
  const found = sessions.find((s) => s.id === id);
  if (!found) throw new Error(`no session ${id} among ${sessions.map((s) => s.id).join(",")}`);
  return found.title ?? "";
}

function byId(sessions: readonly SessionObject[], id: number | undefined): SessionObject {
  const found = sessions.find((s) => s.id === id);
  if (!found) throw new Error(`no session ${id}`);
  return found;
}

test("choosing 3×2 in Settings grows the grid to six in this window and a second window, lowering keeps the first four in place, and the choice survives a daemon restart (E1, REQ-16)", async ({
  page,
  browser,
  daemon,
}) => {
  await page.goto(daemon.dashboardUrl);
  const { sessions, cleanup } = await launchTitled(
    page,
    daemon,
    Array.from({ length: 7 }, (_, i) => `lim-${i}`),
  );
  const contextB = await browser.newContext();
  try {
    await enterTiles(page);
    await expect(gridTiles(page)).toHaveCount(4);

    // The second window adopts the view from the daemon, and never clicks anything below: its
    // grid can follow only from the prefs echo.
    const pageB = await contextB.newPage();
    await pageB.goto(daemon.dashboardUrl);
    await expect(tileTabs(pageB)).toBeVisible();
    await expect(gridTiles(pageB)).toHaveCount(4);

    const four = await gridSessionIds(page);
    await chooseTileLimit(page, "3×2");
    await expect(gridTiles(page)).toHaveCount(6);
    await expect(gridTiles(pageB)).toHaveCount(6);
    expect((await prefsOnWire(page, daemon)).density).toBe("3x2");
    // Raising keeps every tile where it was and fills the new slots from the chips.
    await expect.poll(async () => (await gridSessionIds(page)).slice(0, 4)).toEqual(four);

    // Lowering moves the last two in grid order to the row and keeps the rest in place.
    const six = await gridSessionIds(page);
    await chooseTileLimit(page, "2×2");
    await expect(gridTiles(page)).toHaveCount(4);
    await expect.poll(() => gridSessionIds(page)).toEqual(six.slice(0, 4));
    for (const id of six.slice(4)) {
      await expect(offScreenChip(page, titleOf(sessions, id))).toBeVisible();
    }
    await expect(gridTiles(pageB)).toHaveCount(4);

    await chooseTileLimit(page, "3×2");
    await expect(gridTiles(page)).toHaveCount(6);
    await daemon.restart();
    await page.reload();
    await expect(gridTiles(page)).toHaveCount(6);
    expect((await prefsOnWire(page, daemon)).density).toBe("3x2");
  } finally {
    await contextB.close();
    await cleanup();
  }
});

test("dragging a tile's header onto another group's tab moves the session and it leaves this tab's grid, and + creates a group whose tab appears last without being chosen (E2, REQ-10, REQ-11)", async ({
  page,
  daemon,
}) => {
  await page.goto(daemon.dashboardUrl);
  const { sessions, cleanup } = await launchTitled(page, daemon, ["dg-a1", "dg-a2", "dg-b1"]);
  try {
    const [a1, a2, b1] = sessions;
    if (!a1 || !a2 || !b1) throw new Error("expected 3 sessions");
    await createGroupViaApi(page, daemon, "Alpha", [a1.id, a2.id]);
    const bravo = await createGroupViaApi(page, daemon, "Bravo", [b1.id]);

    await enterTiles(page);
    await chooseTab(page, "Alpha");
    await expect(gridTiles(page)).toHaveCount(2);

    const net = trackMutations(page);
    await tileDragHandle(page, "dg-a1").dragTo(tileTab(page, "Bravo"));
    await expect
      .poll(
        async () =>
          (await getGroupsState(page, daemon)).sessions.find((s) => s.id === a1.id)?.groupId,
      )
      .toBe(bravo.id);
    expect(net.requests()).toEqual(["PUT /api/sessions/group"]);
    await expect(liveTileById(page, a1.id)).toHaveCount(0);
    await expect(liveTileById(page, a2.id)).toBeVisible();
    // The drop moved the session, not the chosen tab.
    await expect(tileTab(page, "Alpha")).toHaveAttribute("aria-selected", "true");

    await chooseTab(page, "Bravo");
    await expect(gridTiles(page)).toHaveCount(2);
    await expect(liveTileById(page, a1.id)).toBeVisible();

    await newGroupTabButton(page).click();
    const dialog = page.getByRole("dialog", { name: "New group", exact: true });
    await expect(dialog).toBeVisible();
    await expect(dialog.getByRole("textbox", { name: "Group name" })).toBeFocused();
    await page.keyboard.type("Fresh");
    await dialog.getByRole("button", { name: "Create", exact: true }).click();
    await expect(dialog).toBeHidden();

    await expect
      .poll(async () => (await getGroupsState(page, daemon)).groups.map((g) => g.name))
      .toEqual(["Alpha", "Bravo", "Fresh"]);
    await expect(tileTab(page, "Fresh")).toBeVisible();
    await expect(tileTab(page, "Fresh")).toHaveAttribute("aria-selected", "false");
    await expect(tileTab(page, "Bravo")).toHaveAttribute("aria-selected", "true");
    const labels = await tabLabels(page);
    expect(labels.map((l) => /^(All|Alpha|Bravo|Fresh|Ungrouped)/.exec(l)?.[1])).toEqual([
      "All",
      "Alpha",
      "Bravo",
      "Fresh",
    ]);
  } finally {
    await cleanup();
  }
});

test("swapping a live chip into the active tile hands the replaced session's socket over, keeps the others in their slots and leaves a bystander's geometry alone (E3, REQ-4, REQ-5, INV-1)", async ({
  page,
  daemon,
}) => {
  const tracker = new TerminalSocketTracker(page);
  await page.goto(daemon.dashboardUrl);
  const { sessions, cleanup } = await launchTitled(
    page,
    daemon,
    Array.from({ length: 6 }, (_, i) => `sw-${i}`),
  );
  try {
    await enterTiles(page);
    await expect(gridTiles(page)).toHaveCount(4);
    const before = await gridSessionIds(page);
    const chipSession = sessions.find((s) => !before.includes(s.id));
    if (!chipSession) throw new Error("expected a session off screen");
    const [bystanderId, replacedId] = before;
    const bystander = byId(sessions, bystanderId);
    const replaced = byId(sessions, replacedId);
    await expect(offScreenChip(page, chipSession.title ?? "")).toBeVisible();

    await expectAllTileGeometrySettled(
      page,
      daemon,
      before.map((id) => ({
        title: titleOf(sessions, id),
        tmuxTarget: byId(sessions, id).tmuxTarget,
      })),
    );
    await expect.poll(() => tracker.liveCount).toBe(4);
    await expect.poll(() => daemon.totalAttachedClients()).toBe(4);
    const bystanderBefore = await tmuxSize(daemon, bystander.tmuxTarget);

    // Clicking anywhere in a tile makes it the active tile; the chip then takes its slot.
    await liveTileById(page, replacedId ?? -1).click({ position: { x: 4, y: 4 } });
    await offScreenChip(page, chipSession.title ?? "").click();

    await expect
      .poll(() => gridSessionIds(page))
      .toEqual(before.map((id) => (id === replacedId ? chipSession.id : id)));
    await expect(offScreenChip(page, replaced.title ?? "")).toBeVisible();
    await expect(offScreenChip(page, chipSession.title ?? "")).toHaveCount(0);

    await expect.poll(() => tracker.liveCount).toBe(4);
    await expect.poll(() => daemon.totalAttachedClients()).toBe(4);
    await expect
      .poll(() => daemon.tmuxDisplay(replaced.tmuxTarget, "#{session_attached}"))
      .toBe("0");
    await expectTileGeometryMatchesTmux(
      page,
      daemon,
      chipSession.title ?? "",
      chipSession.tmuxTarget,
    );
    expect(await tmuxSize(daemon, bystander.tmuxTarget)).toBe(bystanderBefore);
  } finally {
    await cleanup();
  }
});

test("changing tab, maximising and restoring keep the open socket count equal to the grid's tiles and every tab's grid order (E4, REQ-2, REQ-7, INV-1)", async ({
  page,
  daemon,
}) => {
  const tracker = new TerminalSocketTracker(page);
  await page.goto(daemon.dashboardUrl);
  const { sessions, cleanup } = await launchTitled(page, daemon, [
    "mx-a1",
    "mx-a2",
    "mx-a3",
    "mx-b1",
    "mx-b2",
  ]);
  try {
    const [a1, a2, a3, b1, b2] = sessions;
    if (!a1 || !a2 || !a3 || !b1 || !b2) throw new Error("expected 5 sessions");
    await createGroupViaApi(page, daemon, "Alpha", [a1.id, a2.id, a3.id]);
    await createGroupViaApi(page, daemon, "Bravo", [b1.id, b2.id]);

    const sockets = async (n: number) => {
      await expect.poll(() => tracker.liveCount).toBe(n);
      await expect.poll(() => daemon.totalAttachedClients()).toBe(n);
    };

    await enterTiles(page);
    await expect(gridTiles(page)).toHaveCount(4);
    await sockets(4);

    // A non-default order on All, so "the grid's prior order" is more than the fill order.
    const first = await gridSessionIds(page);
    await dragTileOnto(page, titleOf(sessions, first[0]), titleOf(sessions, first[2]));
    const order = [first[1], first[2], first[0], first[3]];
    await expect.poll(() => gridSessionIds(page)).toEqual(order);

    await chooseTab(page, "Alpha");
    await expect(gridTiles(page)).toHaveCount(3);
    await sockets(3);
    await chooseTab(page, "Bravo");
    await expect(gridTiles(page)).toHaveCount(2);
    await sockets(2);
    await chooseTab(page, "All");
    await expect(gridTiles(page)).toHaveCount(4);
    await expect.poll(() => gridSessionIds(page)).toEqual(order);
    await sockets(4);

    const tile = liveTileById(page, order[2] ?? -1);
    await tileMaximise(tile).click();
    await expect(gridTiles(page)).toHaveCount(1);
    await sockets(1);
    await tileBackToGrid(tile).click();
    await expect(gridTiles(page)).toHaveCount(4);
    await expect.poll(() => gridSessionIds(page)).toEqual(order);
    await sockets(4);

    // A double-click on the header maximises too, and again restores.
    await tile.dblclick({ position: { x: 4, y: 4 } });
    await expect(gridTiles(page)).toHaveCount(1);
    await sockets(1);
    await tile.dblclick({ position: { x: 4, y: 4 } });
    await expect(gridTiles(page)).toHaveCount(4);
    await expect.poll(() => gridSessionIds(page)).toEqual(order);
    await sockets(4);
  } finally {
    await cleanup();
  }
});

test("Stop from a tile's menu leaves the tile in its slot as the dead surface with Resume through state changes and the tick, and after a tab change it is a chip whose click offers Resume and Remove (E5, REQ-3, REQ-6, REQ-8, INV-2)", async ({
  page,
  request,
  daemon,
}) => {
  await page.clock.install();
  await page.goto(daemon.dashboardUrl);
  const { sessions, cleanup } = await launchTitled(page, daemon, ["st-a", "st-b", "st-c"]);
  try {
    const [a, b, c] = sessions;
    if (!a || !b || !c) throw new Error("expected 3 sessions");
    for (const s of sessions) await bindClaude(request, daemon, s, `claude-${s.title}`);
    await createGroupViaApi(page, daemon, "Other", [c.id]);

    await enterTiles(page);
    await expect(gridTiles(page)).toHaveCount(3);
    const order = await gridSessionIds(page);

    const tileA = liveTileById(page, a.id);
    await stopFromTileMenu(page, tileA);
    await expect(tileEndcap(tileA)).toContainText(/session ended/i);
    await expect(tileEndcap(tileA).getByRole("button", { name: "Resume" })).toBeVisible();
    // The tile has no Stop, Resume or Remove button of its own: the menu is the way.
    await expect(
      tileA.locator(".tfoot").getByRole("button", { name: /^(Stop|Resume|Remove)/ }),
    ).toHaveCount(0);
    expect(await gridSessionIds(page)).toEqual(order);

    // A state change in a neighbour and the render tick (advanced on the page's clock) never
    // move or drop the ended tile.
    await request.post(daemon.ingestURL("hook"), {
      data: rawUserPromptSubmit(`claude-${b.title}`),
    });
    await request.post(daemon.ingestURL("hook"), {
      data: rawNotification(`claude-${b.title}`, "p1", "permission_prompt"),
    });
    await expect(liveTileById(page, b.id)).toHaveClass(/s-blocked/);
    await page.clock.runFor(1_500);
    expect(await gridSessionIds(page)).toEqual(order);
    await expect(tileEndcap(tileA).getByRole("button", { name: "Resume" })).toBeVisible();

    // A tab change ends its stay: back on All it is a chip, never a tile.
    await chooseTab(page, "Other");
    await expect(gridTiles(page)).toHaveCount(1);
    await chooseTab(page, "All");
    await expect(liveTileById(page, a.id)).toHaveCount(0);
    await expect(offScreenChip(page, a.title ?? "")).toBeVisible();
    await expect.poll(() => gridSessionIds(page)).toEqual(order.filter((id) => id !== a.id));

    await offScreenChip(page, a.title ?? "").click();
    await expect(openMenu(page)).toBeVisible();
    await expect(menuItem(page, "Resume")).toBeVisible();
    await expect(menuItem(page, "Remove…")).toBeVisible();
    await menuItem(page, "Resume").click();
    await expect
      .poll(async () => {
        const res = await page.request.get(`${daemon.baseURL}/api/state`);
        const state = (await res.json()) as { sessions: SessionObject[] };
        return state.sessions.find((s) => s.id === a.id)?.alive;
      })
      .toBe(true);
  } finally {
    await cleanup();
  }
});

// Alpha holds three sessions and Bravo one: a move made elsewhere, then one made from a tile's group
// control, each leave the rest of Alpha's grid alone. The page clock is installed before the first
// load so the render tick is advanced, not waited out.
test("a group move made elsewhere or from a tile's group control takes the tile off the old group tab and leaves it on All, and No group adds an Ungrouped tab (E6, REQ-9, INV-2, edge case 1)", async ({
  page,
  daemon,
}) => {
  await page.clock.install();
  await page.goto(daemon.dashboardUrl);
  const { sessions, cleanup } = await launchTitled(page, daemon, [
    "mv-a1",
    "mv-a2",
    "mv-a3",
    "mv-b1",
  ]);
  try {
    const [a1, a2, a3, b1] = sessions;
    if (!a1 || !a2 || !a3 || !b1) throw new Error("expected 4 sessions");
    await createGroupViaApi(page, daemon, "Alpha", [a1.id, a2.id, a3.id]);
    const bravo = await createGroupViaApi(page, daemon, "Bravo", [b1.id]);

    await enterTiles(page);
    await expect(gridTiles(page)).toHaveCount(4);

    await test.step("a group move made elsewhere takes the tile off the old group tab and leaves it on All, with no other tile touched (E6, INV-2, edge case 1)", async () => {
      await chooseTab(page, "Alpha");
      await expect(gridTiles(page)).toHaveCount(3);
      const before = await gridSessionIds(page);

      await moveToGroupViaApi(page, daemon, [a1.id], bravo.id);
      await expect(liveTileById(page, a1.id)).toHaveCount(0);
      // Past a render tick on the page's clock, the rest stay where they were.
      await page.clock.runFor(1_300);
      expect(await gridSessionIds(page)).toEqual(before.filter((id) => id !== a1.id));

      await chooseTab(page, "All");
      await expect(gridTiles(page)).toHaveCount(4);
      await expect(liveTileById(page, a1.id)).toBeVisible();
    });

    await test.step("the tile's group control opens Move to, the session leaves the group tab's grid but stays on All, and No group adds an Ungrouped tab (E6, REQ-9)", async () => {
      await chooseTab(page, "Alpha");
      await expect(gridTiles(page)).toHaveCount(2);
      await expect(tileTab(page, "Ungrouped")).toHaveCount(0);

      const net = trackMutations(page);
      await tileGroupControl(liveTileById(page, a2.id)).click();
      await expect(openMenu(page)).toBeVisible();
      await menuItem(page, "Bravo").click();
      await expect
        .poll(
          async () =>
            (await getGroupsState(page, daemon)).sessions.find((s) => s.id === a2.id)?.groupId,
        )
        .toBe(bravo.id);
      expect(net.requests()).toEqual(["PUT /api/sessions/group"]);
      await expect(liveTileById(page, a2.id)).toHaveCount(0);
      await expect(liveTileById(page, a3.id)).toBeVisible();

      await chooseTab(page, "All");
      await expect(gridTiles(page)).toHaveCount(4);
      await expect(tileGroupControl(liveTileById(page, a2.id))).toHaveAccessibleName("Bravo ▾");

      await tileGroupControl(liveTileById(page, a2.id)).click();
      await menuItem(page, "No group").click();
      await expect(tileGroupControl(liveTileById(page, a2.id))).toHaveAccessibleName("No group ▾");
      await expect(tileTab(page, "Ungrouped")).toBeVisible();
      await expect(gridTiles(page)).toHaveCount(4);
    });
  } finally {
    await cleanup();
  }
});

test("a session waiting in another group shows in the inbox, picking it switches to its tab and makes its tile the active one (E8, REQ-5, REQ-17)", async ({
  page,
  request,
  daemon,
}) => {
  await page.goto(daemon.dashboardUrl);
  const { sessions, cleanup } = await launchTitled(page, daemon, [
    "ib-x1",
    "ib-x2",
    "ib-x3",
    "ib-x4",
    "ib-x5",
    "ib-y1",
  ]);
  try {
    const xs = sessions.slice(0, 5);
    const y1 = sessions[5];
    if (!y1) throw new Error("expected 6 sessions");
    await createGroupViaApi(
      page,
      daemon,
      "Alpha",
      xs.map((s) => s.id),
    );
    await createGroupViaApi(page, daemon, "Bravo", [y1.id]);

    await enterTiles(page);
    await chooseTab(page, "Alpha");
    await expect(gridTiles(page)).toHaveCount(4);
    const alphaGrid = await gridSessionIds(page);
    const waiting = xs.find((s) => !alphaGrid.includes(s.id));
    if (!waiting) throw new Error("expected one Alpha session off screen");
    await expect(tilesInbox(page)).toHaveText("nothing waiting elsewhere");

    await chooseTab(page, "Bravo");
    await expect(gridTiles(page)).toHaveCount(1);
    await driveToState(request, daemon, waiting, `claude-${waiting.title}`, "needs_input");
    await expect(tilesInbox(page)).toHaveText("● 1 need you ▾");

    await tilesInbox(page).click();
    await openMenu(page)
      .getByRole("menuitem", { name: new RegExp(`^${waiting.title}`) })
      .click();
    await expect(tileTab(page, "Alpha")).toHaveAttribute("aria-selected", "true");
    // It takes the active tile's slot, which is the grid's first tile until the developer says
    // otherwise; the session it replaced is now a chip.
    const afterPick = alphaGrid.map((id, i) => (i === 0 ? waiting.id : id));
    await expect.poll(() => gridSessionIds(page)).toEqual(afterPick);
    await expect(offScreenChip(page, titleOf(sessions, alphaGrid[0]))).toBeVisible();
    // In the grid now, so no longer waiting elsewhere.
    await expect(tilesInbox(page)).toHaveText("nothing waiting elsewhere");

    // The brought session is the active tile: the next chip lands in its slot.
    await offScreenChip(page, titleOf(sessions, alphaGrid[0])).click();
    await expect.poll(() => gridSessionIds(page)).toEqual(alphaGrid);
    await expect(offScreenChip(page, waiting.title ?? "")).toBeVisible();
  } finally {
    await cleanup();
  }
});

// The ungrouped session is launched first, so its place in the flat attention order (first)
// differs from its place in the rail (last, after every group's cards). The chord step runs
// first; the reload step then reshapes the groups.
test("Opt+Cmd+N in Tiles names the rail's Nth displayed card, and the chosen tab survives a reload in this window only and falls back to All when its group goes (REQ-1, REQ-5, REQ-30, edge case 2)", async ({
  page,
  browser,
  daemon,
}) => {
  await page.goto(daemon.dashboardUrl);
  const { sessions, cleanup } = await launchTitled(page, daemon, [
    "ch-u1",
    "ch-a1",
    "ch-a2",
    "ch-b1",
  ]);
  const contextB = await browser.newContext();
  try {
    const [u1, a1, a2, b1] = sessions;
    if (!u1 || !a1 || !a2 || !b1) throw new Error("expected 4 sessions");
    const alpha = await createGroupViaApi(page, daemon, "Alpha", [a1.id, a2.id]);
    const bravo = await createGroupViaApi(page, daemon, "Bravo", [b1.id]);

    await enterTiles(page);

    await test.step("Opt+Cmd+N in Tiles names the rail's Nth displayed card as in Focus, switching to the tab holding it and selecting it without moving keyboard focus (REQ-5, REQ-30)", async () => {
      await chooseTab(page, "Alpha");
      await expect(gridTiles(page)).toHaveCount(2);

      // The rail shows Alpha's cards, Bravo's, then the Ungrouped one: the fourth card is
      // ch-u1, which the flat order would count first. Focus counts the same rail order.
      await page.keyboard.press("Alt+Meta+Digit4");
      await expect(tileTab(page, "Ungrouped")).toHaveAttribute("aria-selected", "true");
      await expect(liveTileById(page, u1.id)).toBeVisible();

      // The third card is ch-b1, and the first still ch-a1: the count is not the flat order.
      await page.keyboard.press("Alt+Meta+Digit3");
      await expect(tileTab(page, "Bravo")).toHaveAttribute("aria-selected", "true");
      await expect(liveTileById(page, b1.id)).toBeVisible();
      await page.keyboard.press("Alt+Meta+Digit1");
      await expect(tileTab(page, "Alpha")).toHaveAttribute("aria-selected", "true");
      await expect(liveTileById(page, a1.id)).toBeVisible();
      await settleFor(page, 600);
      expect(await activeElementInsideAnyTerminal(page)).toBe(false);
    });

    await test.step("the chosen tab survives a reload in this window only, tabs run All, groups, Ungrouped while a session has none, and deleting the chosen group returns the bar to All (REQ-1, edge case 2)", async () => {
      const names = async () =>
        (await tabLabels(page)).map((l) => /^(All|Alpha|Bravo|Ungrouped)/.exec(l)?.[1]);
      await expect.poll(names).toEqual(["All", "Alpha", "Bravo", "Ungrouped"]);

      await chooseTab(page, "Alpha");
      await page.reload();
      await expect(tileTab(page, "Alpha")).toHaveAttribute("aria-selected", "true");

      const pageB = await contextB.newPage();
      await pageB.goto(daemon.dashboardUrl);
      await expect(tileTab(pageB, "All")).toHaveAttribute("aria-selected", "true");

      await moveToGroupViaApi(page, daemon, [u1.id], bravo.id);
      await expect.poll(names).toEqual(["All", "Alpha", "Bravo"]);

      await deleteGroupViaApi(page, daemon, alpha.id, { sessions: "ungroup" });
      await expect(tileTab(page, "Alpha")).toHaveCount(0);
      await expect(tileTab(page, "All")).toHaveAttribute("aria-selected", "true");
      await expect.poll(names).toEqual(["All", "Bravo", "Ungrouped"]);
    });
  } finally {
    await contextB.close();
    await cleanup();
  }
});

test("a tab's grid emptied by moves stays empty with its chips and the pointing line, a session moved in by another window stays a chip, and a chip click fills it (REQ-2, REQ-28, INV-1)", async ({
  page,
  daemon,
}) => {
  await page.clock.install();
  await page.goto(daemon.dashboardUrl);
  const tracker = new TerminalSocketTracker(page);
  const { sessions, cleanup } = await launchTitled(page, daemon, [
    "em-1",
    "em-2",
    "em-3",
    "em-4",
    "em-5",
    "em-x",
  ]);
  try {
    const members = sessions.slice(0, 5);
    const x = sessions[5];
    if (!x) throw new Error("expected 6 sessions");
    const alpha = await createGroupViaApi(
      page,
      daemon,
      "Alpha",
      members.map((s) => s.id),
    );
    const bravo = await createGroupViaApi(page, daemon, "Bravo", [x.id]);

    await enterTiles(page);
    await chooseTab(page, "Alpha");
    await expect(gridTiles(page)).toHaveCount(4);
    const onScreen = await gridSessionIds(page);
    const left = members.find((s) => !onScreen.includes(s.id));
    if (!left) throw new Error("expected one Alpha session off screen");
    await expect(offScreenChip(page, left.title ?? "")).toBeVisible();

    // Every tile leaves the tab by moves made elsewhere: the grid empties, and the one chip
    // that was already there is the only thing the tab offers.
    await moveToGroupViaApi(page, daemon, onScreen, bravo.id);
    await expect(gridTiles(page)).toHaveCount(0);
    await expect(nothingOnScreenMessage(page, "Alpha")).toBeVisible();
    await expect(offScreenChip(page, left.title ?? "")).toBeVisible();
    await expect.poll(() => tracker.liveCount).toBe(0);

    // Past a render tick the emptied grid refills nothing and attaches nothing.
    const opened = tracker.totalOpened;
    await page.clock.runFor(1_300);
    await expect(gridTiles(page)).toHaveCount(0);
    expect(tracker.totalOpened).toBe(opened);

    // Another window moves a session into this visited, emptied tab: it is a chip here.
    const moved = byId(sessions, onScreen[0]);
    await moveToGroupViaApi(page, daemon, [moved.id], alpha.id);
    await expect(offScreenChip(page, moved.title ?? "")).toBeVisible();
    await page.clock.runFor(1_300);
    await expect(gridTiles(page)).toHaveCount(0);
    await expect(nothingOnScreenMessage(page, "Alpha")).toBeVisible();
    expect(tracker.totalOpened).toBe(opened);
    expect(tracker.liveCount).toBe(0);

    // Bringing one on is the developer's act: the chip's click fills the free slot.
    await offScreenChip(page, left.title ?? "").click();
    await expect.poll(() => gridSessionIds(page)).toEqual([left.id]);
    await expect(nothingOnScreenMessage(page, "Alpha")).toBeHidden();
    await expect(offScreenChip(page, moved.title ?? "")).toBeVisible();
    await expect.poll(() => tracker.liveCount).toBe(1);
  } finally {
    await cleanup();
  }
});

test("a visited tab emptied to no members and no chips stays empty when a session is moved into it, which is a chip with no tile and no new Claude socket (REQ-2, REQ-28, INV-1)", async ({
  page,
  daemon,
}) => {
  await page.clock.install();
  await page.goto(daemon.dashboardUrl);
  const tracker = new TerminalSocketTracker(page);
  const { sessions, cleanup } = await launchTitled(page, daemon, ["ez-1", "ez-2", "ez-3", "ez-x"]);
  try {
    const members = sessions.slice(0, 3);
    const x = sessions[3];
    if (!x) throw new Error("expected 4 sessions");
    const alpha = await createGroupViaApi(
      page,
      daemon,
      "Alpha",
      members.map((s) => s.id),
    );
    const bravo = await createGroupViaApi(page, daemon, "Bravo", [x.id]);

    // The first visit fills Alpha with all three members: fewer than the limit, so no chips.
    await enterTiles(page);
    await chooseTab(page, "Alpha");
    await expect(gridTiles(page)).toHaveCount(3);
    await expect(offScreenChip(page, "ez-")).toHaveCount(0);

    // Every member leaves by moves made elsewhere: the visited tab has zero members, so it has
    // no tile and no chip. It is the case where the held grid used to be dropped and refilled.
    await moveToGroupViaApi(
      page,
      daemon,
      members.map((s) => s.id),
      bravo.id,
    );
    await expect(gridTiles(page)).toHaveCount(0);
    await expect(emptyTabMessage(page)).toBeVisible();
    await expect(offScreenChip(page, "ez-")).toHaveCount(0);
    await expect.poll(() => tracker.liveCount).toBe(0);

    // A session arrives from elsewhere: here it is a chip, never a tile, and nothing attaches.
    const opened = tracker.totalOpened;
    const arrived = byId(sessions, members[0]?.id);
    await moveToGroupViaApi(page, daemon, [arrived.id], alpha.id);
    await expect(offScreenChip(page, arrived.title ?? "")).toBeVisible();
    await expect(nothingOnScreenMessage(page, "Alpha")).toBeVisible();
    await page.clock.runFor(1_300);
    await expect(gridTiles(page)).toHaveCount(0);
    await expect(nothingOnScreenMessage(page, "Alpha")).toBeVisible();
    await expect(offScreenChip(page, arrived.title ?? "")).toBeVisible();
    expect(tracker.totalOpened).toBe(opened);
    expect(tracker.liveCount).toBe(0);

    // The developer's own act still fills it: the chip's click brings the session on.
    await offScreenChip(page, arrived.title ?? "").click();
    await expect.poll(() => gridSessionIds(page)).toEqual([arrived.id]);
    await expect(nothingOnScreenMessage(page, "Alpha")).toBeHidden();
  } finally {
    await cleanup();
  }
});

test("a tab chosen while it had no members records its grid, so a session moved into it is a chip with no tile and no socket, and a launch from Tiles into it is a live tile (REQ-2, REQ-5, REQ-28, INV-1)", async ({
  page,
  daemon,
}) => {
  await page.clock.install();
  await page.goto(daemon.dashboardUrl);
  const tracker = new TerminalSocketTracker(page);
  const { sessions, cleanup } = await launchTitledInBrowseRoot(page, daemon, ["np-x"]);
  const target = await browseScratchDirectory(daemon, "muster-e2e-tiles-neverpop-");
  try {
    const x = sessions[0];
    if (!x) throw new Error("expected 1 session");
    // Alpha has never had a member; choosing it after the snapshot is its (empty) visit.
    const alpha = await createGroupViaApi(page, daemon, "Alpha");
    await enterTiles(page);
    await chooseTab(page, "Alpha");
    await expect(gridTiles(page)).toHaveCount(0);
    await expect(emptyTabMessage(page)).toBeVisible();
    await expect.poll(() => tracker.liveCount).toBe(0);

    // Another window moves a session into the visited, never-populated tab: it is a chip, and
    // no arrival attaches a terminal by itself, even past a render tick.
    const opened = tracker.totalOpened;
    await moveToGroupViaApi(page, daemon, [x.id], alpha.id);
    await expect(offScreenChip(page, x.title ?? "")).toBeVisible();
    await expect(nothingOnScreenMessage(page, "Alpha")).toBeVisible();
    await page.clock.runFor(1_300);
    await expect(gridTiles(page)).toHaveCount(0);
    await expect(nothingOnScreenMessage(page, "Alpha")).toBeVisible();
    await expect(offScreenChip(page, x.title ?? "")).toBeVisible();
    expect(tracker.totalOpened).toBe(opened);
    expect(tracker.liveCount).toBe(0);

    // A launch from Tiles into Alpha is the developer's own act: it becomes a live tile in the
    // recorded tab, and the arrival stays a chip.
    await newSessionButton(page).click();
    const dialog = launchDialog(page);
    await expect(dialog).toBeVisible();
    await pickBrowseDirectory(dialog, daemon, target.path);
    await groupSelect(dialog).selectOption({ label: "Alpha" });
    await dialog.getByLabel("Title").fill("np-launched");
    await dialog.getByRole("button", { name: "Launch" }).click();
    await expect(dialog).toBeHidden();

    const launched = await getGroupsState(page, daemon);
    const created = launched.sessions.find((s) => s.title === "np-launched");
    expect(created?.groupId).toBe(alpha.id);
    await expect.poll(() => gridSessionIds(page)).toEqual([created?.id]);
    await expect(liveTileById(page, created?.id ?? -1)).toBeVisible();
    await expect(offScreenChip(page, x.title ?? "")).toBeVisible();
    await expect(offScreenChip(page, "np-launched")).toHaveCount(0);
    await expect.poll(() => tracker.liveCount).toBe(1);
  } finally {
    await target.cleanup();
    await cleanup();
  }
});
