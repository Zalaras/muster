import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { focusSession } from "./helpers/effort";
import { expect, test } from "./helpers/fixtures";
import {
  expectPressedSegment,
  globalPane,
  terminalSegment,
  tmuxGlobalShellTarget,
  tmuxWaitAttached,
  typeCommand,
} from "./helpers/global-terminal";
import { noteGlyph, noteOnWire, notePanel, putNoteViaApi } from "./helpers/notes";
import { rawStop, rawUserPromptSubmit } from "./helpers/payloads";
import {
  bindClaudeId,
  expectBothPluginFlags,
  expectNoPluginFlags,
  MUSTERD_BIN,
  musterd,
  musterdAt,
  startCommand,
  wireSession,
} from "./helpers/plugin-launch";
import { getState, launchSession, scratchDirectory } from "./helpers/session";

// The command-line half of plan muster-plugin-harness: the `musterd` client run as a child
// process against a scratch daemon (E6, E7) and the gaps the plugin's evals found in it.
//
// Fixture plan: the per-test `daemon` fixture — each test creates sessions whose notes, titles
// and ids it then reads back, and the client's data dir is the one daemon-global thing it
// resolves. One test takes `startDaemon` because its spawn options (a scratch HOME) are
// computed inside the test.
//
// The client runs with a HOME of its own so a client that ignored `MUSTER_DATA_DIR` would fall
// through to an empty default data dir (exit 3), never to the developer's real daemon, and with
// every `MUSTER_*` variable of the test runner removed (helpers/plugin-launch.ts `musterd`).
//
// What `musterd help`, `musterd version` and the argument parser do on their own is Go's
// (D17-D21): no daemon is needed to falsify them.

const SESSION_ENV_ERROR =
  /"this" needs a Muster session.*not running inside one \(MUSTER_SESSION is not set\)/;

function listRows(stdout: string): string[][] {
  return stdout
    .split("\n")
    .filter((line) => line.trim() !== "")
    .map((line) => line.split("\t"));
}

test("musterd session list with MUSTER_DATA_DIR set to the daemon's data dir lists that daemon's sessions (E6, REQ-21, D13)", async ({
  page,
  daemon,
}) => {
  const dirs = await Promise.all([scratchDirectory(), scratchDirectory()]);
  try {
    await page.goto(daemon.dashboardUrl);
    const a = await launchSession(page, daemon, { directory: dirs[0].path, title: "cli-e6-a" });
    const b = await launchSession(page, daemon, { directory: dirs[1].path, title: "cli-e6-b" });

    const result = await musterd(["session", "list"], {
      dataDirEnv: daemon.dataDir,
      home: join(daemon.dataDir, "client-home"),
    });
    expect(result.code, result.stderr).toBe(0);
    const rows = listRows(result.stdout);
    const rowA = rows.find((r) => r[0] === String(a.id));
    const rowB = rows.find((r) => r[0] === String(b.id));
    expect(rowA, `session ${a.id} is listed`).toBeDefined();
    expect(rowB, `session ${b.id} is listed`).toBeDefined();
    expect(rowA?.[2]).toBe("cli-e6-a");
    expect(rowB?.[2]).toBe("cli-e6-b");
    expect(rows).toHaveLength((await getState(page, daemon)).sessions.length);
  } finally {
    await Promise.all(dirs.map((d) => d.cleanup()));
  }
});

test("a MUSTER_DATA_DIR with no tokens.json exits 3 naming that directory, -data-dir overrides the variable, and with neither set the client reaches the default directory only (REQ-21, edge case 4, D13)", async ({
  page,
  daemon,
}) => {
  const dir = await scratchDirectory();
  try {
    await page.goto(daemon.dashboardUrl);
    const session = await launchSession(page, daemon, { directory: dir.path, title: "cli-d13" });
    const home = join(daemon.dataDir, "client-home");
    const empty = join(daemon.dataDir, "no-daemon-here");
    await mkdir(empty, { recursive: true });

    const unreachable = await musterd(["session", "list"], { dataDirEnv: empty, home });
    expect(unreachable.code).toBe(3);
    expect(unreachable.stderr).toContain(empty);

    const overridden = await musterd(["session", "list", "-data-dir", daemon.dataDir], {
      dataDirEnv: empty,
      home,
    });
    expect(overridden.code, overridden.stderr).toBe(0);
    expect(listRows(overridden.stdout).map((r) => r[0])).toContain(String(session.id));

    // Neither set: the client's default data dir, which under this HOME holds no daemon.
    const alone = await scratchDirectory();
    try {
      const neither = await musterd(["session", "list"], { home: alone.path });
      expect(neither.code).toBe(3);
      expect(neither.stderr).toContain(alone.path);
      expect(neither.stderr).not.toContain(daemon.dataDir);
    } finally {
      await alone.cleanup();
    }
  } finally {
    await dir.cleanup();
  }
});

test("musterd typed into the global terminal reaches the daemon that started it through the pane's MUSTER_DATA_DIR (REQ-20, REQ-21, E6)", async ({
  page,
  startDaemon,
}) => {
  const home = await scratchDirectory();
  const dir = await scratchDirectory();
  try {
    // An empty startup file keeps zsh from opening its first-run menu in the scratch HOME.
    await writeFile(join(home.path, ".zshrc"), "", "utf-8");
    const daemon = await startDaemon({ env: { HOME: home.path } });
    await page.goto(daemon.dashboardUrl);
    await launchSession(page, daemon, { directory: dir.path, title: "cli-pane-reach" });

    await terminalSegment(page).click();
    await expectPressedSegment(page, "Terminal");
    const target = await tmuxGlobalShellTarget(daemon);
    await tmuxWaitAttached(daemon, target);

    await typeCommand(page, `"${MUSTERD_BIN}" session list`);
    await expect(globalPane(page)).toContainText("cli-pane-reach");
  } finally {
    await home.cleanup();
    await dir.cleanup();
  }
});

test("session note -append adds the text after the existing note separated by a blank line, shown in the open note panel, sets it when there is no note, and leaves another session's note alone (E7, REQ-30, D22)", async ({
  page,
  daemon,
}) => {
  const dirs = await Promise.all([scratchDirectory(), scratchDirectory(), scratchDirectory()]);
  try {
    await page.goto(daemon.dashboardUrl);
    const noted = await launchSession(page, daemon, {
      directory: dirs[0].path,
      title: "cli-e7-noted",
    });
    const empty = await launchSession(page, daemon, {
      directory: dirs[1].path,
      title: "cli-e7-empty",
    });
    const other = await launchSession(page, daemon, {
      directory: dirs[2].path,
      title: "cli-e7-other",
    });
    await putNoteViaApi(page, daemon.baseURL, noted.id, "E7 existing note");
    await putNoteViaApi(page, daemon.baseURL, other.id, "E7 note of the other session");

    await focusSession(page, "cli-e7-noted");
    await noteGlyph(page).click();
    await expect(notePanel(page)).toContainText("E7 existing note");

    const appended = await musterdAt(daemon, [
      "session",
      "note",
      String(noted.id),
      "-append",
      "E7 appended line",
    ]);
    expect(appended.code, appended.stderr).toBe(0);
    await expect
      .poll(() => noteOnWire(page, daemon, noted.id))
      .toBe("E7 existing note\n\nE7 appended line");
    await expect(notePanel(page)).toContainText(/E7 existing note\s+E7 appended line/);
    // Markdown renders the blank line as a paragraph break: each append is its own paragraph.
    await expect(notePanel(page).locator("p", { hasText: "E7 existing note" })).toHaveText(
      "E7 existing note",
    );
    await expect(notePanel(page).locator("p", { hasText: "E7 appended line" })).toHaveText(
      "E7 appended line",
    );

    const onEmpty = await musterdAt(daemon, [
      "session",
      "note",
      String(empty.id),
      "-append",
      "E7 only text",
    ]);
    expect(onEmpty.code, onEmpty.stderr).toBe(0);
    await expect.poll(() => noteOnWire(page, daemon, empty.id)).toBe("E7 only text");

    expect(await noteOnWire(page, daemon, other.id)).toBe("E7 note of the other session");
  } finally {
    await Promise.all(dirs.map((d) => d.cleanup()));
  }
});

test("this names the session the command runs in, leaving the other session alone, and outside a Muster session it exits 2 naming the cause (REQ-25, REQ-26, D17, D18, edge case 6)", async ({
  page,
  daemon,
}) => {
  const dirs = await Promise.all([scratchDirectory(), scratchDirectory()]);
  try {
    await page.goto(daemon.dashboardUrl);
    const first = await launchSession(page, daemon, {
      directory: dirs[0].path,
      title: "cli-this-first",
    });
    const second = await launchSession(page, daemon, {
      directory: dirs[1].path,
      title: "cli-this-second",
    });
    const home = join(daemon.dataDir, "client-home");
    const at = (args: string[], sessionEnv: string | undefined) =>
      musterd([...args, "-data-dir", daemon.dataDir], { sessionEnv, home });

    const printed = await at(["session", "title", "this"], String(second.id));
    expect(printed.code, printed.stderr).toBe(0);
    expect(printed.stdout.trim()).toBe("cli-this-second");

    const set = await at(["session", "note", "this", "written through this"], String(second.id));
    expect(set.code, set.stderr).toBe(0);
    await expect.poll(() => noteOnWire(page, daemon, second.id)).toBe("written through this");
    expect(await noteOnWire(page, daemon, first.id)).toBeNull();

    for (const sessionEnv of [undefined, ""]) {
      const outside = await at(["session", "title", "this"], sessionEnv);
      expect(outside.code, `MUSTER_SESSION ${sessionEnv === undefined ? "unset" : "empty"}`).toBe(
        2,
      );
      expect(outside.stderr).toMatch(SESSION_ENV_ERROR);
    }
    expect(await noteOnWire(page, daemon, first.id)).toBeNull();
  } finally {
    await Promise.all(dirs.map((d) => d.cleanup()));
  }
});

test("session unread on a session that is not idle exits 1 with the daemon's message, off exits 0, and an idle session accepts on (REQ-23, REQ-24, D15, D16, edge case 8)", async ({
  page,
  daemon,
}) => {
  const dir = await scratchDirectory();
  try {
    await page.goto(daemon.dashboardUrl);
    const session = await launchSession(page, daemon, { directory: dir.path, title: "cli-unread" });
    const claudeId = "claude-cli-unread";
    await bindClaudeId(page, daemon, session, claudeId);
    const working = await page.request.post(daemon.ingestURL("hook"), {
      data: rawUserPromptSubmit(claudeId, { promptId: "u1" }),
    });
    expect(working.status()).toBe(200);
    await expect
      .poll(async () => (await wireSession(page, daemon, session.id)).state)
      .toBe("working");

    const refused = await musterdAt(daemon, ["session", "unread", String(session.id), "on"]);
    expect(refused.code).toBe(1);
    expect(`${refused.stdout}${refused.stderr}`).toContain(
      "only an idle session can be marked unread",
    );
    expect((await wireSession(page, daemon, session.id)).unread).toBe(false);

    const cleared = await musterdAt(daemon, ["session", "unread", String(session.id), "off"]);
    expect(cleared.code, cleared.stderr).toBe(0);

    const stopped = await page.request.post(daemon.ingestURL("hook"), {
      data: rawStop(claudeId, { promptId: "u1", backgroundTasks: [] }),
    });
    expect(stopped.status()).toBe(200);
    await expect.poll(async () => (await wireSession(page, daemon, session.id)).state).toBe("idle");
    const accepted = await musterdAt(daemon, ["session", "unread", String(session.id), "on"]);
    expect(accepted.code, accepted.stderr).toBe(0);
  } finally {
    await dir.cleanup();
  }
});

test("session launch -plugin starts claude with both plugin flags in the new and the -resume forms and without it with neither (REQ-31, REQ-2, D23)", async ({
  page,
  daemon,
}) => {
  const dirs = await Promise.all([scratchDirectory(), scratchDirectory(), scratchDirectory()]);
  try {
    await page.goto(daemon.dashboardUrl);
    await daemon.writeTranscript(dirs[2].path, "claude-cli-plugin-resume", {
      title: "Resumed from the CLI",
      lastPrompt: "resume me with the plugin",
      model: "claude-opus-4-1-20250805",
      permissionMode: "plan",
    });

    const launch = async (args: string[]) => {
      const result = await musterdAt(daemon, ["session", "launch", ...args]);
      expect(result.code, result.stderr).toBe(0);
      const id = Number(result.stdout.trim());
      expect(Number.isInteger(id), `a bare new id, got ${JSON.stringify(result.stdout)}`).toBe(
        true,
      );
      const row = await wireSession(page, daemon, id);
      return { row, cmd: await startCommand(daemon, row.tmuxTarget) };
    };

    const withPlugin = await launch([
      dirs[0].path,
      "-model",
      "haiku",
      "-mode",
      "default",
      "-title",
      "cli-plugin-new",
      "-plugin",
    ]);
    expectBothPluginFlags(daemon, withPlugin.cmd, "session launch -plugin");
    expect(withPlugin.row.plugin).toBe(true);

    const without = await launch([
      dirs[1].path,
      "-model",
      "haiku",
      "-mode",
      "default",
      "-title",
      "cli-plugin-none",
    ]);
    expectNoPluginFlags(without.cmd, "session launch without -plugin");
    expect(without.row.plugin).toBe(false);

    const resumed = await launch([dirs[2].path, "-resume", "claude-cli-plugin-resume", "-plugin"]);
    expect(resumed.cmd).toContain("--resume claude-cli-plugin-resume");
    expectBothPluginFlags(daemon, resumed.cmd, "session launch -resume -plugin");
    expect(resumed.row.plugin).toBe(true);
  } finally {
    await Promise.all(dirs.map((d) => d.cleanup()));
  }
});
