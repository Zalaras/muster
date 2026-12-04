import { basename } from "node:path";
import { expect, test } from "./helpers/fixtures";
import { newSessionButton } from "./helpers/railcards";
import { childEntry, crumbButton, launchDialog } from "./helpers/picker";
import { browseScratchDirectory, launchSession } from "./helpers/session";
import { activeElementInsideTerminal, liveTile, terminalRegion } from "./helpers/terminal";
import { enterTiles, gridSessionIds, gridTiles, offScreenChip } from "./helpers/tiles-tabs";

// TODO.md "Create new session from tile view": a launch made from Tiles always lands as
// a live tile (taking a free slot, else the active tile's slot, kb:adr/tiles-bring-on-screen-free-slot-else-active-tile)
// rather than an off-screen chip, driving the same #launch-dialog as everywhere else.
//
// The rail-card-improvements work (kb:adr/launch-new-session-button-in-masthead)
// retired the Tiles toolbar's own `#tiles-new-session-button`: the single masthead
// `#new-session-button` (`helpers/railcards.ts`) now stays mounted and visible in both
// views, so this file no longer needs its own view-scoped locator.
//
// Grid membership depends on the EXACT total session count (`toHaveCount(4)` on the grid,
// the `#tiles-empty` state) and prefs are global per daemon, so — like views.spec.ts —
// every test here takes the per-test `daemon` fixture (helpers/fixtures.ts).
//
// The masthead button's presence in Tiles, the Tiles-only button's absence and the dialog
// it opens are a render test in web/render/launch.spec.ts since 2026-10-20
// (plans/_audit/relevel/launch-update.md), against the `empty-tiles` fixture: the view is a
// pref the dashboard adopts only from the broadcast.

test("a session launched from Tiles appears as a live tile", async ({ page, daemon }) => {
  const { path: dir, cleanup } = await browseScratchDirectory(daemon);
  try {
    await page.goto(daemon.dashboardUrl);
    await page.getByRole("button", { name: "Tiles", exact: true }).click();
    await newSessionButton(page).click();
    const dialog = launchDialog(page);

    // No prior launches on this fresh daemon, so the dialog opens directly on the
    // browse root — `dir` is a direct child of it (the new-session-dialog change: the
    // Browse…/Use this folder flow no longer exists; the listed directory is the
    // selection).
    await childEntry(dialog, basename(dir)).click();
    await dialog.getByLabel("Title").fill("from-tiles");
    await dialog.getByRole("button", { name: "Launch" }).click();
    await expect(dialog).toBeHidden();

    await expect(liveTile(page, "from-tiles")).toBeVisible();
    await expect(offScreenChip(page, "from-tiles")).toHaveCount(0);
  } finally {
    await cleanup();
  }
});

test("launching from Tiles with a full 2×2 grid replaces the active tile with the new session, which gets keyboard focus, and the replaced session becomes a chip (E11, REQ-5)", async ({
  page,
  daemon,
}) => {
  // All four seeds live under the daemon's browse root (not an arbitrary system tmp
  // dir, as a plain `scratchDirectory()` would give) so `browse.path` — reached below
  // via crumb navigation up to that shared root — is actually navigable from wherever
  // the most-recently-launched seed leaves the dialog open.
  const dirs = await Promise.all([1, 2, 3, 4].map(() => browseScratchDirectory(daemon)));
  const browse = await browseScratchDirectory(daemon);
  try {
    await page.goto(daemon.dashboardUrl);
    const seeds = [];
    for (const [i, d] of dirs.entries()) {
      seeds.push(await launchSession(page, daemon, { directory: d.path, title: `seed-${i + 1}` }));
    }
    await enterTiles(page);
    await expect(gridTiles(page)).toHaveCount(4);
    const before = await gridSessionIds(page);
    // The active tile defaults to the grid's first tile.
    const replaced = seeds.find((s) => s.id === before[0]);
    if (!replaced) throw new Error("expected the first tile's session among the seeds");

    await newSessionButton(page).click();
    const dialog = launchDialog(page);

    // Four prior launches means the dialog opens on the most recently launched
    // directory (a sibling of `browse.path` under the same browse root) — go up one
    // crumb to the root, then descend into `browse.path`.
    await crumbButton(dialog, basename(daemon.browseRoot)).click();
    await childEntry(dialog, basename(browse.path)).click();
    await dialog.getByLabel("Title").fill("fifth");
    await dialog.getByRole("button", { name: "Launch" }).click();
    await expect(dialog).toBeHidden();

    // The new session takes the active tile's slot; the grid stays at 4; exactly the replaced
    // seed is now a chip, and the other three seeds are where they were.
    await expect(liveTile(page, "fifth")).toBeVisible();
    await expect(gridTiles(page)).toHaveCount(4);
    await expect(offScreenChip(page, replaced.title ?? "")).toBeVisible();
    await expect(offScreenChip(page, "fifth")).toHaveCount(0);
    const after = await gridSessionIds(page);
    expect(after.slice(1)).toEqual(before.slice(1));
    expect(after).not.toContain(replaced.id);

    // A launch also moves keyboard focus into the new terminal, with no click.
    await expect(terminalRegion(page, "fifth")).toContainText("MUSTER-STUB-READY", {
      timeout: 15_000,
    });
    await expect.poll(() => activeElementInsideTerminal(page, "fifth")).toBe(true);
  } finally {
    await browse.cleanup();
    await Promise.all(dirs.map((d) => d.cleanup()));
  }
});
