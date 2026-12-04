// Locators and page-side oracles for the grouped Tiles view: the tab bar, the off-screen row,
// a tile's two header lines and footer. Pure DOM, no fixture knowledge, written against the
// plan's Testable UI Elements table (plans/grouped-tile-view/plan.md).
import type { Locator, Page } from "./harness";

export function tabList(page: Page): Locator {
  return page.getByRole("tablist", { name: "Tile tabs", exact: true });
}

/** The tab button itself (the `role="tab"` element holding the name, dots and count). */
export function tabButton(page: Page, name: string): Locator {
  return tabList(page)
    .getByRole("tab")
    .filter({ has: page.locator(".tname", { hasText: new RegExp(`^${name}$`) }) });
}

/** The name label inside a tab. */
export function tab(page: Page, name: string): Locator {
  return tabButton(page, name).locator(".tname");
}

export function tabNames(page: Page): Promise<string[]> {
  return tabList(page).locator(".tname").allInnerTexts();
}

/** The dot states in a tab, left to right. */
export function tabDots(button: Locator): Promise<(string | null)[]> {
  return button.locator(".tdot").evaluateAll((els) => els.map((e) => e.getAttribute("data-state")));
}

export function tabCount(button: Locator): Locator {
  return button.locator(".tn");
}

export function newGroupButton(page: Page): Locator {
  return page.getByRole("button", { name: "New group", exact: true });
}

export const INBOX = /^(● \d+ need you ▾|nothing waiting elsewhere)$/;

export function inbox(page: Page): Locator {
  return page.getByRole("button", { name: INBOX });
}

export function tilesActions(page: Page): Locator {
  return page.getByRole("button", { name: "Tiles actions", exact: true });
}

export function offRow(page: Page): Locator {
  return page.locator("#tiles-row");
}

export function chips(page: Page): Locator {
  return offRow(page).locator(".chips button");
}

export function chip(page: Page, title: string): Locator {
  return offRow(page).getByRole("button", { name: title, exact: true });
}

export function chipTitles(page: Page): Promise<string[]> {
  return chips(page).locator(".ctitle").allInnerTexts();
}

export function tilesIn(page: Page): Locator {
  return page.locator("#tiles-grid article.tile");
}

/** A tile by its session's title (the title sits in `.nm`). */
export function tileOf(page: Page, title: string): Locator {
  return tilesIn(page).filter({ has: page.locator(".nm", { hasText: title }) });
}

export function tileTitles(page: Page): Promise<string[]> {
  return tilesIn(page).locator(".nm").allInnerTexts();
}

export function emptyTabMessage(page: Page): Locator {
  return page.locator("#tiles-tab-empty");
}

/** `{x, y, width, height}` of an element, or throws when it is not laid out. */
export async function boxOf(
  loc: Locator,
): Promise<{ x: number; y: number; width: number; height: number }> {
  const box = await loc.boundingBox();
  if (!box) throw new Error("expected the element to be laid out");
  return box;
}

/** The distinct column and row counts of the tiles' top-left corners. */
export async function gridShape(page: Page): Promise<{ cols: number; rows: number }> {
  const boxes = await tilesIn(page).evaluateAll((els) =>
    els.map((e) => {
      const r = e.getBoundingClientRect();
      return { x: Math.round(r.x), y: Math.round(r.y) };
    }),
  );
  return {
    cols: new Set(boxes.map((b) => b.x)).size,
    rows: new Set(boxes.map((b) => b.y)).size,
  };
}

/** The terminal's real cols×rows in a tile, read from the xterm DOM renderer. */
export function terminalSize(tile: Locator): Promise<string> {
  return tile.evaluate((el) => {
    const screen = el.querySelector<HTMLElement>(".xterm-screen");
    const probe = el.querySelector<HTMLElement>(".xterm-char-measure-element");
    const rows = el.querySelectorAll(".xterm-rows > div").length;
    if (!screen || !probe) return "";
    const charWidth = probe.getBoundingClientRect().width / (probe.textContent?.length || 1);
    return `${Math.round(screen.getBoundingClientRect().width / charWidth)}×${rows}`;
  });
}

/** Whether `inner` lies within `outer`, with a pixel of slack. */
export function inside(
  inner: { x: number; y: number; width: number; height: number },
  outer: { x: number; y: number; width: number; height: number },
): boolean {
  return (
    inner.x >= outer.x - 1 &&
    inner.y >= outer.y - 1 &&
    inner.x + inner.width <= outer.x + outer.width + 1 &&
    inner.y + inner.height <= outer.y + outer.height + 1
  );
}
