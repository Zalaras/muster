// Oracles and gestures for the terminal-links journeys (plan global-terminal): ⌘-click on
// URLs and paths, copy on select and ⌘K, in any Muster terminal.
//
// The open-command seam. Every scratch daemon is meant to start with `-open-cmd` pointing
// at a recording script (web-impl, helpers/daemon.ts), so no run can open a real Finder
// window or app. The record is a file in the daemon's data dir, OPEN_RECORD_FILE, with one
// line per invocation holding the script's argv: `<path>` for an open and `-R <path>` for
// a reveal. `readOpenRecord` is the only reader; if the harness records elsewhere, this
// one constant is what changes.
import { readFile, mkdtemp } from "node:fs/promises";
import { join } from "node:path";
import type { BrowserContext, Locator, Page } from "@playwright/test";
import { expect } from "@playwright/test";
import type { ScratchDaemon } from "./daemon";

export const OPEN_RECORD_FILE = "open-record.txt";

export interface OpenRecord {
  action: "open" | "reveal";
  path: string;
}

/** The open-command invocations this daemon's seam has recorded, oldest first. A missing
 * file is an empty record: nothing has been opened. */
export async function readOpenRecord(daemon: ScratchDaemon): Promise<OpenRecord[]> {
  let raw = "";
  try {
    raw = await readFile(join(daemon.dataDir, OPEN_RECORD_FILE), "utf-8");
  } catch {
    return [];
  }
  return raw
    .split("\n")
    .map((line) => line.replace(/\t/g, " ").trimEnd())
    .filter((line) => line.length > 0)
    .map(
      (line): OpenRecord =>
        line.startsWith("-R ")
          ? { action: "reveal", path: line.slice(3) }
          : { action: "open", path: line },
    );
}

/** A short scratch directory under /tmp: link text must fit on one terminal row even in a
 * dense Tiles cell, which `os.tmpdir()`'s long path does not. */
export async function shortScratchDir(): Promise<string> {
  return await mkdtemp("/tmp/mx-");
}

// ── terminal hosts ───────────────────────────────────────────────────────────────────────

/** A terminal surface under test: where it is, and what it is. */
export interface LinkHost {
  name: string;
  /** `shell` runs a real shell; `claude` is the harness stub that echoes `stub-echo:<line>`. */
  kind: "shell" | "claude";
  /** The pane root (`.terminal-surface`). */
  region: Locator;
  /** The tmux session its bridge attaches to. */
  target: string;
}

/** Types `literal` so it appears on exactly one terminal row.
 *
 * A shell prints it with `printf` from two halves, so the typed command line never holds
 * the literal and only the output row is a link. The Claude stub echoes what it is typed,
 * so it gets the literal itself (the output row is then the last match). */
export async function emitText(page: Page, host: LinkHost, literal: string): Promise<void> {
  await host.region.click({ position: { x: 20, y: 20 } });
  if (host.kind === "claude") {
    await page.keyboard.type(literal);
    await page.keyboard.press("Enter");
    return;
  }
  const mid = Math.floor(literal.length / 2);
  const a = literal.slice(0, mid);
  const b = literal.slice(mid);
  await page.keyboard.type(`printf '%s%s\\n' "${a}" "${b}"`);
  await page.keyboard.press("Enter");
}

/** Makes a shell host print an OSC 8 hyperlink: `text` on screen, `url` behind it. The
 * printf format carries the escape sequences (`\e]8;;<url>\e\\<text>\e]8;;\e\\`) and
 * the URL and the text each go in as two arguments, so the typed command line holds neither
 * whole and only the output row matches the text. */
export async function emitOscLink(
  page: Page,
  host: LinkHost,
  url: string,
  text: string,
): Promise<void> {
  const urlMid = Math.floor(url.length / 2);
  const textMid = Math.floor(text.length / 2);
  await host.region.click({ position: { x: 20, y: 20 } });
  await page.keyboard.type(
    `printf '\\e]8;;%s%s\\e\\\\%s%s\\e]8;;\\e\\\\\\n' ${url.slice(0, urlMid)} ${url.slice(urlMid)} ${text.slice(0, textMid)} ${text.slice(textMid)}`,
  );
  await page.keyboard.press("Enter");
}

/** The terminal row showing `text` — the last match, which is the output row. */
export function linkRow(host: LinkHost, text: string): Locator {
  // The literal must not sit inside a longer path: `/tmp/x/run.sh` is a substring of the
  // row `~/../../tmp/x/run.sh`, so a bare substring match picks the wrong row.
  const escaped = text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return host.region.getByText(new RegExp(`(?<![./~])${escaped}`)).last();
}

/** The page coordinates of the last characters of the row. xterm's screen layer sits over
 * the row spans and takes the pointer, as it does for a real user, so Playwright's
 * actionability check never sees a span as the hit target: the gestures below drive
 * `page.mouse` at the row's absolute bounding box instead. */
async function endOfRow(row: Locator): Promise<{ x: number; y: number }> {
  // xterm replaces row nodes on a render, so the box is read inside the retry: a stale
  // read between a poll and a second read would otherwise throw.
  let box: { x: number; y: number; width: number; height: number } | null = null;
  await expect
    .poll(
      async () => {
        box = await row.boundingBox();
        return box !== null;
      },
      { message: "waiting for the row to have a stable bounding box" },
    )
    .toBe(true);
  const b = box as unknown as { x: number; y: number; width: number; height: number };
  return { x: b.x + Math.max(1, b.width - 3), y: b.y + b.height / 2 };
}

/** Hovers the last characters of the row — inside the link, since every row this suite
 * emits ends with its link. */
export async function hoverLink(row: Locator): Promise<void> {
  const { x, y } = await endOfRow(row);
  await row.page().mouse.move(x, y);
}

/** A plain click, or with `cmd` a ⌘-click (Meta held around press and release), on the
 * end of the row. */
export async function clickLink(row: Locator, opts: { cmd?: boolean } = {}): Promise<void> {
  const { x, y } = await endOfRow(row);
  const page = row.page();
  await page.mouse.move(x, y);
  if (opts.cmd) await page.keyboard.down("Meta");
  try {
    await page.mouse.down();
    await page.mouse.up();
  } finally {
    if (opts.cmd) await page.keyboard.up("Meta");
  }
}

/** Moves the pointer onto an empty cell of the pane, leaving any link. */
export async function moveOffLinks(page: Page, region: Locator): Promise<void> {
  const box = await region.boundingBox();
  if (!box) throw new Error("pane has no bounding box");
  await page.mouse.move(box.x + box.width - 6, box.y + box.height - 6);
}

// ── new tabs ─────────────────────────────────────────────────────────────────────────────

/** Every page the context opens from construction on. */
export class NewTabs {
  readonly pages: Page[] = [];

  constructor(context: BrowserContext) {
    context.on("page", (p) => this.pages.push(p));
  }

  urls(): string[] {
    return this.pages.map((p) => p.url());
  }
}

// ── clipboard ────────────────────────────────────────────────────────────────────────────

export async function grantClipboard(
  context: BrowserContext,
  daemon: ScratchDaemon,
): Promise<void> {
  await context.grantPermissions(["clipboard-read", "clipboard-write"], { origin: daemon.baseURL });
}

export async function readClipboard(page: Page): Promise<string> {
  return await page.evaluate(() => navigator.clipboard.readText());
}

export async function writeClipboard(page: Page, text: string): Promise<void> {
  await page.evaluate((t) => navigator.clipboard.writeText(t), text);
}

/** Drag-selects the whole of one row with the real pointer: press inside its first cell,
 * drag past its last character, release. */
export async function dragSelectRow(page: Page, row: Locator): Promise<void> {
  await expect
    .poll(async () => (await row.boundingBox()) !== null, {
      message: "waiting for the row to have a stable bounding box",
    })
    .toBe(true);
  const box = await row.boundingBox();
  if (!box) throw new Error("terminal row has no bounding box");
  const y = box.y + box.height / 2;
  await page.mouse.move(box.x + 1, y);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width + 40, y, { steps: 10 });
  await page.mouse.up();
}

/** Drag-selects across empty cells low in the pane, where no text has been written. */
export async function dragSelectBlank(page: Page, region: Locator): Promise<void> {
  const box = await region.boundingBox();
  if (!box) throw new Error("pane has no bounding box");
  const y = box.y + box.height - 30;
  await page.mouse.move(box.x + 20, y);
  await page.mouse.down();
  await page.mouse.move(box.x + 220, y, { steps: 10 });
  await page.mouse.up();
}
