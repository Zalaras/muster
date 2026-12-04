// tiles — the display properties of the Tiles grid: what the grid does for a given snapshot when the
// user drags a tile, clicks a chip in the off-screen row or tabs through the tile controls needs no
// daemon to falsify — order and membership are per-window client state
// (kb:adr/tiles-order-ephemeral-per-window). The view and the tile limit are prefs the dashboard
// adopts only from the broadcast, so every fixture here is a `tiles-*` scenario recorded with
// `view: "tiles"`; a live tile's terminal is blank (the harness answers its socket and stays
// silent) but present. The tab bar, the row and the header are tiles-groups.spec.ts's; the
// journeys — End and Remove round-trips, limit PUTs, tmux geometry, hooks changing a tile, the
// daemon going down — stay in web/e2e/.
import { expect, type Locator, type Page, settleFor, test } from "./helpers/harness";
import { dragTileOnto, liveTile, tileDragHandle, tilesGridOrder } from "./helpers/tiles";
import { chip, chipTitles, offRow, tabList } from "./helpers/tiles-groups";

/** Opens a Tiles fixture and waits for its full 2×2 grid, returning the titles of its tiles. */
async function openGrid(
  page: Page,
  open: (name: string) => Promise<unknown>,
  scenario: string,
): Promise<string[]> {
  await page.setViewportSize({ width: 1280, height: 800 });
  await open(scenario);
  await expect(page.getByRole("button", { name: "Tiles", exact: true })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await expect(tabList(page)).toBeVisible();
  await expect(page.locator("#tiles-grid article.tile")).toHaveCount(4);
  return await tilesGridOrder(page);
}

/** The Maximise button in a tile's header. */
function maximise(tile: Locator): Locator {
  return tile.getByRole("button", { name: "Maximise", exact: true });
}

/** Whether `button` is the document's active element right now — node identity, not a
 * re-resolved locator, so a rebuilt button with the same name cannot pass. */
async function isActiveNode(button: Locator): Promise<boolean> {
  return await button.evaluate((el) => el === document.activeElement);
}

test("a focused tile header button survives a render tick and still maximises via a separate keyboard Enter (REQ-24, Major 1, Major 2)", async ({
  page,
  dashboard,
}) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  const fixture = await dashboard.open("tiles-one");
  expect(fixture.snapshot.sessions).toHaveLength(1);
  const tile = liveTile(page, "solo");
  await expect(tile).toBeVisible();
  const button = maximise(tile);
  await button.focus();
  await expect(button).toBeFocused();
  const before = await button.elementHandle();

  // Outlive a render tick (the installed clock drives `setInterval(render, 1000)`), then
  // prove focus STAYED on the very same node — a rebuilt button would be a new element.
  await settleFor(page, 1_400);
  await expect(button).toBeFocused();
  expect(await isActiveNode(button)).toBe(true);
  expect(await page.evaluate((el) => el === document.activeElement, before)).toBe(true);

  await page.keyboard.press("Enter");
  await expect(tile.getByRole("button", { name: "Back to the grid", exact: true })).toBeVisible();
});

// The Tiles grid stops re-sorting itself on every render; only a drag reorders it, and the order
// is client-only state.
test("dragging a tile's header onto an earlier tile reorders backward (E2)", async ({
  page,
  dashboard,
}) => {
  const orderBefore = await openGrid(page, dashboard.open, "tiles-four");
  const [slot1, slot2, slot3, slot4] = orderBefore;
  if (!slot1 || !slot2 || !slot3 || !slot4) throw new Error("expected 4 distinct tile titles");

  // Edge Case 2 backward case: [A,B,C,D], drop D on B -> [A,D,B,C].
  await dragTileOnto(page, slot4, slot2);

  await expect.poll(() => tilesGridOrder(page)).toEqual([slot1, slot4, slot2, slot3]);
  await expect(page.locator("article.tile.dragging")).toHaveCount(0);
  await expect(page.locator("article.tile.drop-target")).toHaveCount(0);
  await settleFor(page, 1_100);
  expect(await tilesGridOrder(page)).toEqual([slot1, slot4, slot2, slot3]);
});

test("clicking a live chip in a full grid puts its session in the active tile's slot and the replaced session becomes a chip (REQ-5, E7)", async ({
  page,
  dashboard,
}) => {
  const orderBefore = await openGrid(page, dashboard.open, "tiles-over-limit");
  const [, second] = orderBefore;
  if (!second) throw new Error("expected a second tile");
  const [firstChip] = (await chipTitles(page)).filter((t) => !t.includes("ended"));
  if (!firstChip) throw new Error("expected a live chip");
  const expected = orderBefore.map((t) => (t === second ? firstChip : t));

  await liveTile(page, second).click();
  await expect(liveTile(page, second)).toHaveClass(/\bactive\b/);
  await chip(page, firstChip).click();

  await expect(liveTile(page, firstChip)).toBeVisible();
  await expect(liveTile(page, firstChip)).toHaveClass(/\bactive\b/);
  await expect(page.locator("#tiles-grid article.tile")).toHaveCount(4);
  expect(await tilesGridOrder(page)).toEqual(expected);
  await expect(chip(page, second)).toBeVisible();
  await expect(chip(page, firstChip)).toHaveCount(0);
  await settleFor(page, 1_100);
  expect(await tilesGridOrder(page)).toEqual(expected);
});

test("a drag released over the off-screen row leaves the tile order unchanged (E8)", async ({
  page,
  dashboard,
}) => {
  const orderBefore = await openGrid(page, dashboard.open, "tiles-over-limit");
  const [dragged] = orderBefore;
  if (!dragged) throw new Error("expected a live tile to drag");
  const chipsBefore = await chipTitles(page);

  await tileDragHandle(page, dragged).dragTo(offRow(page));

  await expect(page.locator("article.tile.dragging")).toHaveCount(0);
  await expect(page.locator("article.tile.drop-target")).toHaveCount(0);
  expect(await tilesGridOrder(page)).toEqual(orderBefore);
  await settleFor(page, 1_100);
  expect(await tilesGridOrder(page)).toEqual(orderBefore);
  expect(await chipTitles(page)).toEqual(chipsBefore);
});
