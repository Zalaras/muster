// Locators and journeys for the grouped Tiles view (plan grouped-tile-view): the tab bar under
// the masthead, the off-screen row, the inbox, the Tiles ⋯ menu, a tile's two-line header
// controls, the Settings tile limit and the hide-ended items and reveal line.
//
// Roles and names are the plan's Testable UI Elements rows. Where the plan pins nothing — the
// off-screen row's container, the active tile's outline — nothing here guesses a class or an id:
// a chip is found by its role and exact title outside any tile, and "active" is read from what
// the next bring-on-screen does (the active tile's slot is the one a chip takes).
//
// Not in the plan's table, and kept from the Tiles view as it stands: `article.tile`, its
// `data-session-id`, `.marker`, `.geo`, `.endcap`, `.dead-surface`. Every one of those is read
// through this file or `helpers/terminal.ts`, so a markup change is one edit.
import { expect } from "@playwright/test";
import type { Locator, Page } from "@playwright/test";
import type { ScratchDaemon } from "./daemon";
import { emptyGridNote } from "../../render/helpers/tiles-groups";
import { openMenu } from "./groups";
import { openSettingsDialog, settingsCloseButton } from "./theme";

export { openMenu, menuItem } from "./groups";
export { liveTileById } from "./terminal";

function escapeRegExp(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

// --- the view ---

/** Clicks the masthead's `Tiles` segment (exact: a group or session named "Tiles…" must not
 * collide) and waits until the tab bar shows: the dashboard adopts `view` from the echo. */
export async function enterTiles(page: Page): Promise<void> {
  await page.getByRole("button", { name: "Tiles", exact: true }).click();
  await expect(page.getByRole("button", { name: "Tiles", exact: true })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await expect(tileTabs(page)).toBeVisible();
}

/** Every tile in the current grid. `:visible` keeps this right whether a maximised grid hides
 * the other tiles or removes them. */
export function gridTiles(page: Page): Locator {
  return page.locator("article.tile:visible");
}

/** The Muster session ids of the grid's tiles in grid (DOM) order. */
export async function gridSessionIds(page: Page): Promise<number[]> {
  const raw = await gridTiles(page).evaluateAll((els) =>
    els.map((el) => (el as HTMLElement).dataset["sessionId"] ?? ""),
  );
  return raw.map((v) => Number(v));
}

// --- the tab bar ---

/** `role="tablist"` named `Tile tabs`. */
export function tileTabs(page: Page): Locator {
  return page.getByRole("tablist", { name: "Tile tabs" });
}

/** A tab by the name it starts with (`All`, a group's name, `Ungrouped`): its accessible name may
 * continue with the count, so the match is a prefix. Group names in these specs never share a
 * prefix. */
export function tileTab(page: Page, name: string): Locator {
  return tileTabs(page).getByRole("tab", { name: new RegExp(`^${escapeRegExp(name)}`) });
}

/** Clicks a tab and waits until it is the chosen one. */
export async function chooseTab(page: Page, name: string): Promise<void> {
  await tileTab(page, name).click();
  await expect(tileTab(page, name)).toHaveAttribute("aria-selected", "true");
}

/** The trimmed text of every tab, in bar order. */
export async function tabLabels(page: Page): Promise<string[]> {
  return await tileTabs(page)
    .getByRole("tab")
    .evaluateAll((els) => els.map((el) => (el.textContent ?? "").trim()));
}

/** `+` at the end of the tabs: a button named `New group`. */
export function newGroupTabButton(page: Page): Locator {
  return page.locator("#view-tiles").getByRole("button", { name: "New group", exact: true });
}

/** The inbox: `● N need you ▾` or `nothing waiting elsewhere`, as button text. */
export function tilesInbox(page: Page): Locator {
  return page
    .locator("#view-tiles")
    .getByRole("button", { name: /^(● \d+ need you ▾|nothing waiting elsewhere)$/ });
}

/** The Tiles ⋯ menu button, after the inbox. */
export function tilesActionsButton(page: Page): Locator {
  return page.getByRole("button", { name: "Tiles actions", exact: true });
}

/** `No sessions in <tab> yet`, the empty tab's message: the render tier's empty-grid note
 * (web/render/helpers/tiles-groups.ts) while it reads that. */
export function emptyTabMessage(page: Page): Locator {
  return emptyGridNote(page).filter({ hasText: /^No sessions in / });
}

/** `Nothing on screen in <tab> — click a chip below`, the empty grid's line over chips. */
export function nothingOnScreenMessage(page: Page, tab: string): Locator {
  return page.getByText(`Nothing on screen in ${tab} — click a chip below`, { exact: true });
}

// --- the off-screen row ---

/** The `off-screen` label's own text node holder; the row has no mandated role. */
export function offScreenLabel(page: Page): Locator {
  return page.locator("#view-tiles").getByText(/^off-screen/);
}

/**
 * A chip in the off-screen row: a button named exactly the session's title that is not inside a
 * tile (a tile's own rename button carries the same name). `.and` keeps both conditions on the
 * one element.
 */
export function offScreenChip(page: Page, title: string): Locator {
  return page
    .locator("#view-tiles")
    .getByRole("button", { name: title, exact: true })
    .and(page.locator(":not(article.tile *)"));
}

/** The titles among `titles` that currently have a chip, in left-to-right order. */
export async function chipOrder(page: Page, titles: readonly string[]): Promise<string[]> {
  const found: Array<{ title: string; x: number }> = [];
  for (const title of titles) {
    const chip = offScreenChip(page, title);
    if ((await chip.count()) === 0) continue;
    const box = await chip.boundingBox();
    if (box) found.push({ title, x: box.x });
  }
  return found.sort((a, b) => a.x - b.x).map((f) => f.title);
}

/** The `Show` of a `N ended hidden · Show` line. In Focus the rail's foot holds it, in Tiles the
 * off-screen row; the other view's copy is hidden, so a role query finds exactly the one on
 * screen. */
export function revealShow(page: Page): Locator {
  return page.getByRole("button", { name: "Show", exact: true });
}

// --- a tile's controls (the plan's Testable UI Elements, scoped to one tile) ---

export function tileNoteGlyph(tile: Locator): Locator {
  return tile.getByRole("button", { name: "Note", exact: true });
}

export function tileMaximise(tile: Locator): Locator {
  return tile.getByRole("button", { name: "Maximise", exact: true });
}

export function tileBackToGrid(tile: Locator): Locator {
  return tile.getByRole("button", { name: "Back to the grid", exact: true });
}

export function tileSessionActions(tile: Locator): Locator {
  return tile.getByRole("button", { name: "Session actions", exact: true });
}

/** `<group> ▾`, or `No group ▾`. */
export function tileGroupControl(tile: Locator): Locator {
  return tile.getByRole("button", { name: /^(.+|No group) ▾$/ });
}

/** The model button: its name starts with the model's display name. */
export function tileModel(tile: Locator, displayName: string): Locator {
  return tile.getByRole("button", { name: new RegExp(`^${escapeRegExp(displayName)}`) });
}

/** The diff chip in any state: the Focus diff button's text, `View diff ›` or `Close diff ×`. */
export function tileDiffChip(tile: Locator): Locator {
  return tile.getByRole("button", { name: /(View diff ›|Close diff ×)$/ });
}

/** The tile's own dead surface, once its session has ended. */
export function tileEndcap(tile: Locator): Locator {
  return tile.locator(".endcap");
}

// --- journeys through a tile's menu ---

/** ⋯ → `Stop…` → confirm. Resolves once the dialog has closed. */
export async function stopFromTileMenu(page: Page, tile: Locator): Promise<void> {
  await tileSessionActions(tile).click();
  await expect(openMenu(page)).toBeVisible();
  await openMenu(page).getByRole("menuitem", { name: "Stop…", exact: true }).click();
  const dialog = page.getByRole("dialog", { name: "Stop session?" });
  await expect(dialog).toBeVisible();
  await dialog.getByRole("button", { name: "Stop session" }).click();
  await expect(dialog).toBeHidden();
}

/** ⋯ → `Remove…` → confirm. Resolves once the dialog has closed. */
export async function removeFromTileMenu(page: Page, tile: Locator): Promise<void> {
  await tileSessionActions(tile).click();
  await expect(openMenu(page)).toBeVisible();
  await openMenu(page).getByRole("menuitem", { name: "Remove…", exact: true }).click();
  const dialog = page.getByRole("dialog", { name: "Remove session?" });
  await expect(dialog).toBeVisible();
  await dialog.getByRole("button", { name: "Remove", exact: true }).click();
  await expect(dialog).toBeHidden();
}

// --- Settings: the tile limit ---

export type TileLimit = "2×2" | "3×2";

/** Settings › General › Tiles: checks the limit's radio and closes the dialog. The grid follows
 * only from the prefs echo, so callers wait on the tile count themselves. */
export async function chooseTileLimit(page: Page, limit: TileLimit): Promise<void> {
  const dialog = await openSettingsDialog(page);
  await expect(dialog).toBeVisible();
  await dialog.getByRole("radio", { name: limit, exact: true }).check();
  await settingsCloseButton(dialog).click();
  await expect(dialog).toBeHidden();
}

// --- oracles ---

/** `GET /api/state`'s `prefs`, the daemon's own truth for the tile limit and `hideEnded`. */
export async function prefsOnWire(
  page: Page,
  daemon: ScratchDaemon,
): Promise<{ density: string; hideEnded: boolean }> {
  const res = await page.request.get(`${daemon.baseURL}/api/state`);
  if (res.status() !== 200) throw new Error(`GET /api/state failed: ${res.status()}`);
  const body = (await res.json()) as { prefs: { density: string; hideEnded: boolean } };
  return { density: body.prefs.density, hideEnded: body.prefs.hideEnded };
}

/** A session's tmux window size as `<cols>x<rows>`, read fresh from the daemon's tmux. */
export async function tmuxSize(daemon: ScratchDaemon, tmuxTarget: string): Promise<string> {
  const w = await daemon.tmuxDisplay(tmuxTarget, "#{window_width}");
  const h = await daemon.tmuxDisplay(tmuxTarget, "#{window_height}");
  return `${w}x${h}`;
}
