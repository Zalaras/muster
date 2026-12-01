import { expect, type Page, type ScratchDaemon, settleFor, test } from "./helpers/fixtures";
import {
  activeElementInsideGlobalPane,
  disconnectedOverlay,
  endedOverlay,
  expectPressedSegment,
  focusSegment,
  globalPane,
  globalTerminalRegion,
  globalTerminalSection,
  HOME,
  paneNotice,
  PrefsPutRecorder,
  persistedView,
  restartImpact,
  supersededOverlay,
  terminalSegment,
  tilesSegment,
  tmuxGlobalShellSessions,
  tmuxGlobalShellTarget,
  tmuxKillSession,
  tmuxPanePid,
  tmuxWaitAttached,
  typeCommand,
} from "./helpers/global-terminal";
import {
  launchSession,
  mainheadHeading,
  mainheadRenameButton,
  mainheadRenameField,
  scratchDirectory,
} from "./helpers/session";
import {
  createShellViaApi,
  shellSurfaceRegion,
  shellTmuxTarget,
  mainheadSurfaceButton,
} from "./helpers/shell";
import { terminalOverlay, terminalRegion } from "./helpers/terminal";

// Fixture plan: `daemon` per test. The global shell is daemon-global, several tests assert
// the persisted prefs, and others restart or kill the daemon.
//
// Claude Code is faked throughout: a session here is a real launch of the harness stub, and
// the global shell is a real `$SHELL` in tmux on the scratch daemon's private socket. Every
// journey waits for the pane's bridge to attach (a tmux-side oracle) before typing, because
// keys typed before the socket opens are dropped.

/** Opens the Terminal view and returns the global shell's tmux session once attached. */
async function openTerminal(page: Page, daemon: ScratchDaemon): Promise<string> {
  await page.goto(daemon.dashboardUrl);
  await terminalSegment(page).click();
  await expectPressedSegment(page, "Terminal");
  const target = await tmuxGlobalShellTarget(daemon);
  await tmuxWaitAttached(daemon, target);
  return target;
}

/** Sets the persisted view from the UI and waits for the daemon to hold it. */
async function persistView(page: Page, daemon: ScratchDaemon, view: "focus" | "tiles") {
  if (view === "tiles") await tilesSegment(page).click();
  else await focusSegment(page).click();
  await expectPressedSegment(page, view === "tiles" ? "Tiles" : "Focus");
  await expect.poll(() => persistedView(page, daemon)).toBe(view);
}

// ── the view and its shell ───────────────────────────────────────────────────────────────

test("clicking Terminal shows one live shell in the home directory with keyboard focus already in the pane (E1, REQ-1)", async ({
  page,
  daemon,
}) => {
  await page.goto(daemon.dashboardUrl);
  const ensure = page.waitForResponse(
    (res) =>
      res.request().method() === "POST" && new URL(res.url()).pathname === "/api/global-shell",
  );
  await terminalSegment(page).click();
  const reply = await ensure;
  expect(reply.status()).toBe(200);
  expect(await reply.json()).toEqual({ created: true });
  await expect(globalTerminalRegion(page)).toBeVisible();

  const target = await tmuxGlobalShellTarget(daemon);
  await tmuxWaitAttached(daemon, target);
  await expect.poll(() => activeElementInsideGlobalPane(page)).toBe(true);

  // No click first: the keystrokes land only if focus was already in the pane.
  await typeCommand(page, "echo E1-$(pwd)-end");
  await expect(globalPane(page)).toContainText(`E1-${HOME}-end`);
  expect(await daemon.tmuxDisplay(target, "#{pane_current_path}")).toBe(HOME);
});

test("pressing Enter on the focused Terminal segment puts focus in the pane, and the same node still holds it a tick later (E1, REQ-1)", async ({
  page,
  daemon,
}) => {
  await page.goto(daemon.dashboardUrl);
  await terminalSegment(page).focus();
  await page.keyboard.press("Enter");
  await expectPressedSegment(page, "Terminal");
  const target = await tmuxGlobalShellTarget(daemon);
  await tmuxWaitAttached(daemon, target);
  await expect.poll(() => activeElementInsideGlobalPane(page)).toBe(true);

  await page.evaluate(() => document.activeElement?.setAttribute("data-e2e-focus-tag", "held"));
  // A tick: longer than the one-second poll the dashboard re-renders on.
  await settleFor(page, 1_500);

  expect(await activeElementInsideGlobalPane(page)).toBe(true);
  expect(
    await page.evaluate(() => document.activeElement?.getAttribute("data-e2e-focus-tag") ?? null),
  ).toBe("held");
});

test("Terminal -> Focus -> Terminal shows the same shell with its output and its running command (E2, REQ-2)", async ({
  page,
  daemon,
}) => {
  const target = await openTerminal(page, daemon);
  const pidBefore = await tmuxPanePid(daemon, target);

  await typeCommand(page, "echo E2-keep-me");
  await expect(globalPane(page)).toContainText("E2-keep-me");
  await typeCommand(page, "sleep 300");
  await expect.poll(() => daemon.tmuxDisplay(target, "#{pane_current_command}")).toBe("sleep");

  await focusSegment(page).click();
  await expectPressedSegment(page, "Focus");
  await expect(globalTerminalSection(page)).toBeHidden();

  await terminalSegment(page).click();
  await expectPressedSegment(page, "Terminal");
  await expect(globalPane(page)).toContainText("E2-keep-me");
  await tmuxWaitAttached(daemon, target);
  expect(await tmuxGlobalShellSessions(daemon)).toEqual([target]);
  expect(await tmuxPanePid(daemon, target)).toBe(pidBefore);
  expect(await daemon.tmuxDisplay(target, "#{pane_current_command}")).toBe("sleep");

  // The command that was running is still this shell's foreground job: interrupt it and the
  // same shell takes the next line.
  await expect.poll(() => activeElementInsideGlobalPane(page)).toBe(true);
  await page.keyboard.press("Control+C");
  await typeCommand(page, "echo E2-after");
  await expect(globalPane(page)).toContainText("E2-after");
});

// ── prefs: Terminal is never persisted (INV-1) ───────────────────────────────────────────

test("choosing Terminal sends no prefs PUT, leaving to the persisted Focus sends none, and leaving to Tiles sends exactly one (E3, REQ-3, INV-1)", async ({
  page,
  daemon,
}) => {
  await page.goto(daemon.dashboardUrl);
  await expect.poll(() => persistedView(page, daemon)).toBe("focus");
  const puts = new PrefsPutRecorder(page);

  await terminalSegment(page).click();
  await expectPressedSegment(page, "Terminal");
  const target = await tmuxGlobalShellTarget(daemon);
  await tmuxWaitAttached(daemon, target);

  // Clicking the already-pressed segment changes nothing and sends nothing.
  await terminalSegment(page).click();
  await expectPressedSegment(page, "Terminal");

  await focusSegment(page).click();
  await expectPressedSegment(page, "Focus");
  await expect(globalTerminalSection(page)).toBeHidden();
  await settleFor(page, 800);
  expect(puts.bodies).toEqual([]);

  await terminalSegment(page).click();
  await expectPressedSegment(page, "Terminal");
  await tilesSegment(page).click();
  await expectPressedSegment(page, "Tiles");
  await expect.poll(() => puts.bodies).toEqual([{ view: "tiles" }]);
  await expect.poll(() => persistedView(page, daemon)).toBe("tiles");
  await settleFor(page, 800);
  expect(puts.bodies).toEqual([{ view: "tiles" }]);
});

test("from persisted Tiles, leaving Terminal to Tiles sends no prefs PUT and leaving to Focus sends exactly one (E3, REQ-3, INV-1)", async ({
  page,
  daemon,
}) => {
  await page.goto(daemon.dashboardUrl);
  await persistView(page, daemon, "tiles");
  const puts = new PrefsPutRecorder(page);

  await terminalSegment(page).click();
  await expectPressedSegment(page, "Terminal");
  const target = await tmuxGlobalShellTarget(daemon);
  await tmuxWaitAttached(daemon, target);

  await tilesSegment(page).click();
  await expectPressedSegment(page, "Tiles");
  await expect(globalTerminalSection(page)).toBeHidden();
  await settleFor(page, 800);
  expect(puts.bodies).toEqual([]);

  await terminalSegment(page).click();
  await expectPressedSegment(page, "Terminal");
  await focusSegment(page).click();
  await expectPressedSegment(page, "Focus");
  await expect.poll(() => puts.bodies).toEqual([{ view: "focus" }]);
  await expect.poll(() => persistedView(page, daemon)).toBe("focus");
});

test("a reload or a new window opens on the persisted view, never on Terminal (E3, REQ-5)", async ({
  page,
  daemon,
  browser,
}) => {
  await page.goto(daemon.dashboardUrl);
  await persistView(page, daemon, "tiles");
  await terminalSegment(page).click();
  await expectPressedSegment(page, "Terminal");
  const target = await tmuxGlobalShellTarget(daemon);
  await tmuxWaitAttached(daemon, target);

  await page.reload();
  await expectPressedSegment(page, "Tiles");
  await expect(globalTerminalSection(page)).toBeHidden();

  const contextB = await browser.newContext();
  try {
    const pageB = await contextB.newPage();
    await pageB.goto(daemon.dashboardUrl);
    await expectPressedSegment(pageB, "Tiles");
    await expect(globalTerminalSection(pageB)).toBeHidden();
    expect(await persistedView(pageB, daemon)).toBe("tiles");
  } finally {
    await contextB.close();
  }
});

// ── the toggle chord from Terminal ───────────────────────────────────────────────────────

test("⌘\\ from Terminal returns to the persisted Focus view with no prefs PUT, and toggles Focus <-> Tiles as before elsewhere (E3, REQ-4, INV-1)", async ({
  page,
  daemon,
}) => {
  const target = await openTerminal(page, daemon);
  expect(target).not.toBe("");
  const puts = new PrefsPutRecorder(page);

  await page.keyboard.press("Meta+Backslash");
  await expectPressedSegment(page, "Focus");
  await expect(globalTerminalSection(page)).toBeHidden();
  await settleFor(page, 800);
  expect(puts.bodies).toEqual([]);

  await page.keyboard.press("Meta+Backslash");
  await expectPressedSegment(page, "Tiles");
  await expect.poll(() => puts.bodies).toEqual([{ view: "tiles" }]);
});

test("⌘\\ from Terminal returns to the persisted Tiles view with no prefs PUT (E3, REQ-4, INV-1)", async ({
  page,
  daemon,
}) => {
  await page.goto(daemon.dashboardUrl);
  await persistView(page, daemon, "tiles");
  await terminalSegment(page).click();
  await expectPressedSegment(page, "Terminal");
  const target = await tmuxGlobalShellTarget(daemon);
  await tmuxWaitAttached(daemon, target);
  const puts = new PrefsPutRecorder(page);

  await page.keyboard.press("Meta+Backslash");
  await expectPressedSegment(page, "Tiles");
  await expect(globalTerminalSection(page)).toBeHidden();
  await settleFor(page, 800);
  expect(puts.bodies).toEqual([]);
});

test("a prefs echo from another window leaves Terminal shown, and ⌘\\ then returns to the new persisted view (E3, edge 5, INV-1, INV-2)", async ({
  page,
  daemon,
  browser,
}) => {
  const target = await openTerminal(page, daemon);
  expect(await persistedView(page, daemon)).toBe("focus");
  const puts = new PrefsPutRecorder(page);

  const contextB = await browser.newContext();
  try {
    const pageB = await contextB.newPage();
    await pageB.goto(daemon.dashboardUrl);
    await tilesSegment(pageB).click();
    await expect.poll(() => persistedView(pageB, daemon)).toBe("tiles");

    // The echo reached window A; Terminal stays the one shown view.
    await settleFor(page, 800);
    await expectPressedSegment(page, "Terminal");
    await expect(globalTerminalRegion(page)).toBeVisible();
    expect(await tmuxGlobalShellSessions(daemon)).toEqual([target]);

    await page.keyboard.press("Meta+Backslash");
    await expectPressedSegment(page, "Tiles");
    await expect(globalTerminalSection(page)).toBeHidden();
    expect(puts.bodies).toEqual([]);
  } finally {
    await contextB.close();
  }
});

test("switching to Terminal cancels an open rename in Focus, as any view switch does (E3, edge 7)", async ({
  page,
  daemon,
}) => {
  const { path: dir, cleanup } = await scratchDirectory();
  try {
    await page.goto(daemon.dashboardUrl);
    await launchSession(page, daemon, { directory: dir, title: "gt-rename-cancel" });
    await expect(mainheadRenameButton(page)).toHaveText("gt-rename-cancel");

    const titlePuts: string[] = [];
    page.on("request", (req) => {
      if (
        req.method() === "PUT" &&
        /\/api\/sessions\/\d+\/title$/.test(new URL(req.url()).pathname)
      ) {
        titlePuts.push(req.url());
      }
    });
    await mainheadRenameButton(page).click();
    await mainheadRenameField(page).fill("never committed");

    await terminalSegment(page).click();
    await expectPressedSegment(page, "Terminal");
    const target = await tmuxGlobalShellTarget(daemon);
    await tmuxWaitAttached(daemon, target);

    await focusSegment(page).click();
    await expectPressedSegment(page, "Focus");
    await expect(mainheadRenameField(page)).toHaveCount(0);
    await expect(mainheadHeading(page)).toContainText("gt-rename-cancel");
    expect(titlePuts).toEqual([]);
  } finally {
    await cleanup();
  }
});

// ── the shell ends, and starts again ─────────────────────────────────────────────────────

test("exit shows the ended overlay, and clicking it starts a fresh shell in the home directory (E4, REQ-7)", async ({
  page,
  daemon,
}) => {
  const target = await openTerminal(page, daemon);
  const pidBefore = await tmuxPanePid(daemon, target);

  await typeCommand(page, "exit");
  await expect(endedOverlay(page)).toBeVisible();
  await expect.poll(() => tmuxGlobalShellSessions(daemon)).toEqual([]);

  await endedOverlay(page).click();
  const fresh = await tmuxGlobalShellTarget(daemon);
  await tmuxWaitAttached(daemon, fresh);
  await expect(endedOverlay(page)).toBeHidden();
  expect(await tmuxPanePid(daemon, fresh)).not.toBe(pidBefore);

  await globalPane(page).click();
  await typeCommand(page, "echo E4-$(pwd)-end");
  await expect(globalPane(page)).toContainText(`E4-${HOME}-end`);
});

test("clicking the ended overlay leaves keyboard focus in the pane, so typing reaches the fresh shell with no pane click, and the same node holds it a tick later (E4, REQ-7)", async ({
  page,
  daemon,
}) => {
  const target = await openTerminal(page, daemon);
  const pidBefore = await tmuxPanePid(daemon, target);

  await typeCommand(page, "exit");
  await expect(endedOverlay(page)).toBeVisible();
  await expect.poll(() => tmuxGlobalShellSessions(daemon)).toEqual([]);

  await endedOverlay(page).click();
  const fresh = await tmuxGlobalShellTarget(daemon);
  await tmuxWaitAttached(daemon, fresh);
  await expect(endedOverlay(page)).toBeHidden();
  expect(await tmuxPanePid(daemon, fresh)).not.toBe(pidBefore);

  await expect.poll(() => activeElementInsideGlobalPane(page)).toBe(true);
  await page.evaluate(() => document.activeElement?.setAttribute("data-e2e-focus-tag", "held"));
  // No pane click: the keystrokes land only if the overlay click left focus in the pane.
  await typeCommand(page, "echo E4-overlay-focus-$(pwd)-end");
  await expect(globalPane(page)).toContainText(`E4-overlay-focus-${HOME}-end`);

  // A tick: longer than the one-second poll the dashboard re-renders on.
  await settleFor(page, 1_500);
  expect(await activeElementInsideGlobalPane(page)).toBe(true);
  expect(
    await page.evaluate(() => document.activeElement?.getAttribute("data-e2e-focus-tag") ?? null),
  ).toBe("held");
});

test("choosing Terminal again from another view after exit starts a fresh shell (E4, REQ-7)", async ({
  page,
  daemon,
}) => {
  const target = await openTerminal(page, daemon);
  const pidBefore = await tmuxPanePid(daemon, target);
  await typeCommand(page, "exit");
  await expect(endedOverlay(page)).toBeVisible();
  await expect.poll(() => tmuxGlobalShellSessions(daemon)).toEqual([]);

  await focusSegment(page).click();
  await expectPressedSegment(page, "Focus");
  await terminalSegment(page).click();
  await expectPressedSegment(page, "Terminal");

  const fresh = await tmuxGlobalShellTarget(daemon);
  await tmuxWaitAttached(daemon, fresh);
  await expect(endedOverlay(page)).toBeHidden();
  expect(await tmuxPanePid(daemon, fresh)).not.toBe(pidBefore);
  await expect.poll(() => activeElementInsideGlobalPane(page)).toBe(true);
  await typeCommand(page, "echo E4-again-$(pwd)-end");
  await expect(globalPane(page)).toContainText(`E4-again-${HOME}-end`);
});

test("a shell killed externally while Terminal is shown shows the ended overlay (E4, edge 2)", async ({
  page,
  daemon,
}) => {
  const target = await openTerminal(page, daemon);
  await tmuxKillSession(daemon, target);
  await expect(endedOverlay(page)).toBeVisible();
  await expect.poll(() => tmuxGlobalShellSessions(daemon)).toEqual([]);
});

test("a shell that ends while Terminal is not shown is replaced by a fresh one on re-entry, never a stale ended overlay (E4, edge 3)", async ({
  page,
  daemon,
}) => {
  const target = await openTerminal(page, daemon);
  const pidBefore = await tmuxPanePid(daemon, target);
  await focusSegment(page).click();
  await expectPressedSegment(page, "Focus");
  await tmuxKillSession(daemon, target);
  await expect.poll(() => tmuxGlobalShellSessions(daemon)).toEqual([]);

  await terminalSegment(page).click();
  await expectPressedSegment(page, "Terminal");
  const fresh = await tmuxGlobalShellTarget(daemon);
  await tmuxWaitAttached(daemon, fresh);
  await expect(endedOverlay(page)).toBeHidden();
  expect(await tmuxPanePid(daemon, fresh)).not.toBe(pidBefore);
  await expect.poll(() => activeElementInsideGlobalPane(page)).toBe(true);
  await typeCommand(page, "echo E4-reentry-$(pwd)-end");
  await expect(globalPane(page)).toContainText(`E4-reentry-${HOME}-end`);
});

// ── two windows ──────────────────────────────────────────────────────────────────────────

test("a second window opening Terminal supersedes the first, and clicking the overlay takes the shell back (E5, REQ-6)", async ({
  page,
  daemon,
  browser,
}) => {
  const target = await openTerminal(page, daemon);

  const contextB = await browser.newContext();
  try {
    const pageB = await contextB.newPage();
    await pageB.goto(daemon.dashboardUrl);
    await terminalSegment(pageB).click();
    await expectPressedSegment(pageB, "Terminal");

    await expect(supersededOverlay(page)).toBeVisible();
    await expect(supersededOverlay(pageB)).toBeHidden();
    expect(await tmuxGlobalShellSessions(daemon)).toEqual([target]);

    await supersededOverlay(page).click();
    await expect(supersededOverlay(page)).toBeHidden();
    await expect(supersededOverlay(pageB)).toBeVisible();

    await globalPane(page).click();
    await typeCommand(page, "echo E5-taken-back");
    await expect(globalPane(page)).toContainText("E5-taken-back");
  } finally {
    await contextB.close();
  }
});

test("taking the shell back from the superseded overlay after it exited in the other window ends at a fresh shell, never disconnected (E5, REQ-6, REQ-7)", async ({
  page,
  daemon,
  browser,
}) => {
  const target = await openTerminal(page, daemon);
  const pidBefore = await tmuxPanePid(daemon, target);

  const contextB = await browser.newContext();
  try {
    const pageB = await contextB.newPage();
    await pageB.goto(daemon.dashboardUrl);
    await terminalSegment(pageB).click();
    await expectPressedSegment(pageB, "Terminal");
    await expect(supersededOverlay(page)).toBeVisible();
    await tmuxWaitAttached(daemon, target);
    await expect.poll(() => activeElementInsideGlobalPane(pageB)).toBe(true);

    await typeCommand(pageB, "exit");
    await expect(endedOverlay(pageB)).toBeVisible();
    await expect.poll(() => tmuxGlobalShellSessions(daemon)).toEqual([]);
    await expect(supersededOverlay(page)).toBeVisible();

    await supersededOverlay(page).click();
    const fresh = await tmuxGlobalShellTarget(daemon);
    await tmuxWaitAttached(daemon, fresh);
    expect(await tmuxPanePid(daemon, fresh)).not.toBe(pidBefore);
    await expect(supersededOverlay(page)).toBeHidden();
    await expect(endedOverlay(page)).toBeHidden();
    await expect(disconnectedOverlay(page)).toBeHidden();

    // No pane click: focus came back with the take-back, as it does from the ended overlay.
    await expect.poll(() => activeElementInsideGlobalPane(page)).toBe(true);
    await typeCommand(page, "echo E5-after-exit-$(pwd)-end");
    await expect(globalPane(page)).toContainText(`E5-after-exit-${HOME}-end`);
    await expect(disconnectedOverlay(page)).toBeHidden();
  } finally {
    await contextB.close();
  }
});

test("two windows choosing Terminal at once get one shell, and the later attach supersedes the earlier (E5, edge 1)", async ({
  page,
  daemon,
  browser,
}) => {
  await page.goto(daemon.dashboardUrl);
  const contextB = await browser.newContext();
  try {
    const pageB = await contextB.newPage();
    await pageB.goto(daemon.dashboardUrl);

    const isEnsure = (res: { request(): { method(): string }; url(): string }) =>
      res.request().method() === "POST" && new URL(res.url()).pathname === "/api/global-shell";
    const [replyA, replyB] = [page.waitForResponse(isEnsure), pageB.waitForResponse(isEnsure)];
    await Promise.all([terminalSegment(page).click(), terminalSegment(pageB).click()]);
    const [a, b] = await Promise.all([replyA, replyB]);

    expect([a.status(), b.status()]).toEqual([200, 200]);
    const created = [
      (await a.json()) as { created: boolean },
      (await b.json()) as { created: boolean },
    ]
      .map((body) => body.created)
      .sort();
    expect(created).toEqual([false, true]);

    const target = await tmuxGlobalShellTarget(daemon);
    await tmuxWaitAttached(daemon, target);
    expect(await tmuxGlobalShellSessions(daemon)).toEqual([target]);

    // One window owns the shell, the other shows the click-to-reclaim overlay.
    await expect
      .poll(
        async () =>
          [
            await supersededOverlay(page).isVisible(),
            await supersededOverlay(pageB).isVisible(),
          ].filter(Boolean).length,
      )
      .toBe(1);
  } finally {
    await contextB.close();
  }
});

test("opening Terminal supersedes no session socket in another window, and a session's sockets supersede not the global shell (E5, INV-3)", async ({
  page,
  daemon,
  browser,
}) => {
  const { path: dir, cleanup } = await scratchDirectory();
  try {
    const target = await openTerminal(page, daemon);
    const session = await launchSession(page, daemon, { directory: dir, title: "gt-bystander" });

    const contextB = await browser.newContext();
    try {
      const pageB = await contextB.newPage();
      await pageB.goto(daemon.dashboardUrl);
      const claudeB = terminalRegion(pageB, "gt-bystander");
      await expect(claudeB).toContainText("MUSTER-STUB-READY");
      await tmuxWaitAttached(daemon, session.tmuxTarget);

      // Window B attached the session's Claude socket: the global shell in A is untouched.
      await expect(supersededOverlay(page)).toBeHidden();
      await expect.poll(() => tmuxGlobalShellSessions(daemon)).toEqual([target]);
      await globalPane(page).click();
      await typeCommand(page, "echo INV3-global-a");
      await expect(globalPane(page)).toContainText("INV3-global-a");

      // And window B's Claude socket still round-trips.
      await claudeB.click();
      await pageB.keyboard.type("inv3-claude");
      await pageB.keyboard.press("Enter");
      await expect(claudeB).toContainText("stub-echo:inv3-claude");

      // B moves to the session's shell; A leaves and re-enters Terminal, re-attaching the
      // global socket. Neither takes the other's slot.
      await mainheadSurfaceButton(pageB, "shell").click();
      const shellB = shellSurfaceRegion(pageB, "gt-bystander");
      await expect(shellB).toBeVisible();
      await tmuxWaitAttached(daemon, shellTmuxTarget(session.id));
      await focusSegment(page).click();
      await terminalSegment(page).click();
      await expectPressedSegment(page, "Terminal");
      await tmuxWaitAttached(daemon, target);

      await expect(terminalOverlay(shellB)).toBeHidden();
      await expect(supersededOverlay(page)).toBeHidden();
      await shellB.click();
      await pageB.keyboard.type("echo INV3-shell-b");
      await pageB.keyboard.press("Enter");
      await expect(shellB).toContainText("INV3-shell-b");
    } finally {
      await contextB.close();
    }
  } finally {
    await cleanup();
  }
});

// ── sessions never touch the global shell (INV-3, REQ-9) ─────────────────────────────────

for (const view of ["focus", "tiles"] as const) {
  test(`removing a session that has a running terminal, with Terminal open beside a ${view} view, leaves the global shell's output and prompt in place and the other session's terminal running (E6, INV-3, REQ-9)`, async ({
    page,
    daemon,
  }) => {
    const [dirA, dirB] = await Promise.all([scratchDirectory(), scratchDirectory()]);
    try {
      await page.goto(daemon.dashboardUrl);
      if (view === "tiles") await persistView(page, daemon, "tiles");
      const sessionA = await launchSession(page, daemon, {
        directory: dirA.path,
        title: `gt-e6-${view}-a`,
      });
      const sessionB = await launchSession(page, daemon, {
        directory: dirB.path,
        title: `gt-e6-${view}-b`,
      });
      await createShellViaApi(page, daemon.baseURL, sessionA.id);
      await createShellViaApi(page, daemon.baseURL, sessionB.id);

      await terminalSegment(page).click();
      await expectPressedSegment(page, "Terminal");
      const target = await tmuxGlobalShellTarget(daemon);
      await tmuxWaitAttached(daemon, target);
      await typeCommand(page, "echo E6-earlier-output");
      await expect(globalPane(page)).toContainText("E6-earlier-output");
      const pidBefore = await tmuxPanePid(daemon, target);

      const removed = await page.request.delete(`${daemon.baseURL}/api/sessions/${sessionA.id}`);
      expect(removed.status()).toBe(204);
      await expect.poll(() => daemon.tmuxSessions()).not.toContain(shellTmuxTarget(sessionA.id));

      // Session B's terminal and the global shell both survive A's Remove.
      expect(await daemon.tmuxSessions()).toContain(shellTmuxTarget(sessionB.id));
      expect(await tmuxGlobalShellSessions(daemon)).toEqual([target]);
      expect(await tmuxPanePid(daemon, target)).toBe(pidBefore);
      await expect(globalPane(page)).toContainText("E6-earlier-output");
      await expect(endedOverlay(page)).toBeHidden();
      await expect(supersededOverlay(page)).toBeHidden();

      // End of the other session leaves it alone too, and the prompt still takes a line.
      const ended = await page.request.post(`${daemon.baseURL}/api/sessions/${sessionB.id}/end`);
      expect(ended.status()).toBe(200);
      expect(await tmuxGlobalShellSessions(daemon)).toEqual([target]);
      await globalPane(page).click();
      await typeCommand(page, "echo E6-still-here");
      await expect(globalPane(page)).toContainText("E6-still-here");
    } finally {
      await Promise.all([dirA.cleanup(), dirB.cleanup()]);
    }
  });
}

test("the global shell exiting leaves every session alive (E6, INV-3)", async ({
  page,
  daemon,
}) => {
  const { path: dir, cleanup } = await scratchDirectory();
  try {
    await page.goto(daemon.dashboardUrl);
    const session = await launchSession(page, daemon, {
      directory: dir,
      title: "gt-exit-bystander",
    });
    await createShellViaApi(page, daemon.baseURL, session.id);

    await terminalSegment(page).click();
    await expectPressedSegment(page, "Terminal");
    const target = await tmuxGlobalShellTarget(daemon);
    await tmuxWaitAttached(daemon, target);
    await typeCommand(page, "exit");
    await expect(endedOverlay(page)).toBeVisible();
    await expect.poll(() => tmuxGlobalShellSessions(daemon)).toEqual([]);

    expect(await daemon.tmuxPaneExists(session.tmuxTarget)).toBe(true);
    expect(await daemon.tmuxSessions()).toContain(shellTmuxTarget(session.id));
    const state = (await (await page.request.get(`${daemon.baseURL}/api/state`)).json()) as {
      sessions: { id: number; alive: boolean }[];
    };
    expect(state.sessions.find((s) => s.id === session.id)?.alive).toBe(true);
  } finally {
    await cleanup();
  }
});

// ── the daemon goes away ─────────────────────────────────────────────────────────────────

test("with Terminal shown a daemon restart shows the disconnected overlay, then a fresh attached shell (E7, REQ-8, edge 4)", async ({
  page,
  daemon,
}) => {
  const target = await openTerminal(page, daemon);
  const pidBefore = await tmuxPanePid(daemon, target);
  await typeCommand(page, "echo E7-before-restart");
  await expect(globalPane(page)).toContainText("E7-before-restart");

  await daemon.kill();
  await expect(disconnectedOverlay(page)).toBeVisible();

  await daemon.restart();
  await expect(disconnectedOverlay(page)).toBeHidden();
  // Reconcile killed the old shell on start; the pane ensured and attached a new one.
  const fresh = await tmuxGlobalShellTarget(daemon);
  await tmuxWaitAttached(daemon, fresh);
  expect(await tmuxPanePid(daemon, fresh)).not.toBe(pidBefore);
  await expect(globalPane(page)).not.toContainText("E7-before-restart");

  await globalPane(page).click();
  await typeCommand(page, "echo E7-$(pwd)-end");
  await expect(globalPane(page)).toContainText(`E7-${HOME}-end`);
});

test("choosing Terminal while the daemon is down shows the disconnected overlay, and the pane attaches a shell when it is back (E7, REQ-8)", async ({
  page,
  daemon,
}) => {
  await page.goto(daemon.dashboardUrl);
  await expectPressedSegment(page, "Focus");
  await daemon.kill();
  await terminalSegment(page).click();
  await expectPressedSegment(page, "Terminal");
  await expect(disconnectedOverlay(page)).toBeVisible();

  await daemon.restart();
  await expect(disconnectedOverlay(page)).toBeHidden();
  const target = await tmuxGlobalShellTarget(daemon);
  await tmuxWaitAttached(daemon, target);
  await expect.poll(() => globalPane(page).count()).toBe(1);
  await globalPane(page).click();
  await typeCommand(page, "echo E7-down-$(pwd)-end");
  await expect(globalPane(page)).toContainText(`E7-down-${HOME}-end`);
});

// ── lifetime: kill and leave shutdowns, restart-impact ───────────────────────────────────

test.describe("kill shutdown", () => {
  test.use({ daemonOptions: { onExit: "kill" } });

  test("an -on-exit=kill shutdown with the global shell running leaves no global-shell tmux session (E13, REQ-9, INV-5)", async ({
    page,
    daemon,
  }) => {
    const target = await openTerminal(page, daemon);
    expect(await tmuxGlobalShellSessions(daemon)).toEqual([target]);

    await daemon.kill();

    expect(await tmuxGlobalShellSessions(daemon)).toEqual([]);
  });
});

test.describe("leave shutdown", () => {
  test.use({ daemonOptions: { onExit: "leave" } });

  test("an -on-exit=leave shutdown leaves the global shell running, and the next daemon's reconcile kills it (E13, REQ-9, D5)", async ({
    page,
    daemon,
  }) => {
    const target = await openTerminal(page, daemon);
    await focusSegment(page).click();
    await expectPressedSegment(page, "Focus");

    await daemon.kill();
    expect(await tmuxGlobalShellSessions(daemon)).toEqual([target]);

    await daemon.restart();
    await expect.poll(() => tmuxGlobalShellSessions(daemon)).toEqual([]);
  });
});

test("restart-impact reports globalShell true only while the global shell runs, and keeps shells to session terminals (REQ-10, INV-5)", async ({
  page,
  daemon,
}) => {
  const { path: dir, cleanup } = await scratchDirectory();
  try {
    await page.goto(daemon.dashboardUrl);
    expect(await restartImpact(page, daemon)).toEqual({ shells: [], globalShell: false });

    const session = await launchSession(page, daemon, { directory: dir, title: "gt-impact" });
    await createShellViaApi(page, daemon.baseURL, session.id);
    const withSessionShell = await restartImpact(page, daemon);
    expect(withSessionShell.globalShell).toBe(false);
    expect(withSessionShell.shells.map((s) => s.sessionId)).toEqual([session.id]);

    await terminalSegment(page).click();
    await expectPressedSegment(page, "Terminal");
    const target = await tmuxGlobalShellTarget(daemon);
    await tmuxWaitAttached(daemon, target);
    const withGlobal = await restartImpact(page, daemon);
    expect(withGlobal.globalShell).toBe(true);
    expect(withGlobal.shells.map((s) => s.sessionId)).toEqual([session.id]);

    await typeCommand(page, "exit");
    await expect(endedOverlay(page)).toBeVisible();
    await expect.poll(async () => (await restartImpact(page, daemon)).globalShell).toBe(false);
  } finally {
    await cleanup();
  }
});

// ── environment and failure ──────────────────────────────────────────────────────────────

test.describe("daemon started inside a Muster session", () => {
  test.use({ daemonOptions: { env: { MUSTER_SESSION: "999" } } });

  test("the global shell's environment holds no MUSTER_SESSION whatever the daemon inherited (INV-6, edge 23)", async ({
    page,
    daemon,
  }) => {
    await openTerminal(page, daemon);
    await typeCommand(page, "echo ms:[$(printenv MUSTER_SESSION)]");
    await expect(globalPane(page)).toContainText("ms:[]");
  });
});

test.describe("home directory missing", () => {
  test.use({ daemonOptions: { env: { HOME: "/nonexistent/muster-e2e-home" } } });

  test("a failed spawn shows the reply's message in the Terminal pane's notice (D2, edge 22)", async ({
    page,
    daemon,
  }) => {
    await page.goto(daemon.dashboardUrl);
    await terminalSegment(page).click();
    await expectPressedSegment(page, "Terminal");
    await expect(paneNotice(globalPane(page))).toContainText(/no longer exists/);
    expect(await tmuxGlobalShellSessions(daemon)).toEqual([]);
  });
});
