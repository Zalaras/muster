// Locators, tmux oracles and recorders for the global-terminal journeys (plan
// global-terminal): the masthead's Terminal segment, the Terminal view and its one pane,
// the global shell's tmux session, and the `PUT /api/prefs` recorder INV-1 needs.
//
// The Terminal view's region is `<section aria-label="Global terminal">`; the pane inside it
// is the ordinary `.terminal-surface` root every surface shares, so its overlay, `role=status`
// notice and `title` hover hint are located from it. The global shell's tmux session name is
// not pinned by the plan (the implementation picks one that reconcile and the shell set
// recognise), so no spec hardcodes it: `tmuxGlobalShellSessions` finds it as the one tmux
// session on the daemon's socket that is not a session's `muster-<id>` Claude session or
// `muster-<id>-shell[-<n>]` terminal.
import { execFile } from "node:child_process";
import { homedir } from "node:os";
import { promisify } from "node:util";
import type { Locator, Page } from "@playwright/test";
import { expect } from "@playwright/test";
import { viewGroup, viewSegment } from "../../render/helpers/global-terminal";
import type { ScratchDaemon } from "./daemon";
import { lastNonBlankLine, tmuxCapturePane } from "./shellinput";

const execFileAsync = promisify(execFile);

/** The daemon user's home directory — the scratch daemon inherits this process's HOME. */
export const HOME = homedir();

export const ENDED_TEXT = "shell ended — click to start a new one";
export const SUPERSEDED_TEXT = "live view opened in another window — click to take back";
export const DISCONNECTED_TEXT = "disconnected — daemon down";

// ── masthead ─────────────────────────────────────────────────────────────────────────────

// The View switcher and its segments are pure DOM and live in the render tier's helper
// (web/render/helpers/global-terminal.ts), written once for both tiers.
export { viewGroup };

export function terminalSegment(page: Page): Locator {
  return viewSegment(page, "Terminal");
}

export function focusSegment(page: Page): Locator {
  return viewSegment(page, "Focus");
}

export function tilesSegment(page: Page): Locator {
  return viewSegment(page, "Tiles");
}

/** Asserts which of the three segments is pressed, and that the other two are not. */
export async function expectPressedSegment(
  page: Page,
  which: "Focus" | "Tiles" | "Terminal",
): Promise<void> {
  const segments = {
    Focus: focusSegment(page),
    Tiles: tilesSegment(page),
    Terminal: terminalSegment(page),
  };
  for (const [name, segment] of Object.entries(segments)) {
    await expect(segment).toHaveAttribute("aria-pressed", name === which ? "true" : "false");
  }
}

// ── the Terminal view ────────────────────────────────────────────────────────────────────

/** The view's landmark; `getByRole` skips it while hidden, so use `globalTerminalSection`
 * for "is hidden" assertions. */
export function globalTerminalRegion(page: Page): Locator {
  return page.getByRole("region", { name: "Global terminal" });
}

export function globalTerminalSection(page: Page): Locator {
  return page.locator('section[aria-label="Global terminal"]');
}

/** The one terminal pane (the shared `.terminal-surface` root) inside the Terminal view. */
export function globalPane(page: Page): Locator {
  return globalTerminalSection(page).locator(".terminal-surface");
}

export function endedOverlay(page: Page): Locator {
  return globalPane(page).getByText(ENDED_TEXT);
}

export function supersededOverlay(page: Page): Locator {
  return globalPane(page).getByText(SUPERSEDED_TEXT);
}

export function disconnectedOverlay(page: Page): Locator {
  return globalPane(page).getByText(DISCONNECTED_TEXT);
}

/** The pane's one `role="status"` notice. */
export function paneNotice(pane: Locator): Locator {
  return pane.getByRole("status");
}

/** True iff `document.activeElement` is inside the Terminal view's pane. */
export async function activeElementInsideGlobalPane(page: Page): Promise<boolean> {
  return await page.evaluate(() => {
    const active = document.activeElement;
    return active?.closest('section[aria-label="Global terminal"] .terminal-surface') != null;
  });
}

/** Types one command line into whatever has keyboard focus, then Enter. */
export async function typeCommand(page: Page, command: string): Promise<void> {
  await page.keyboard.type(command);
  await page.keyboard.press("Enter");
}

// ── prefs recorder (INV-1) ───────────────────────────────────────────────────────────────

/** Every `PUT /api/prefs` body this page sends from construction on. Build it before the
 * action under test. */
export class PrefsPutRecorder {
  readonly bodies: unknown[] = [];

  constructor(page: Page) {
    page.on("request", (req) => {
      if (req.method() !== "PUT") return;
      if (new URL(req.url()).pathname !== "/api/prefs") return;
      this.bodies.push(JSON.parse(req.postData() ?? "null"));
    });
  }
}

// ── tmux oracles — observation only, never a state source ────────────────────────────────

const SESSION_TERMINAL_NAME = /^muster-\d+(-shell(-\d+)?)?$/;

/** The tmux sessions on the daemon's socket that belong to no Muster session — the global
 * shell, when it runs. */
export async function tmuxGlobalShellSessions(daemon: ScratchDaemon): Promise<string[]> {
  return (await daemon.tmuxSessions()).filter((name) => !SESSION_TERMINAL_NAME.test(name));
}

/** Waits for exactly one global-shell tmux session and returns its name. */
export async function tmuxGlobalShellTarget(daemon: ScratchDaemon): Promise<string> {
  let found: string[] = [];
  await expect
    .poll(
      async () => {
        found = await tmuxGlobalShellSessions(daemon);
        return found.length;
      },
      { message: "waiting for exactly one global-shell tmux session" },
    )
    .toBe(1);
  const [name] = found;
  if (!name) throw new Error("global shell tmux session vanished between poll and read");
  return name;
}

/** How many tmux clients are attached to `target` right now. */
export async function tmuxAttachedClients(daemon: ScratchDaemon, target: string): Promise<number> {
  try {
    const { stdout } = await execFileAsync("tmux", [
      "-S",
      daemon.tmuxSocket,
      "list-clients",
      "-t",
      target,
      "-F",
      "#{client_name}",
    ]);
    return stdout.split("\n").filter((line) => line.trim().length > 0).length;
  } catch {
    return 0;
  }
}

/** Waits until a surface's PTY bridge is attached to `target` — typed keys before this are
 * dropped, so every journey waits here before typing. */
export async function tmuxWaitAttached(daemon: ScratchDaemon, target: string): Promise<void> {
  await expect
    .poll(() => tmuxAttachedClients(daemon, target), {
      message: `waiting for a client attached to ${target}`,
    })
    .toBeGreaterThan(0);
}

/** Ends a tmux session out from under the daemon — an external kill. */
export async function tmuxKillSession(daemon: ScratchDaemon, target: string): Promise<void> {
  await execFileAsync("tmux", ["-S", daemon.tmuxSocket, "kill-session", "-t", target]);
}

export async function tmuxPanePid(daemon: ScratchDaemon, target: string): Promise<string> {
  return await daemon.tmuxDisplay(target, "#{pane_pid}");
}

export async function tmuxHistorySize(daemon: ScratchDaemon, target: string): Promise<number> {
  return Number(await daemon.tmuxDisplay(target, "#{history_size}"));
}

/** The number of non-blank rows on the pane's visible screen (`capture-pane -p`). */
export async function tmuxVisibleRowCount(daemon: ScratchDaemon, target: string): Promise<number> {
  const capture = await tmuxCapturePane(daemon, target);
  return capture.split("\n").filter((line) => line.trim().length > 0).length;
}

export { lastNonBlankLine, tmuxCapturePane };

// ── restart-impact ───────────────────────────────────────────────────────────────────────

export interface RestartImpact {
  shells: { sessionId: number; title: string }[];
  globalShell: boolean;
}

export async function restartImpact(page: Page, daemon: ScratchDaemon): Promise<RestartImpact> {
  const res = await page.request.get(`${daemon.baseURL}/api/update/restart-impact`);
  if (res.status() !== 200) {
    throw new Error(`GET restart-impact failed: ${res.status()} ${await res.text()}`);
  }
  return (await res.json()) as RestartImpact;
}

/** The persisted `prefs.view`, read from `GET /api/state` — the oracle for "what the daemon
 * holds", independent of the Terminal segment's client-only state. */
export async function persistedView(page: Page, daemon: ScratchDaemon): Promise<string> {
  const res = await page.request.get(`${daemon.baseURL}/api/state`);
  if (res.status() !== 200) {
    throw new Error(`GET /api/state failed: ${res.status()} ${await res.text()}`);
  }
  return ((await res.json()) as { prefs: { view: string } }).prefs.view;
}
