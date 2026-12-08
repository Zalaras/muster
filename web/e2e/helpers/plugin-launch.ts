// Locators, launch helpers and oracles for plan muster-plugin-harness: the launch dialog's
// `Include Muster Claude Plugin` switch on the New and Resume tabs, the spawned `claude`
// argv's two plugin flags, the repo row's `lastPlugin`, the pane environment's
// `MUSTER_DATA_DIR`, and the `musterd` client run as a child process against a scratch daemon.
//
// Roles and names are the plan's Testable UI Elements rows: the switch is a native checkbox
// with `role="switch"` named by its label; the three hints are plain text, located by their
// pinned wording. Claude Code is faked (the stub `claude` ignores its argv), so what a launch
// passed is read from the pane's start command, the oracle bypass.spec.ts and
// effort-launch.spec.ts already use.
//
// The argv oracle takes no flag NAME from this file's knowledge of Claude Code beyond the two
// strings the plan's REQ-2 and the protocol contract quote (`--plugin-dir`, `--settings`);
// the data dir's basename carries a space and a per-daemon random suffix, so the path check is
// "the daemon's own folder", never a pattern that another daemon's argv could satisfy.
import { execFile } from "node:child_process";
import { realpath } from "node:fs/promises";
import { basename, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";
import type { Locator, Page } from "@playwright/test";
import { expect } from "@playwright/test";
import type { ScratchDaemon } from "./daemon";
import { envelopedSessionStart, rawStop, rawUserPromptSubmit } from "./payloads";
import type { RepoObject } from "./resume";
import { envelopeOpts, getState, type LaunchBody, type SessionObject } from "./session";

const execFileAsync = promisify(execFile);

const here = fileURLToPath(new URL(".", import.meta.url));
const musterdBin = resolve(here, "../../../bin/musterd");

/** The `bin/musterd` the scratch daemons run, for a command typed into a pane. */
export const MUSTERD_BIN = musterdBin;

export const PLUGIN_SWITCH_NAME = "Include Muster Claude Plugin";

export const NEW_HINT =
  "Claude can read and change this session in Muster (notes, title, groups…) with the musterd command line. Ending or removing sessions still asks.";

/** The switch on whichever tab is showing: exactly one is visible per tab (Testable UI Elements). */
export function pluginSwitch(dialog: Locator): Locator {
  return dialog.getByRole("switch", { name: PLUGIN_SWITCH_NAME });
}

/** The New tab's fixed hint line. */
export function newHint(dialog: Locator): Locator {
  return dialog.getByText(NEW_HINT);
}

/** The Resume tab's hint for a picked entry whose `plugin` is known. */
export function keptHint(dialog: Locator): Locator {
  return dialog.getByText(/Kept from this session.s earlier Muster launch\./);
}

/** The Resume tab's hint otherwise. */
export function folderHint(dialog: Locator): Locator {
  return dialog.getByText(/This folder.s last choice\./);
}

// --- launching ---

export type PluginLaunchBody = LaunchBody & { plugin?: unknown };

/** The Session object with the field this plan adds (kb:anchor/ws.session). */
export type PluginSession = SessionObject & { plugin: boolean };

/**
 * `POST /api/sessions` with `plugin` in the body when given (`undefined` leaves the key out),
 * returning the raw status and body so a refusal can be asserted; `launchViaApi` is the
 * throwing form. `plugin` is typed `unknown` so a test can send a non-boolean.
 */
export async function postLaunch(
  page: Page,
  daemon: ScratchDaemon,
  body: PluginLaunchBody,
): Promise<{ status: number; body: Record<string, unknown> }> {
  const res = await page.request.post(`${daemon.baseURL}/api/sessions`, {
    data: {
      directory: body.directory,
      title: body.title,
      model: body.model ?? "haiku",
      permissionMode: body.permissionMode ?? "default",
      ...(body.plugin !== undefined ? { plugin: body.plugin } : {}),
    },
  });
  return { status: res.status(), body: (await res.json()) as Record<string, unknown> };
}

export async function launchViaApi(
  page: Page,
  daemon: ScratchDaemon,
  body: PluginLaunchBody,
): Promise<PluginSession> {
  const res = await postLaunch(page, daemon, body);
  if (res.status !== 201) {
    throw new Error(`launch failed: ${res.status} ${JSON.stringify(res.body)}`);
  }
  return res.body as unknown as PluginSession;
}

/** Binds a launched session to a Claude session id through a measured, enveloped `SessionStart`. */
export async function bindClaudeId(
  page: Page,
  daemon: ScratchDaemon,
  session: SessionObject,
  claudeId: string,
): Promise<void> {
  const res = await page.request.post(daemon.ingestURL("hook"), {
    data: envelopedSessionStart(claudeId, await envelopeOpts(session, daemon)),
  });
  expect(res.status()).toBe(200);
  await expect
    .poll(
      async () =>
        (await getState(page, daemon)).sessions.find((s) => s.id === session.id)?.claudeSessionId,
      { message: `session ${session.id} is bound to ${claudeId}` },
    )
    .toBe(claudeId);
}

/** Drives a bound session to idle with one completed turn, as claude-restart.ts's openSession does. */
export async function completeTurn(
  page: Page,
  daemon: ScratchDaemon,
  session: SessionObject,
  claudeId: string,
): Promise<void> {
  const hook = async (data: Record<string, unknown>) => {
    const res = await page.request.post(daemon.ingestURL("hook"), { data });
    expect(res.status()).toBe(200);
  };
  await hook(rawUserPromptSubmit(claudeId, { promptId: "p1" }));
  await hook(rawStop(claudeId, { promptId: "p1", backgroundTasks: [] }));
  await expect
    .poll(
      async () => (await getState(page, daemon)).sessions.find((s) => s.id === session.id)?.state,
      { message: `session ${session.id} is idle after its turn` },
    )
    .toBe("idle");
}

/** Ends a session through the real `POST /api/sessions/{id}/end` and waits for the row to read ended. */
export async function endAndWait(page: Page, daemon: ScratchDaemon, id: number): Promise<void> {
  const res = await page.request.post(`${daemon.baseURL}/api/sessions/${id}/end`);
  expect(res.status()).toBe(200);
  await expect
    .poll(async () => (await getState(page, daemon)).sessions.find((s) => s.id === id)?.alive)
    .toBe(false);
}

// --- oracles ---

/** The session row as `GET /api/state` serves it, with the plugin field. */
export async function wireSession(
  page: Page,
  daemon: ScratchDaemon,
  id: number,
): Promise<PluginSession> {
  const found = (await getState(page, daemon)).sessions.find((s) => s.id === id);
  if (!found) throw new Error(`session ${id} not found in state snapshot`);
  return found as PluginSession;
}

/** The argv tmux recorded for the session's pane. */
export async function startCommand(daemon: ScratchDaemon, tmuxTarget: string): Promise<string> {
  return await daemon.paneStartCommand(tmuxTarget);
}

/** How many times `cmd` names this daemon's own `<data-dir>/plugin` folder. */
function pluginFolderMentions(daemon: ScratchDaemon, cmd: string): number {
  return cmd.split(`${basename(daemon.dataDir)}/plugin`).length - 1;
}

/**
 * Both flags, each pointing into THIS daemon's `<data-dir>/plugin`: `--plugin-dir <folder>` and
 * `--settings <folder>/settings.json` name that folder twice between them.
 */
export function expectBothPluginFlags(daemon: ScratchDaemon, cmd: string, label: string): void {
  expect(cmd, `${label}: carries --plugin-dir`).toContain("--plugin-dir");
  expect(cmd, `${label}: carries --settings`).toContain("--settings");
  expect(cmd, `${label}: --settings names the plugin folder's settings.json`).toContain(
    `${basename(daemon.dataDir)}/plugin/settings.json`,
  );
  expect(
    pluginFolderMentions(daemon, cmd),
    `${label}: both flags point into this daemon's <data-dir>/plugin`,
  ).toBe(2);
}

/** Neither flag. */
export function expectNoPluginFlags(cmd: string, label: string): void {
  expect(cmd, `${label}: no --plugin-dir`).not.toContain("--plugin-dir");
  expect(cmd, `${label}: no --settings`).not.toContain("--settings");
}

/** `GET /api/repos` with the field this plan adds. */
export async function repoLastPlugin(
  page: Page,
  daemon: ScratchDaemon,
  path: string,
): Promise<boolean | null | undefined> {
  const res = await page.request.get(`${daemon.baseURL}/api/repos`);
  expect(res.status()).toBe(200);
  const repos = (await res.json()) as Array<RepoObject & { lastPlugin?: boolean | null }>;
  const repo = repos.find((r) => r.path === path);
  if (!repo) throw new Error(`no repo row for ${path}`);
  return repo.lastPlugin;
}

/** The dialog's rendered height in CSS pixels. */
export async function dialogHeight(dialog: Locator): Promise<number> {
  return await dialog.evaluate((el) => el.getBoundingClientRect().height);
}

/** The daemon's data dir and a path inside it compare by real path (the scratch dir sits under a symlinked tmpdir). */
export async function sameDir(a: string | null, b: string): Promise<boolean> {
  if (a === null) return false;
  try {
    return (await realpath(a)) === (await realpath(b));
  } catch {
    return false;
  }
}

/**
 * The tmux server's GLOBAL environment value for `name`, or null when unset — the inherited
 * environment a pane gets when the daemon sets no session-level value, which is where a leaked
 * `MUSTER_DATA_DIR` from a parent Muster would show.
 */
export async function tmuxGlobalEnv(daemon: ScratchDaemon, name: string): Promise<string | null> {
  try {
    const { stdout } = await execFileAsync("tmux", [
      "-S",
      daemon.tmuxSocket,
      "show-environment",
      "-g",
      name,
    ]);
    const trimmed = stdout.trim();
    return trimmed.startsWith(`${name}=`) ? trimmed.slice(name.length + 1) : null;
  } catch {
    return null;
  }
}

// --- the musterd client as a child process ---

export interface CliResult {
  code: number;
  stdout: string;
  stderr: string;
}

export interface CliOpts {
  /** `MUSTER_DATA_DIR` for the child; omitted from its environment when undefined. */
  dataDirEnv?: string | undefined;
  /** `MUSTER_SESSION` for the child; omitted from its environment when undefined. */
  sessionEnv?: string | undefined;
  /**
   * The child's HOME. The client's default data dir derives from it, so a client that ignores
   * `MUSTER_DATA_DIR` falls through to an empty directory (exit 3) instead of reaching the
   * developer's real daemon.
   */
  home: string;
}

/**
 * Runs `bin/musterd <args…>` as the client (a command word first, so it never starts a daemon).
 * The child's environment is this process's with every `MUSTER_*` variable removed, then the
 * ones `opts` names set, so a run launched from inside a Muster session behaves as a bare shell.
 */
export async function musterd(args: string[], opts: CliOpts): Promise<CliResult> {
  const env: Record<string, string> = {};
  for (const [k, v] of Object.entries(process.env)) {
    if (v !== undefined && !k.startsWith("MUSTER_")) env[k] = v;
  }
  env.HOME = opts.home;
  if (opts.dataDirEnv !== undefined) env.MUSTER_DATA_DIR = opts.dataDirEnv;
  if (opts.sessionEnv !== undefined) env.MUSTER_SESSION = opts.sessionEnv;
  try {
    const { stdout, stderr } = await execFileAsync(musterdBin, args, { env });
    return { code: 0, stdout, stderr };
  } catch (err) {
    const e = err as { code?: number; stdout?: string; stderr?: string };
    return {
      code: typeof e.code === "number" ? e.code : -1,
      stdout: e.stdout ?? "",
      stderr: e.stderr ?? "",
    };
  }
}

/** A client run against `daemon` by `-data-dir`, so the environment plays no part. */
export async function musterdAt(daemon: ScratchDaemon, args: string[]): Promise<CliResult> {
  return await musterd([...args, "-data-dir", daemon.dataDir], { home: daemon.dataDir });
}
