// Locators and measures for the launch dialog's Plugin row and the one-height rule of the
// launch and Settings dialogs. Pure DOM — no daemon, no fixture knowledge.
import type { Locator, Page } from "./harness";

export const NEW_HINT =
  "Claude can read and change this session in Muster (notes, title, groups…) with the musterd command line. Ending or removing sessions still asks.";
export const KEPT_HINT = "Kept from this session's earlier Muster launch.";
export const FOLDER_HINT = "This folder's last choice.";

/** The Plugin switch — a native checkbox with `role="switch"`, named by its label. */
export function pluginSwitch(dialog: Locator): Locator {
  return dialog.getByRole("switch", { name: "Include Muster Claude Plugin" });
}

/** `#plugin-hint` — the line under the switch. */
export function pluginHint(dialog: Locator): Locator {
  return dialog.locator("#plugin-hint");
}

/** A locator's rendered box, or a thrown error naming what had none. */
export async function boxOf(loc: Locator) {
  const box = await loc.boundingBox();
  if (!box) throw new Error("locator has no box");
  return box;
}

/** The dialog's rendered height. */
export async function dialogHeight(dialog: Locator): Promise<number> {
  return (await boxOf(dialog)).height;
}

/** True when `inner`'s box lies inside `outer`'s. */
export async function isInside(inner: Locator, outer: Locator): Promise<boolean> {
  const a = await boxOf(inner);
  const b = await boxOf(outer);
  return (
    a.x >= b.x - 0.5 &&
    a.y >= b.y - 0.5 &&
    a.x + a.width <= b.x + b.width + 0.5 &&
    a.y + a.height <= b.y + b.height + 0.5
  );
}

/** Viewports the one-height rules are swept over: wide to the smallest the dialog is meant for. */
export const VIEWPORTS = [
  { width: 1440, height: 900 },
  { width: 1000, height: 700 },
  { width: 800, height: 560 },
  { width: 520, height: 480 },
] as const;

/** Answers `GET /api/past-sessions` with an empty list. */
export async function answerPastSessionsEmpty(page: Page): Promise<void> {
  await page.route("**/api/past-sessions**", (route) =>
    route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({ sessions: [], truncated: false }),
    }),
  );
}

/** Answers `GET /api/browse` with a bare listing of `path`, so a clicked recent navigates. */
export async function answerBrowse(page: Page): Promise<void> {
  await page.route("**/api/browse**", (route) => {
    const path = new URL(route.request().url()).searchParams.get("path") ?? "/";
    return route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({ path, parent: null, dirs: [] }),
    });
  });
}

/** Answers `GET /api/past-sessions` with `count` rows, more than any dialog height fits. */
export async function answerPastSessionsMany(page: Page, count: number): Promise<void> {
  const sessions = Array.from({ length: count }, (_, i) => ({
    claudeSessionId: `00000000-0000-4000-8000-${String(i).padStart(12, "0")}`,
    title: `Past session ${i + 1}`,
    lastPrompt: `prompt for session ${i + 1}`,
    lastActiveAt: new Date(Date.UTC(2026, 0, 1, 0, 0, 0) - i * 3_600_000).toISOString(),
    permissionMode: null,
    openSessionId: null,
    plugin: null,
  }));
  await page.route("**/api/past-sessions**", (route) =>
    route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({ sessions, truncated: false }),
    }),
  );
}

/** Answers `GET /api/past-sessions` with one row per entry of `plugins`, newest first, titled
 * `Plugin <n>` (1-based) and carrying that `plugin` value. */
export async function answerPastSessionsWithPlugin(
  page: Page,
  plugins: (boolean | null)[],
): Promise<void> {
  const sessions = plugins.map((plugin, i) => ({
    claudeSessionId: `00000000-0000-4000-8000-${String(i).padStart(12, "0")}`,
    title: `Plugin ${i + 1}`,
    lastPrompt: `prompt ${i + 1}`,
    lastActiveAt: new Date(Date.UTC(2026, 0, 1, 0, 0, 0) - i * 3_600_000).toISOString(),
    permissionMode: null,
    openSessionId: null,
    plugin,
  }));
  await page.route("**/api/past-sessions**", (route) =>
    route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({ sessions, truncated: false }),
    }),
  );
}
