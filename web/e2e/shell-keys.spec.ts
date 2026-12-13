import { expect, settleFor, test } from "./helpers/fixtures";
import { launchSession, scratchDirectory } from "./helpers/session";
import { mainheadSurfaceButton, shellSurfaceRegion, shellTmuxTarget } from "./helpers/shell";
import { OPTION_LEFT_RAW, tmuxCapturePane, WsByteRecorder } from "./helpers/shellinput";
import { terminalRegion } from "./helpers/terminal";
import { awaitTerminalReady, focusHost } from "./helpers/terminals";

// Fixture plan: `daemon` per
// test — auto-focus needs the sole session, mirroring plain-shell.spec.ts's own header.
//
// One journey on one session: the Claude-surface raw-byte claims first (before any shell
// exists, then after returning from one), then each shell-surface key chord as a step.
// Every step drives a REAL interactive $SHELL inside a real tmux pane; only the Claude side
// runs the harness's `-claude-bin` stub — no real `claude` process anywhere in this file.
// The word/line-jump assertions read the pane back through `tmux capture-pane`, the named
// oracle for them, rather than the rendered DOM: a wrong insertion point still renders as
// *some* text, and only the pane's actual line-editor state can distinguish "landed at the
// word boundary" from "landed at the end of the line". Each chord step abandons its line
// with Ctrl+C so the next starts on a fresh prompt; every step's expected string is unique,
// so a line left on screen by an earlier step can never satisfy a later one.

const chords: { title: string; keys: string[]; typed: string; expected: string }[] = [
  {
    title:
      "Option+Left twice, then a typed character, lands at the previous word boundary in a shell surface, verified against tmux capture-pane (E1, REQ-5)",
    keys: ["Alt+ArrowLeft", "Alt+ArrowLeft"],
    typed: "X",
    expected: "Xfoo bar",
  },
  {
    // zsh's ZLE `forward-word` (the widget `ESC f` invokes) lands at the START of the
    // NEXT word, skipping the separating space — unlike bash/GNU readline's
    // end-of-current-word landing. Measured directly against this fixture's own spawned
    // pane: cursor after "foo " + "Q" typed there reads back as "foo Qbar", never "fooQ bar".
    title:
      "Option+Right, after Option+Left twice, lands a typed character at the next word boundary in a shell surface (REQ-5)",
    keys: ["Alt+ArrowLeft", "Alt+ArrowLeft", "Alt+ArrowRight"],
    typed: "Q",
    expected: "foo Qbar",
  },
  {
    title:
      "Cmd+Left, then a typed character, lands at the start of the line in a shell surface (E2, REQ-6)",
    keys: ["Meta+ArrowLeft"],
    typed: "Y",
    expected: "Yfoo bar",
  },
  {
    title:
      "Cmd+Right, after Cmd+Left, lands a typed character at the end of the line in a shell surface (REQ-6)",
    keys: ["Meta+ArrowLeft", "Meta+ArrowRight"],
    typed: "Z",
    expected: "foo barZ",
  },
];

test("Option/Cmd arrow chords reach a Claude surface as xterm's raw bytes and move the cursor by word and line in a shell surface (E1, E2, E3, REQ-5, REQ-6, INV-1)", async ({
  page,
  daemon,
}) => {
  const { path: dir, cleanup } = await scratchDirectory();
  try {
    // Constructed before launchSession, since the Claude surface's socket opens as soon
    // as the session's tile/mainhead mounts (Playwright's `websocket` event only fires
    // for connections made after the listener is registered).
    const recorder = new WsByteRecorder(page, "/ws/terminal/");
    await page.goto(daemon.dashboardUrl);
    const session = await launchSession(page, daemon, { directory: dir, title: "shell-keys" });
    const claudeRegion = terminalRegion(page, "shell-keys");
    const shellRegion = shellSurfaceRegion(page, "shell-keys");
    await expect(claudeRegion).toContainText("MUSTER-STUB-READY", { timeout: 15_000 });

    await test.step("Option+Left and Cmd+Left over a Claude surface are sent as xterm's own raw, untranslated bytes — both before any shell exists and after switching back from a shell on the same session (E3, INV-1)", async () => {
      // Source state 1: no shell has ever existed for this session.
      await claudeRegion.click();
      await page.keyboard.press("Alt+ArrowLeft");
      await expect
        .poll(() => recorder.sent.at(-1)?.equals(OPTION_LEFT_RAW) ?? false, {
          message: "waiting for the raw Option+Left CSI sequence on the Claude socket",
        })
        .toBe(true);

      // Cmd+Left over Claude sends nothing at all today (spike S7) — a stays-unchanged
      // check over a bounded window, hence settleFor rather than a web-first expect.
      const beforeMeta = recorder.sent.length;
      await page.keyboard.press("Meta+ArrowLeft");
      await settleFor(page, 500);
      expect(recorder.sent.length).toBe(beforeMeta);

      // Source state 2: a shell has since been opened (and is still running) on the SAME
      // session, then the user switches back to Claude.
      await mainheadSurfaceButton(page, "shell").click();
      await expect(shellRegion).toBeVisible({ timeout: 15_000 });
      await mainheadSurfaceButton(page, "claude").click();
      await expect(claudeRegion).toBeVisible({ timeout: 15_000 });

      await claudeRegion.click();
      await page.keyboard.press("Alt+ArrowLeft");
      await expect
        .poll(() => recorder.sent.at(-1)?.equals(OPTION_LEFT_RAW) ?? false, {
          message: "waiting for the raw Option+Left CSI sequence after returning from the shell",
        })
        .toBe(true);
    });

    await mainheadSurfaceButton(page, "shell").click();
    // Keys typed before the shell has attached and drawn its prompt are lost to the line
    // editor's start-up, so wait for the prompt before the first chord.
    await awaitTerminalReady(
      focusHost(page),
      daemon,
      { sessionId: session.id, n: 1, name: "shell 1" },
      shellRegion,
    );
    const target = shellTmuxTarget(session.id);
    for (const chord of chords) {
      await test.step(chord.title, async () => {
        await shellRegion.click();
        await page.keyboard.type("foo bar");
        for (const key of chord.keys) await page.keyboard.press(key);
        await page.keyboard.type(chord.typed);
        await expect
          .poll(async () => (await tmuxCapturePane(daemon, target)).includes(chord.expected), {
            message: `waiting for the insertion to land as '${chord.expected}'`,
          })
          .toBe(true);
        await page.keyboard.press("Control+C");
      });
    }
  } finally {
    await cleanup();
  }
});
