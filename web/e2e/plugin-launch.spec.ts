import { access, readFile, rm, writeFile } from "node:fs/promises";
import { basename, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import {
  confirmAndCapture,
  confirmButton,
  expectRestartedInPlace,
  INSTALLED,
  openRestartDialog,
  paneId,
  paneIdentity,
  postRunningVersion,
  type RestartSession,
  waitForHello,
  wire,
} from "./helpers/claude-restart";
import { expect, settleFor, test } from "./helpers/fixtures";
import {
  expectPressedSegment,
  terminalSegment,
  tmuxGlobalShellTarget,
  tmuxWaitAttached,
} from "./helpers/global-terminal";
import { rawStop, rawUserPromptSubmit } from "./helpers/payloads";
import { currentCrumb, openLaunchDialog, recentButton } from "./helpers/picker";
import {
  bindClaudeId,
  completeTurn,
  dialogHeight,
  endAndWait,
  expectBothPluginFlags,
  expectNoPluginFlags,
  folderHint,
  keptHint,
  launchViaApi,
  newHint,
  postLaunch,
  type PluginSession,
  pluginSwitch,
  repoLastPlugin,
  sameDir,
  startCommand,
  tmuxGlobalEnv,
  wireSession,
} from "./helpers/plugin-launch";
import {
  launchPrimaryButton,
  newTab,
  pastFilterInput,
  pastList,
  pastSessionRow,
  resumeTab,
} from "./helpers/resume";
import {
  browseScratchDirectory,
  getState,
  scratchDirectory,
  sessionCard,
  waitForNextClockSecond,
} from "./helpers/session";
import { createShellViaApi, shellTmuxTarget } from "./helpers/shell";

// The Muster Claude plugin in the launch dialog and in what a session's `claude` is started with
// (plan muster-plugin-harness: E1-E5, E8 and the journeys the rest of its REQs need).
//
// Fixture plan: the per-test `daemon` fixture. Every test asserts the repos list's remembered
// plugin choice or a restart's argv, both daemon-global, and some restart or kill the daemon.
//
// Claude Code is faked: the stub `claude` ignores its argv, so what a launch passed is read from
// the pane's start command (`daemon.paneStartCommand`), the oracle bypass.spec.ts and
// effort-launch.spec.ts use for `--permission-mode` and `--effort`.
//
// What the display shows for a given state — the switch under Start in and under Group, the
// hint wording, the dialogs' one height on `empty` and on a fixture — is a render test
// (web/render/, R1-R9); the journeys here are the ones that need the daemon: what a launch
// sends and spawns, what the repo and past-session lists remember, and what survives a restart.

const PLUGIN_SOURCE = resolve(
  fileURLToPath(new URL(".", import.meta.url)),
  "../../internal/claudecode/plugin",
);
const PLUGIN_FILES = [".claude-plugin/plugin.json", "skills/cli/SKILL.md", "settings.json"];

function isSessionsPost(r: { method(): string; url(): string }): boolean {
  return r.method() === "POST" && new URL(r.url()).pathname === "/api/sessions";
}

async function startCommandOfTitle(
  page: Parameters<typeof getState>[0],
  daemon: Parameters<typeof getState>[1],
  title: string,
): Promise<{ id: number; cmd: string }> {
  const matches = (await getState(page, daemon)).sessions.filter((s) => s.title === title);
  expect(matches, `exactly one session titled ${title}`).toHaveLength(1);
  const [session] = matches;
  if (!session) throw new Error("unreachable: toHaveLength(1) just passed");
  return { id: session.id, cmd: await daemon.paneStartCommand(session.tmuxTarget) };
}

// --- launching from the New tab ---

test("launching with the switch on sends plugin true, starts claude with both plugin flags into the data dir, and records the row and the folder's choice, leaving a plain session alone (REQ-2, REQ-4, REQ-8, REQ-11, E1)", async ({
  page,
  daemon,
}) => {
  const bystanderDir = await scratchDirectory();
  try {
    await page.goto(daemon.dashboardUrl);
    const bystander = await launchViaApi(page, daemon, {
      directory: bystanderDir.path,
      title: "plugin-e1-plain",
    });

    const dialog = await openLaunchDialog(page);
    await pluginSwitch(dialog).click();
    await expect(pluginSwitch(dialog)).toBeChecked();
    await dialog.getByLabel("Title").fill("plugin-e1-on");
    const request = page.waitForRequest(isSessionsPost);
    await launchPrimaryButton(dialog).click();
    await expect(dialog).toBeHidden();

    expect(((await request).postDataJSON() as Record<string, unknown>).plugin).toBe(true);
    const launched = await startCommandOfTitle(page, daemon, "plugin-e1-on");
    expectBothPluginFlags(daemon, launched.cmd, "the plugin session");
    expect((await wireSession(page, daemon, launched.id)).plugin).toBe(true);
    // The dialog opens on the folder of the last launch, which is the neighbour's.
    const launchedDirectory = (await wireSession(page, daemon, launched.id)).directory;
    expect(await repoLastPlugin(page, daemon, launchedDirectory)).toBe(true);

    for (const file of PLUGIN_FILES) {
      await access(join(daemon.dataDir, "plugin", file));
    }

    // The neighbour launched without the plugin is untouched by the plugin launch.
    expectNoPluginFlags(await startCommand(daemon, bystander.tmuxTarget), "the plain neighbour");
    expect((await wireSession(page, daemon, bystander.id)).plugin).toBe(false);
  } finally {
    await bystanderDir.cleanup();
  }
});

test("the switch left off launches plain, and a folder's last plugin choice comes back on the next open and follows the latest launch (REQ-3, REQ-4, REQ-8, REQ-10, REQ-11, E1, E3)", async ({
  page,
  daemon,
}) => {
  await test.step("launching with the switch left off sends plugin false, passes neither flag and records false (REQ-3, REQ-4, REQ-8, REQ-11, E1)", async () => {
    await page.goto(daemon.dashboardUrl);
    const dialog = await openLaunchDialog(page);
    await expect(pluginSwitch(dialog)).not.toBeChecked();
    await dialog.getByLabel("Title").fill("plugin-e1-off");
    const request = page.waitForRequest(isSessionsPost);
    await launchPrimaryButton(dialog).click();
    await expect(dialog).toBeHidden();

    expect(((await request).postDataJSON() as Record<string, unknown>).plugin).toBe(false);
    const launched = await startCommandOfTitle(page, daemon, "plugin-e1-off");
    expectNoPluginFlags(launched.cmd, "the plain session");
    expect((await wireSession(page, daemon, launched.id)).plugin).toBe(false);
    expect(await repoLastPlugin(page, daemon, daemon.browseRoot)).toBe(false);
  });

  await test.step("a folder's last plugin choice comes back on the next open and follows the latest launch (REQ-8, REQ-10, E3)", async () => {
    await page.goto(daemon.dashboardUrl);

    const first = await openLaunchDialog(page);
    await pluginSwitch(first).click();
    await expect(pluginSwitch(first)).toBeChecked();
    await first.getByLabel("Title").fill("plugin-e3-on");
    await launchPrimaryButton(first).click();
    await expect(first).toBeHidden();

    const second = await openLaunchDialog(page);
    await expect(currentCrumb(second)).toHaveText(basename(daemon.browseRoot));
    await expect(pluginSwitch(second)).toBeChecked();
    await pluginSwitch(second).click();
    await expect(pluginSwitch(second)).not.toBeChecked();
    await second.getByLabel("Title").fill("plugin-e3-off");
    await launchPrimaryButton(second).click();
    await expect(second).toBeHidden();

    const third = await openLaunchDialog(page);
    await expect(currentCrumb(third)).toHaveText(basename(daemon.browseRoot));
    await expect(pluginSwitch(third)).not.toBeChecked();

    // What each launch spawned is what its switch said at the time, not what the dialog held later.
    expectBothPluginFlags(
      daemon,
      (await startCommandOfTitle(page, daemon, "plugin-e3-on")).cmd,
      "plugin-e3-on",
    );
    expectNoPluginFlags(
      (await startCommandOfTitle(page, daemon, "plugin-e3-off")).cmd,
      "plugin-e3-off",
    );
  });
});

// --- what the dialog remembers ---

// The Recent step seeds two folders, one launched with the plugin and the newest without; the
// no-data steps then hold the repos list across a reload, first with the newest folder's choice
// off, then after a newer launch with it on.
test("choosing a Recent and the repos arriving late both set the switch to the folder's own last plugin choice, unless the user already touched it (REQ-8, REQ-10, E3, standing case no-data)", async ({
  page,
  daemon,
}) => {
  const withPlugin = await browseScratchDirectory(daemon, "muster-e2e-plugin-recent-on-");
  const without = await browseScratchDirectory(daemon, "muster-e2e-plugin-recent-off-");
  let releaseRepos: () => void = () => {};
  // Holds every GET /api/repos until the returned release runs, then reloads the page so the
  // dashboard asks for them again; resolves once the first held request is in.
  const reloadHoldingRepos = async (): Promise<void> => {
    await page.unrouteAll();
    let heldRepos = 0;
    const held = new Promise<void>((resolveHeld) => {
      releaseRepos = resolveHeld;
    });
    await page.route("**/api/repos*", async (route) => {
      if (route.request().method() === "GET") {
        heldRepos += 1;
        await held;
      }
      await route.continue();
    });
    await page.reload();
    await expect.poll(() => heldRepos).toBeGreaterThan(0);
  };
  try {
    await page.goto(daemon.dashboardUrl);
    await launchViaApi(page, daemon, {
      directory: withPlugin.path,
      title: "plugin-recent-on",
      plugin: true,
    });
    await waitForNextClockSecond();
    await launchViaApi(page, daemon, {
      directory: without.path,
      title: "plugin-recent-off",
      plugin: false,
    });

    await test.step("choosing a Recent sets the switch to that folder's own last plugin choice (REQ-8, REQ-10, E3)", async () => {
      const dialog = await openLaunchDialog(page);
      // The open lands on the most recent folder, the one launched without the plugin.
      await expect(currentCrumb(dialog)).toHaveText(basename(without.path));
      await expect(pluginSwitch(dialog)).not.toBeChecked();

      await recentButton(dialog, basename(withPlugin.path)).click();
      await expect(currentCrumb(dialog)).toHaveText(basename(withPlugin.path));
      await expect(pluginSwitch(dialog)).toBeChecked();

      await recentButton(dialog, basename(without.path)).click();
      await expect(currentCrumb(dialog)).toHaveText(basename(without.path));
      await expect(pluginSwitch(dialog)).not.toBeChecked();
    });

    await test.step("a switch the user turned on before the repos answered stays on when they arrive (REQ-10, E3, standing case no-data)", async () => {
      await reloadHoldingRepos();
      const dialog = await openLaunchDialog(page);
      await pluginSwitch(dialog).click();
      await expect(pluginSwitch(dialog)).toBeChecked();

      releaseRepos();
      await expect(currentCrumb(dialog)).toHaveText(basename(without.path));
      // The folder's own last choice is off; the touched switch is not overwritten by it.
      await expect(pluginSwitch(dialog)).toBeChecked();
    });

    await test.step("until the repos answer the switch is off, and then it follows the folder's last choice (REQ-10, E3, standing case no-data)", async () => {
      await waitForNextClockSecond();
      await launchViaApi(page, daemon, {
        directory: withPlugin.path,
        title: "plugin-nodata-follow-seed",
        plugin: true,
      });
      await reloadHoldingRepos();
      const dialog = await openLaunchDialog(page);
      await expect(pluginSwitch(dialog)).toBeVisible();
      await expect(pluginSwitch(dialog)).not.toBeChecked();

      releaseRepos();
      await expect(pluginSwitch(dialog)).toBeChecked();
      await expect(currentCrumb(dialog)).toHaveText(basename(withPlugin.path));
    });
  } finally {
    releaseRepos();
    await withPlugin.cleanup();
    await without.cleanup();
  }
});

// --- keyboard focus ---

test("the switch keeps focus and its node through a real Space press and a render tick on both the New and the Resume tab (REQ-9, REQ-12)", async ({
  page,
  daemon,
}) => {
  const dir = await scratchDirectory();
  try {
    await page.goto(daemon.dashboardUrl);
    const ticker = await launchViaApi(page, daemon, {
      directory: dir.path,
      title: "plugin-focus-ticker",
    });
    await bindClaudeId(page, daemon, ticker, "claude-plugin-focus-ticker");

    // A render tick: another session's hooks change its card, so the dashboard re-renders.
    let turn = 0;
    const tick = async () => {
      turn += 1;
      const promptId = `focus-${turn}`;
      const claudeId = "claude-plugin-focus-ticker";
      const working = await page.request.post(daemon.ingestURL("hook"), {
        data: rawUserPromptSubmit(claudeId, { promptId }),
      });
      expect(working.status()).toBe(200);
      const idle = await page.request.post(daemon.ingestURL("hook"), {
        data: rawStop(claudeId, { promptId, backgroundTasks: [] }),
      });
      expect(idle.status()).toBe(200);
      await settleFor(page, 1_200);
    };
    const tagged = (name: string) => page.locator(`[data-e2e-tag="${name}"]`);
    const activeTag = async () =>
      await page.evaluate(() => document.activeElement?.getAttribute("data-e2e-tag") ?? null);

    const dialog = await openLaunchDialog(page);
    for (const [tab, name] of [
      ["New", "plugin-new"],
      ["Resume", "plugin-resume"],
    ] as const) {
      if (tab === "Resume") await resumeTab(dialog).click();
      else await expect(newTab(dialog)).toHaveAttribute("aria-selected", "true");

      const control = pluginSwitch(dialog);
      await expect(control).toHaveCount(1);
      await expect(control).not.toBeChecked();
      await control.focus();
      await control.evaluate((el, n) => el.setAttribute("data-e2e-tag", n), name);
      await page.keyboard.press("Space");
      await expect(control).toBeChecked();
      await tick();
      await expect(tagged(name), `${tab}: the switch node survived the tick`).toHaveCount(1);
      expect(await activeTag(), `${tab}: focus is still on the switch node`).toBe(name);
      await expect(control).toBeChecked();

      await page.keyboard.press("Space");
      await expect(control).not.toBeChecked();
      await tick();
      expect(await activeTag(), `${tab}: focus stayed through the second press and tick`).toBe(
        name,
      );
    }
  } finally {
    await dir.cleanup();
  }
});

// --- restart and resume keep the choice ---

test.describe("restart", () => {
  test.use({ daemonOptions: { stubClaudeVersion: INSTALLED } });

  test("restarting sessions starts the plugin session's claude with both flags again and the plain one's with neither (REQ-6, INV-1, INV-2, E2)", async ({
    page,
    request,
    daemon,
  }) => {
    const dirs = await Promise.all([scratchDirectory(), scratchDirectory()]);
    try {
      await page.goto(daemon.dashboardUrl);
      await waitForHello(page);

      const open = async (
        directory: string,
        title: string,
        version: string,
        plugin: boolean,
      ): Promise<RestartSession> => {
        const session = await launchViaApi(page, daemon, { directory, title, plugin });
        const claudeId = `claude-${title}`;
        const s: RestartSession = { session, title, claudeId };
        await bindClaudeId(page, daemon, session, claudeId);
        await postRunningVersion(request, daemon, s, version);
        await completeTurn(page, daemon, session, claudeId);
        await expect
          .poll(async () => (await wire(page, daemon, session.id)).claudeVersion)
          .toMatchObject({ running: version, behind: true });
        return s;
      };
      const withPlugin = await open(dirs[0].path, "plugin-e2-on", "2.1.317", true);
      const plain = await open(dirs[1].path, "plugin-e2-off", "2.1.316", false);

      expectBothPluginFlags(
        daemon,
        await startCommand(daemon, withPlugin.session.tmuxTarget),
        "before the restart, the plugin session",
      );
      expectNoPluginFlags(
        await startCommand(daemon, plain.session.tmuxTarget),
        "before the restart, the plain session",
      );

      const before = {
        on: await paneIdentity(daemon, withPlugin),
        off: await paneIdentity(daemon, plain),
      };
      const dialog = await openRestartDialog(page);
      const { result } = await confirmAndCapture(page, () => confirmButton(dialog).click());
      expect([...result.done].sort()).toEqual([withPlugin.session.id, plain.session.id].sort());
      await expect(dialog).toBeHidden();
      await expectRestartedInPlace(page, daemon, withPlugin, before.on);
      await expectRestartedInPlace(page, daemon, plain, before.off);

      expectBothPluginFlags(
        daemon,
        await startCommand(daemon, withPlugin.session.tmuxTarget),
        "after the restart, the plugin session",
      );
      expectNoPluginFlags(
        await startCommand(daemon, plain.session.tmuxTarget),
        "after the restart, the plain session",
      );
      expect((await wireSession(page, daemon, withPlugin.session.id)).plugin).toBe(true);
      expect((await wireSession(page, daemon, plain.session.id)).plugin).toBe(false);
      expect(await paneId(daemon, withPlugin)).toMatch(/^%\d+$/);
    } finally {
      await Promise.all(dirs.map((d) => d.cleanup()));
    }
  });
});

test("an ended plugin session resumes with both flags again after a daemon restart that rewrites a stale plugin folder, and an ended plain one with neither (REQ-1, REQ-5, INV-1, INV-2, D1, D2, standing case restart)", async ({
  page,
  daemon,
}) => {
  const dirs = await Promise.all([scratchDirectory(), scratchDirectory()]);
  try {
    await page.goto(daemon.dashboardUrl);
    const withPlugin = await launchViaApi(page, daemon, {
      directory: dirs[0].path,
      title: "plugin-resume-on",
      plugin: true,
    });
    const plain = await launchViaApi(page, daemon, {
      directory: dirs[1].path,
      title: "plugin-resume-off",
    });
    await bindClaudeId(page, daemon, withPlugin, "claude-plugin-resume-on");
    await bindClaudeId(page, daemon, plain, "claude-plugin-resume-off");
    await endAndWait(page, daemon, withPlugin.id);
    await endAndWait(page, daemon, plain.id);

    await test.step("the daemon writes the embedded plugin into its data dir on start and replaces a stale copy on the next start (REQ-1, D1, D2)", async () => {
      const target = (file: string) => join(daemon.dataDir, "plugin", file);
      for (const file of PLUGIN_FILES) {
        expect(await readFile(target(file), "utf-8"), `${file} as the binary embeds it`).toBe(
          await readFile(join(PLUGIN_SOURCE, file), "utf-8"),
        );
      }

      await daemon.kill();
      await writeFile(target(".claude-plugin/plugin.json"), '{ "stale": true }\n', "utf-8");
      await writeFile(target("stale-extra.txt"), "left by an older binary\n", "utf-8");
      await daemon.restart();

      await page.goto(daemon.dashboardUrl);
      await expect
        .poll(async () => await readFile(target(".claude-plugin/plugin.json"), "utf-8"))
        .toBe(await readFile(join(PLUGIN_SOURCE, ".claude-plugin/plugin.json"), "utf-8"));
      await expect(access(target("stale-extra.txt"))).rejects.toThrow();
      for (const file of PLUGIN_FILES) {
        expect(await readFile(target(file), "utf-8"), `${file} after the restart`).toBe(
          await readFile(join(PLUGIN_SOURCE, file), "utf-8"),
        );
      }
    });

    // The plugin folder is written again on the restart: a launch can still use it.
    for (const file of PLUGIN_FILES) {
      await access(join(daemon.dataDir, "plugin", file));
    }

    for (const title of ["plugin-resume-on", "plugin-resume-off"]) {
      const card = sessionCard(page, title);
      await card.click();
      const cap = page.locator("#dead-surface .endcap");
      await expect(cap).toBeVisible();
      await cap.getByRole("button", { name: "Resume" }).click();
      await expect(card).not.toHaveClass(/ended/);
    }

    const resumedOn = await wireSession(page, daemon, withPlugin.id);
    const resumedOff = await wireSession(page, daemon, plain.id);
    expect(resumedOn.alive).toBe(true);
    expect(resumedOff.alive).toBe(true);
    const onCmd = await startCommand(daemon, resumedOn.tmuxTarget);
    expect(onCmd).toContain("--resume claude-plugin-resume-on");
    expectBothPluginFlags(daemon, onCmd, "the resumed plugin session");
    const offCmd = await startCommand(daemon, resumedOff.tmuxTarget);
    expect(offCmd).toContain("--resume claude-plugin-resume-off");
    expectNoPluginFlags(offCmd, "the resumed plain session");
    expect(resumedOn.plugin).toBe(true);
    expect(resumedOff.plugin).toBe(false);
  } finally {
    await Promise.all(dirs.map((d) => d.cleanup()));
  }
});

// --- the plugin folder and the launch refusals ---

test("a launch whose plugin is not a boolean, or with the plugin on while its folder is missing, is refused and creates no row (REQ-11, edge case 1, D27, protocol)", async ({
  page,
  daemon,
}) => {
  await test.step("a launch whose plugin is not a boolean is refused 400 invalid_request and creates no row (REQ-11, protocol)", async () => {
    const dir = await scratchDirectory();
    try {
      await page.goto(daemon.dashboardUrl);
      const refused = await postLaunch(page, daemon, {
        directory: dir.path,
        title: "plugin-not-boolean",
        plugin: "yes",
      });
      expect(refused.status).toBe(400);
      expect(refused.body).toEqual({
        error: { code: "invalid_request", message: "plugin must be a boolean" },
      });
      expect((await getState(page, daemon)).sessions).toHaveLength(0);
    } finally {
      await dir.cleanup();
    }
  });

  await test.step("a launch with the plugin on while the data dir's plugin folder is missing is refused with launch_failed naming the plugin and creates no row (edge case 1, D27)", async () => {
    const dir = await scratchDirectory();
    try {
      await page.goto(daemon.dashboardUrl);
      await rm(join(daemon.dataDir, "plugin"), { recursive: true, force: true });

      const refused = await postLaunch(page, daemon, {
        directory: dir.path,
        title: "plugin-missing",
        plugin: true,
      });
      expect(refused.status).toBe(500);
      expect(refused.body).toMatchObject({ error: { code: "launch_failed" } });
      expect(JSON.stringify(refused.body)).toMatch(/plugin/i);
      expect((await getState(page, daemon)).sessions).toHaveLength(0);

      // Only the plugin launch is refused: the same directory launches without it.
      const plain = await postLaunch(page, daemon, {
        directory: dir.path,
        title: "plugin-missing-plain",
      });
      expect(plain.status).toBe(201);
    } finally {
      await dir.cleanup();
    }
  });
});

// --- the pane environment ---

test("every Claude pane, session terminal and the global terminal carries MUSTER_DATA_DIR equal to the daemon's data dir, with other sessions present (REQ-19, REQ-20, INV-3)", async ({
  page,
  daemon,
}) => {
  const dirs = await Promise.all([scratchDirectory(), scratchDirectory()]);
  try {
    await page.goto(daemon.dashboardUrl);
    const a = await launchViaApi(page, daemon, {
      directory: dirs[0].path,
      title: "plugin-env-a",
    });
    const b = await launchViaApi(page, daemon, {
      directory: dirs[1].path,
      title: "plugin-env-b",
    });
    const shell = await createShellViaApi(page, daemon.baseURL, a.id);
    expect(shell.target).toBe(shellTmuxTarget(a.id));
    await terminalSegment(page).click();
    await expectPressedSegment(page, "Terminal");
    const globalTarget = await tmuxGlobalShellTarget(daemon);
    await tmuxWaitAttached(daemon, globalTarget);

    for (const [label, target] of [
      ["Claude pane of A", a.tmuxTarget],
      ["Claude pane of B", b.tmuxTarget],
      ["session terminal of A", shellTmuxTarget(a.id)],
      ["global terminal", globalTarget],
    ] as const) {
      const value = await daemon.tmuxShowEnv(target, "MUSTER_DATA_DIR");
      expect(await sameDir(value, daemon.dataDir), `${label}: MUSTER_DATA_DIR is ${value}`).toBe(
        true,
      );
    }
    expect(await daemon.tmuxShowEnv(a.tmuxTarget, "MUSTER_SESSION")).toBe(String(a.id));
    expect(await daemon.tmuxShowEnv(b.tmuxTarget, "MUSTER_SESSION")).toBe(String(b.id));
    expect(await daemon.tmuxShowEnv(shellTmuxTarget(a.id), "MUSTER_SESSION")).toBeNull();
    expect(await daemon.tmuxShowEnv(globalTarget, "MUSTER_SESSION")).toBeNull();
  } finally {
    await Promise.all(dirs.map((d) => d.cleanup()));
  }
});

test.describe("daemon started inside another Muster's pane", () => {
  test.use({
    daemonOptions: { env: { MUSTER_DATA_DIR: "/nonexistent/muster-e2e-parent-data-dir" } },
  });

  test("the daemon ignores the inherited MUSTER_DATA_DIR: it serves from its own data dir, its panes carry that one, and its tmux server inherits none (REQ-19, REQ-22, edge case 5, D14)", async ({
    page,
    daemon,
  }) => {
    const dir = await scratchDirectory();
    try {
      await page.goto(daemon.dashboardUrl);
      const session = await launchViaApi(page, daemon, {
        directory: dir.path,
        title: "plugin-inherited-env",
        plugin: true,
      });
      const value = await daemon.tmuxShowEnv(session.tmuxTarget, "MUSTER_DATA_DIR");
      expect(await sameDir(value, daemon.dataDir), `the pane's MUSTER_DATA_DIR is ${value}`).toBe(
        true,
      );
      expectBothPluginFlags(
        daemon,
        await startCommand(daemon, session.tmuxTarget),
        "the plugin session of a daemon with an inherited MUSTER_DATA_DIR",
      );
      expect(await tmuxGlobalEnv(daemon, "MUSTER_DATA_DIR")).toBeNull();
    } finally {
      await dir.cleanup();
    }
  });
});

// --- the Resume tab ---

interface ResumeFolder {
  dir: { path: string; cleanup: () => Promise<void> };
  sessionOn: number;
  sessionOff: number;
}

/**
 * A folder holding: past session `claude-plugin-on` (ran in Muster with the plugin, ended),
 * `claude-plugin-off` (ran in Muster without it, ended) and `claude-plugin-never` (a transcript
 * only); the folder's last launch is then made with `folderChoice`, so the folder's remembered
 * choice differs from at least one known session's. The page has already loaded the dashboard.
 */
async function seedResumeFolder(
  page: Parameters<typeof getState>[0],
  daemon: Parameters<typeof getState>[1] & Parameters<typeof browseScratchDirectory>[0],
  folderChoice: boolean,
): Promise<ResumeFolder> {
  const dir = await browseScratchDirectory(daemon, "muster-e2e-plugin-resume-");
  await daemon.writeTranscript(dir.path, "claude-plugin-on", {
    title: "Plugin on session",
    lastPrompt: "ran with the plugin",
    mtime: new Date("2026-01-03T00:00:00Z"),
  });
  await daemon.writeTranscript(dir.path, "claude-plugin-off", {
    title: "Plugin off session",
    lastPrompt: "ran without the plugin",
    mtime: new Date("2026-01-02T00:00:00Z"),
  });
  await daemon.writeTranscript(dir.path, "claude-plugin-never", {
    title: "Never in Muster",
    lastPrompt: "ran outside Muster",
    mtime: new Date("2026-01-01T00:00:00Z"),
  });
  const on = await launchViaApi(page, daemon, {
    directory: dir.path,
    title: "plugin-seed-on",
    plugin: true,
  });
  await bindClaudeId(page, daemon, on, "claude-plugin-on");
  await endAndWait(page, daemon, on.id);
  const off = await launchViaApi(page, daemon, {
    directory: dir.path,
    title: "plugin-seed-off",
    plugin: false,
  });
  await bindClaudeId(page, daemon, off, "claude-plugin-off");
  await endAndWait(page, daemon, off.id);
  await waitForNextClockSecond();
  await launchViaApi(page, daemon, {
    directory: dir.path,
    title: "plugin-seed-folder",
    plugin: folderChoice,
  });
  return { dir, sessionOn: on.id, sessionOff: off.id };
}

/** Opens the dialog on the folder's Recent and switches to the Resume tab with its list shown. */
async function openResume(page: Parameters<typeof openLaunchDialog>[0], folder: ResumeFolder) {
  const dialog = await openLaunchDialog(page);
  await recentButton(dialog, basename(folder.dir.path)).click();
  await expect(currentCrumb(dialog)).toHaveText(basename(folder.dir.path));
  await resumeTab(dialog).click();
  await expect(pastSessionRow(dialog, "Plugin on session")).toBeVisible();
  return dialog;
}

// One folder whose remembered choice is off: picking rows, then a New launch after a Resume visit
// with the switch untouched (it stays off), then one with the switch turned on.
test("on the Resume tab a pick shows what the past session ran with, and the New tab's switch is the folder's choice or what the user set, whatever Resume showed (REQ-10, REQ-13, REQ-15, E3, E4)", async ({
  page,
  daemon,
}) => {
  await page.goto(daemon.dashboardUrl);
  const folder = await seedResumeFolder(page, daemon, false);
  const closeDialog = async (dialog: Awaited<ReturnType<typeof openLaunchDialog>>) => {
    await page.keyboard.press("Escape");
    await expect(dialog).toBeHidden();
  };
  try {
    await test.step("picking a past session that ran in Muster sets the switch to what it ran with and shows the kept hint, for a known on and a known off (REQ-13, REQ-15, E4)", async () => {
      const dialog = await openResume(page, folder);
      await expect(pluginSwitch(dialog)).toHaveCount(1);

      // The list lands on its newest entry, the one that ran with the plugin, as the default pick
      // (a default the Resume tab already had); the folder's last choice is off.
      await expect(pluginSwitch(dialog)).toBeChecked();
      await expect(keptHint(dialog)).toBeVisible();
      await expect(folderHint(dialog)).toBeHidden();

      await pastSessionRow(dialog, "Plugin off session").click();
      await expect(pluginSwitch(dialog)).not.toBeChecked();
      await expect(keptHint(dialog)).toBeVisible();
      await expect(folderHint(dialog)).toBeHidden();

      await pastSessionRow(dialog, "Plugin on session").click();
      await expect(pluginSwitch(dialog)).toBeChecked();
      await expect(keptHint(dialog)).toBeVisible();
      await expect(folderHint(dialog)).toBeHidden();
      await closeDialog(dialog);
    });

    await test.step("a Resume visit leaves the New tab's switch alone: with the folder's choice off and the Resume default pick on, New then Resume then New launches with plugin false and neither flag (REQ-10, REQ-13, E3, E4)", async () => {
      const dialog = await openLaunchDialog(page);
      await recentButton(dialog, basename(folder.dir.path)).click();
      await expect(currentCrumb(dialog)).toHaveText(basename(folder.dir.path));
      await expect(newTab(dialog)).toHaveAttribute("aria-selected", "true");
      await expect(pluginSwitch(dialog)).not.toBeChecked();
      await expect(newHint(dialog)).toBeVisible();

      // The Resume tab's default pick ran with the plugin: Resume shows it on, with the kept hint.
      await resumeTab(dialog).click();
      await expect(pastSessionRow(dialog, "Plugin on session")).toBeVisible();
      await expect(pluginSwitch(dialog)).toBeChecked();
      await expect(keptHint(dialog)).toBeVisible();

      // Back on New the user never touched the switch: it is the folder's choice, off.
      await newTab(dialog).click();
      await expect(newTab(dialog)).toHaveAttribute("aria-selected", "true");
      await expect(pluginSwitch(dialog)).toHaveCount(1);
      await expect(pluginSwitch(dialog)).not.toBeChecked();
      await expect(newHint(dialog)).toBeVisible();

      await dialog.getByLabel("Title").fill("plugin-new-after-resume");
      const request = page.waitForRequest(isSessionsPost);
      await launchPrimaryButton(dialog).click();
      await expect(dialog).toBeHidden();

      const body = (await request).postDataJSON() as Record<string, unknown>;
      expect(body.resumeSessionId, "a New launch, not a resume").toBeUndefined();
      expect(body.plugin).toBe(false);
      const launched = await startCommandOfTitle(page, daemon, "plugin-new-after-resume");
      expectNoPluginFlags(launched.cmd, "the session launched from New after a Resume visit");
      expect((await wireSession(page, daemon, launched.id)).plugin).toBe(false);
    });

    await test.step("a switch turned on on the New tab survives a Resume visit and a pick of a past session that ran without the plugin, and is what New launches with (REQ-10, REQ-13, E3, E4)", async () => {
      const dialog = await openLaunchDialog(page);
      await recentButton(dialog, basename(folder.dir.path)).click();
      await expect(currentCrumb(dialog)).toHaveText(basename(folder.dir.path));
      await expect(pluginSwitch(dialog)).not.toBeChecked();
      await pluginSwitch(dialog).click();
      await expect(pluginSwitch(dialog)).toBeChecked();

      await resumeTab(dialog).click();
      await expect(pastSessionRow(dialog, "Plugin off session")).toBeVisible();
      await pastSessionRow(dialog, "Plugin off session").click();
      await expect(pluginSwitch(dialog)).not.toBeChecked();
      await expect(keptHint(dialog)).toBeVisible();

      await newTab(dialog).click();
      await expect(newTab(dialog)).toHaveAttribute("aria-selected", "true");
      await expect(pluginSwitch(dialog)).toBeChecked();
      await expect(newHint(dialog)).toBeVisible();

      await dialog.getByLabel("Title").fill("plugin-new-kept-on");
      const request = page.waitForRequest(isSessionsPost);
      await launchPrimaryButton(dialog).click();
      await expect(dialog).toBeHidden();

      const body = (await request).postDataJSON() as Record<string, unknown>;
      expect(body.resumeSessionId, "a New launch, not a resume").toBeUndefined();
      expect(body.plugin).toBe(true);
      const launched = await startCommandOfTitle(page, daemon, "plugin-new-kept-on");
      expectBothPluginFlags(
        daemon,
        launched.cmd,
        "the session launched from New after a Resume visit",
      );
      expect((await wireSession(page, daemon, launched.id)).plugin).toBe(true);
    });
  } finally {
    await folder.dir.cleanup();
  }
});

test("a setting kept from a past session can be changed before Resume, and the changed value is sent, spawned and recorded for the folder (REQ-7, REQ-8, REQ-11, E4, D8)", async ({
  page,
  daemon,
}) => {
  await page.goto(daemon.dashboardUrl);
  const folder = await seedResumeFolder(page, daemon, false);
  try {
    const dialog = await openResume(page, folder);
    await pastSessionRow(dialog, "Plugin off session").click();
    await expect(pluginSwitch(dialog)).not.toBeChecked();
    await expect(keptHint(dialog)).toBeVisible();

    await pluginSwitch(dialog).click();
    await expect(pluginSwitch(dialog)).toBeChecked();

    const request = page.waitForRequest(isSessionsPost);
    await launchPrimaryButton(dialog).click();
    await expect(dialog).toBeHidden();

    const body = (await request).postDataJSON() as Record<string, unknown>;
    expect(body.resumeSessionId).toBe("claude-plugin-off");
    expect(body.plugin).toBe(true);

    const created = (await getState(page, daemon)).sessions.filter(
      (s) =>
        s.directory === folder.dir.path &&
        s.id !== folder.sessionOn &&
        s.id !== folder.sessionOff &&
        s.title === "Plugin off session",
    );
    expect(created, "exactly one session created by the resume").toHaveLength(1);
    const [session] = created;
    if (!session) throw new Error("unreachable: toHaveLength(1) just passed");
    const cmd = await startCommand(daemon, session.tmuxTarget);
    expect(cmd).toContain("--resume claude-plugin-off");
    expectBothPluginFlags(daemon, cmd, "the resumed session");
    expect((await wireSession(page, daemon, session.id)).plugin).toBe(true);
    expect(await repoLastPlugin(page, daemon, folder.dir.path)).toBe(true);
  } finally {
    await folder.dir.cleanup();
  }
});

test("a past session resumed from the list more than once takes the most recent row's plugin value (REQ-15, edge case 2)", async ({
  page,
  daemon,
}) => {
  await page.goto(daemon.dashboardUrl);
  const folder = await seedResumeFolder(page, daemon, false);
  try {
    // The first row bound to claude-plugin-off ran without the plugin; resume it from the list
    // with the plugin on, bind the new row, and end it again.
    await waitForNextClockSecond();
    const res = await page.request.post(`${daemon.baseURL}/api/sessions`, {
      data: { directory: folder.dir.path, resumeSessionId: "claude-plugin-off", plugin: true },
    });
    expect(res.status()).toBe(201);
    const resumed = (await res.json()) as PluginSession;
    expect(resumed.plugin).toBe(true);
    await bindClaudeId(page, daemon, resumed, "claude-plugin-off");
    await endAndWait(page, daemon, resumed.id);

    const dialog = await openResume(page, folder);
    await pastSessionRow(dialog, "Plugin off session").click();
    await expect(pluginSwitch(dialog)).toBeChecked();
    await expect(keptHint(dialog)).toBeVisible();
  } finally {
    await folder.dir.cleanup();
  }
});

// --- one height across the tabs (#130) ---

// One folder whose remembered choice is on: picking rows, then the dialog's height across tabs
// and a filter, with thirty more transcripts written into it.
test("a pick of a session that never ran in Muster shows the folder's choice, and a long or filtered list leaves the dialog's height unchanged (INV-4, REQ-14, REQ-16, REQ-17, E5, E8)", async ({
  page,
  daemon,
}) => {
  await page.goto(daemon.dashboardUrl);
  const folder = await seedResumeFolder(page, daemon, true);
  try {
    await test.step("picking a past session that never ran in Muster takes the folder's last choice and shows the folder hint (REQ-14, E5)", async () => {
      const dialog = await openResume(page, folder);

      await pastSessionRow(dialog, "Plugin off session").click();
      await expect(pluginSwitch(dialog)).not.toBeChecked();
      await expect(keptHint(dialog)).toBeVisible();

      await pastSessionRow(dialog, "Never in Muster").click();
      await expect(pluginSwitch(dialog)).toBeChecked();
      await expect(folderHint(dialog)).toBeVisible();
      await expect(keptHint(dialog)).toBeHidden();
      await page.keyboard.press("Escape");
      await expect(dialog).toBeHidden();
    });

    await test.step("with a past-sessions list longer than fits, switching New and Resume and filtering to no rows leave the launch dialog's height unchanged, and a pick the filter hides drops back to the folder hint (INV-4, REQ-16, REQ-17, E8)", async () => {
      for (let i = 0; i < 30; i += 1) {
        await daemon.writeTranscript(folder.dir.path, `claude-plugin-filler-${i}`, {
          title: `Filler session ${String(i).padStart(2, "0")}`,
          lastPrompt: `filler prompt ${i}`,
          mtime: new Date(Date.UTC(2025, 11, 1, 0, i)),
        });
      }

      const dialog = await openLaunchDialog(page);
      await recentButton(dialog, basename(folder.dir.path)).click();
      await expect(currentCrumb(dialog)).toHaveText(basename(folder.dir.path));
      const heightOnNew = await dialogHeight(dialog);
      const sameHeight = async (label: string) =>
        await expect
          .poll(() => dialogHeight(dialog), {
            message: `${label}: the dialog keeps its New height`,
          })
          .toBe(heightOnNew);

      await resumeTab(dialog).click();
      await expect(pastList(dialog).getByRole("button")).toHaveCount(33);
      await sameHeight("Resume with a long list");
      expect(
        await pastList(dialog).evaluate((el) => el.scrollHeight > el.clientHeight),
        "the list is longer than its box and scrolls inside itself",
      ).toBe(true);

      await pastSessionRow(dialog, "Plugin on session").click();
      await expect(keptHint(dialog)).toBeVisible();

      await pastFilterInput(dialog).fill("zzz-matches-nothing");
      await expect(pastList(dialog)).toHaveText("No sessions match");
      await sameHeight("Resume filtered to no rows");
      await expect(folderHint(dialog)).toBeVisible();
      await expect(keptHint(dialog)).toBeHidden();

      await pastFilterInput(dialog).fill("");
      await expect(pastList(dialog).getByRole("button")).toHaveCount(33);
      await sameHeight("Resume with the filter cleared");

      await newTab(dialog).click();
      await expect(pluginSwitch(dialog)).toHaveCount(1);
      await sameHeight("back on New");
      await resumeTab(dialog).click();
      await expect(pastList(dialog).getByRole("button")).toHaveCount(33);
      await sameHeight("Resume again");
    });
  } finally {
    await folder.dir.cleanup();
  }
});
