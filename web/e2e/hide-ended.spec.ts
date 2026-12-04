import { expect, test } from "./helpers/fixtures";
import {
  createGroupViaApi,
  endSessionViaApi,
  launchTitled,
  openRailMenu,
  railCount,
} from "./helpers/groups";
import { bindClaude } from "./helpers/rail-menu";
import { sessionCard } from "./helpers/session";
import {
  chooseTab,
  enterTiles,
  gridTiles,
  liveTileById,
  menuItem,
  offScreenChip,
  openMenu,
  prefsOnWire,
  revealShow,
  stopFromTileMenu,
  tileEndcap,
  tileTab,
  tilesActionsButton,
} from "./helpers/tiles-tabs";

// Hide ended sessions (#134, plan grouped-tile-view): the saved `hideEnded` preference switched
// from the rail's ⋯ and the Tiles ⋯, the reveal line, and the one rule that spans both views:
// what is on screen never disappears under the developer. Which cards, dots, counts and chips a
// given state shows is a render test (`hide-ended` and `hide-ended-all-ended` fixtures); what
// stays here needs the daemon: the PUT, the echo into every window, the restart, a session ending
// while hidden and the focus moving off an ended card.
//
// Daemon shape (Fixture plan): every test takes the per-test `daemon` fixture, since each one
// asserts a pref and one restarts the daemon.

const HIDE = "Hide ended sessions";

test("Hide ended sessions from the rail menu hides them in both views in this window and a second one, keeps the focused ended card until focus moves, survives a daemon restart, and Show brings them back (E9, REQ-18, REQ-19, REQ-20, REQ-30, INV-3)", async ({
  page,
  browser,
  daemon,
}) => {
  await page.goto(daemon.dashboardUrl);
  const { sessions, cleanup } = await launchTitled(page, daemon, [
    "he-l1",
    "he-l2",
    "he-d1",
    "he-d2",
  ]);
  const contextB = await browser.newContext();
  try {
    const [l1, l2, d1, d2] = sessions;
    if (!l1 || !l2 || !d1 || !d2) throw new Error("expected 4 sessions");
    await endSessionViaApi(page, daemon, d1.id);
    await endSessionViaApi(page, daemon, d2.id);
    await expect(sessionCard(page, "he-d1")).toHaveClass(/ended/);
    await expect(sessionCard(page, "he-d2")).toHaveClass(/ended/);

    const pageB = await contextB.newPage();
    await pageB.goto(daemon.dashboardUrl);
    await expect(sessionCard(pageB, "he-d1")).toBeVisible();

    // The focused session is an ended one when the pref goes on.
    await sessionCard(page, "he-d1").click();
    await openRailMenu(page);
    await menuItem(page, HIDE).click();
    await expect.poll(async () => (await prefsOnWire(page, daemon)).hideEnded).toBe(true);

    await expect(sessionCard(page, "he-d2")).toHaveCount(0);
    await expect(sessionCard(page, "he-d1")).toBeVisible();
    await expect(railCount(page)).toHaveText("3 of 4");
    await expect(page.getByText(/^1 ended hidden/)).toBeVisible();
    await expect(revealShow(page)).toBeVisible();

    // The second window never clicked: it follows the echo, and its focus is on a live card.
    await expect(sessionCard(pageB, "he-d1")).toHaveCount(0);
    await expect(sessionCard(pageB, "he-d2")).toHaveCount(0);
    await expect(railCount(pageB)).toHaveText("2 of 4");

    // Focus moves to another session: the ended card goes and the count drops.
    await sessionCard(page, "he-l1").click();
    await expect(sessionCard(page, "he-d1")).toHaveCount(0);
    await expect(railCount(page)).toHaveText("2 of 4");
    await expect(page.getByText(/^2 ended hidden/)).toBeVisible();

    // Tiles: no chip, no tab count, and the reveal line ends the off-screen row.
    await enterTiles(page);
    await expect(gridTiles(page)).toHaveCount(2);
    await expect(offScreenChip(page, "he-d1")).toHaveCount(0);
    await expect(offScreenChip(page, "he-d2")).toHaveCount(0);
    await expect(tileTab(page, "All")).toHaveText(/(?<!\d)2\s*$/);
    await expect(page.getByText(/^2 ended hidden/)).toBeVisible();
    await expect(revealShow(page)).toBeVisible();
    await tilesActionsButton(page).click();
    await expect(
      openMenu(page).getByRole("menuitem", { name: /^Show ended sessions/ }),
    ).toContainText("2 hidden");
    await expect(menuItem(page, HIDE)).toHaveCount(0);
    await page.keyboard.press("Escape");

    // The preference and the view are the daemon's: both survive a restart and a reload.
    await daemon.restart();
    await page.reload();
    await expect(tileTab(page, "All")).toBeVisible();
    expect((await prefsOnWire(page, daemon)).hideEnded).toBe(true);
    await expect(gridTiles(page)).toHaveCount(2);
    await expect(offScreenChip(page, "he-d1")).toHaveCount(0);
    await expect(revealShow(page)).toBeVisible();

    // A session that ends while ended sessions are hidden is hidden at once, in Focus.
    await page.getByRole("button", { name: "Focus", exact: true }).click();
    await sessionCard(page, "he-l1").click();
    await endSessionViaApi(page, daemon, l2.id);
    await expect(sessionCard(page, "he-l2")).toHaveCount(0);
    await expect(railCount(page)).toHaveText("1 of 4");
    await expect(page.getByText(/^3 ended hidden/)).toBeVisible();

    // Show: from the reveal line, every window.
    await revealShow(page).click();
    await expect.poll(async () => (await prefsOnWire(page, daemon)).hideEnded).toBe(false);
    for (const title of ["he-l1", "he-l2", "he-d1", "he-d2"]) {
      await expect(sessionCard(page, title)).toBeVisible();
    }
    await expect(railCount(page)).not.toHaveText(/ of /);
    await expect(revealShow(page)).toHaveCount(0);
    await expect(sessionCard(pageB, "he-d1")).toBeVisible();
    await expect(sessionCard(pageB, "he-d2")).toBeVisible();
  } finally {
    await contextB.close();
    await cleanup();
  }
});

test("hiding ended sessions never closes a tile that is showing, a tab change then drops it, and Show brings it back as a chip (E9, REQ-3, REQ-18, REQ-20, INV-3)", async ({
  page,
  request,
  daemon,
}) => {
  await page.goto(daemon.dashboardUrl);
  const { sessions, cleanup } = await launchTitled(page, daemon, ["ht-a", "ht-b", "ht-c"]);
  try {
    const [a, b, c] = sessions;
    if (!a || !b || !c) throw new Error("expected 3 sessions");
    for (const s of sessions) await bindClaude(request, daemon, s, `claude-${s.title}`);
    await createGroupViaApi(page, daemon, "Other", [b.id]);

    await enterTiles(page);
    await expect(gridTiles(page)).toHaveCount(3);
    const tileC = liveTileById(page, c.id);
    await stopFromTileMenu(page, tileC);
    await expect(tileEndcap(tileC)).toContainText(/session ended/i);

    await tilesActionsButton(page).click();
    await menuItem(page, HIDE).click();
    await expect.poll(async () => (await prefsOnWire(page, daemon)).hideEnded).toBe(true);

    // Hiding never closes a tile: the ended one stays as the dead surface in its slot.
    await expect(tileEndcap(tileC)).toBeVisible();
    await expect(gridTiles(page)).toHaveCount(3);

    // Changing tab ends its stay, and it is neither tile nor chip while hidden.
    await chooseTab(page, "Other");
    await chooseTab(page, "All");
    await expect(liveTileById(page, c.id)).toHaveCount(0);
    await expect(offScreenChip(page, "ht-c")).toHaveCount(0);
    await expect(page.getByText(/^1 ended hidden/)).toBeVisible();

    await revealShow(page).click();
    await expect(offScreenChip(page, "ht-c")).toBeVisible();
    await expect(revealShow(page)).toHaveCount(0);
  } finally {
    await cleanup();
  }
});

test("while ended sessions are hidden Opt+Cmd+1 indexes the cards still shown, so it skips the hidden ended session (REQ-30)", async ({
  page,
  daemon,
}) => {
  await page.goto(daemon.dashboardUrl);
  const { sessions, cleanup } = await launchTitled(page, daemon, ["hc-dead", "hc-l1", "hc-l2"]);
  try {
    const [dead] = sessions;
    if (!dead) throw new Error("expected 3 sessions");
    await endSessionViaApi(page, daemon, dead.id);
    await expect(sessionCard(page, "hc-dead")).toHaveClass(/ended/);

    await sessionCard(page, "hc-l2").click();
    await openRailMenu(page);
    await menuItem(page, HIDE).click();
    await expect(sessionCard(page, "hc-dead")).toHaveCount(0);

    await page.keyboard.press("Alt+Meta+Digit1");
    await expect(page.locator("#mainhead .name")).toHaveText("hc-l1");
  } finally {
    await cleanup();
  }
});

test("the Tiles menu's hidden count leaves out an ended tile still on screen and counts only the ended session that is hidden (E9, REQ-3, REQ-20, REQ-30)", async ({
  page,
  daemon,
}) => {
  await page.goto(daemon.dashboardUrl);
  const { sessions, cleanup } = await launchTitled(page, daemon, ["hc-a", "hc-b", "hc-c", "hc-x"]);
  try {
    const [, b, c, x] = sessions;
    if (!b || !c || !x) throw new Error("expected 4 sessions");
    await createGroupViaApi(page, daemon, "Other", [x.id]);

    await enterTiles(page);
    await expect(gridTiles(page)).toHaveCount(4);
    const tileC = liveTileById(page, c.id);
    await stopFromTileMenu(page, tileC);
    await expect(tileEndcap(tileC)).toContainText(/session ended/i);
    await tilesActionsButton(page).click();
    await menuItem(page, HIDE).click();
    await expect.poll(async () => (await prefsOnWire(page, daemon)).hideEnded).toBe(true);

    // A tab change ends the ended tile's stay: hc-c is hidden, neither tile nor chip.
    await chooseTab(page, "Other");
    await chooseTab(page, "All");
    await expect(liveTileById(page, c.id)).toHaveCount(0);
    await expect(offScreenChip(page, "hc-c")).toHaveCount(0);

    // A second ended session whose tile is on screen stays shown, so it is not hidden.
    const tileB = liveTileById(page, b.id);
    await stopFromTileMenu(page, tileB);
    await expect(tileEndcap(tileB)).toContainText(/session ended/i);
    await expect(page.getByText(/^1 ended hidden/)).toBeVisible();
    await tilesActionsButton(page).click();
    await expect(
      openMenu(page).getByRole("menuitem", { name: /^Show ended sessions/ }),
    ).toContainText(/(?<!\d)1 hidden/);
    await page.keyboard.press("Escape");
  } finally {
    await cleanup();
  }
});

test("the Tiles menu's hidden count is the global one while a group tab is chosen, counting an ended session hidden in another tab that the tab's own reveal line leaves out (E9, REQ-18, REQ-20)", async ({
  page,
  daemon,
}) => {
  await page.goto(daemon.dashboardUrl);
  const { sessions, cleanup } = await launchTitled(page, daemon, ["hg-a", "hg-b", "hg-x"]);
  try {
    const [a, b, x] = sessions;
    if (!a || !b || !x) throw new Error("expected 3 sessions");
    await createGroupViaApi(page, daemon, "Alpha", [a.id, b.id]);
    await createGroupViaApi(page, daemon, "Other", [x.id]);

    // The ended session lives in Other, and Alpha is the tab chosen when it is hidden.
    await enterTiles(page);
    await chooseTab(page, "Alpha");
    await expect(gridTiles(page)).toHaveCount(2);
    await endSessionViaApi(page, daemon, x.id);
    await tilesActionsButton(page).click();
    await menuItem(page, HIDE).click();
    await expect.poll(async () => (await prefsOnWire(page, daemon)).hideEnded).toBe(true);

    // Alpha's reveal line speaks of Alpha's own off-grid members, of which none are ended.
    await expect(revealShow(page)).toHaveCount(0);
    await tilesActionsButton(page).click();
    await expect(
      openMenu(page).getByRole("menuitem", { name: /^Show ended sessions/ }),
    ).toContainText(/(?<!\d)1 hidden/);
    await page.keyboard.press("Escape");
  } finally {
    await cleanup();
  }
});
