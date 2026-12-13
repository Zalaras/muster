import { expect, test } from "./helpers/fixtures";
import { envelopedSessionStart, rawNotification, rawUserPromptSubmit } from "./helpers/payloads";
import { cardMenuItem, openCardMenu } from "./helpers/rail-menu";
import { pinButton, railCard, railOrderIds, railSortSelect } from "./helpers/railorder";
import {
  envelopeOpts,
  getState,
  launchSession,
  scratchDirectory,
  stateBadge,
} from "./helpers/session";
import {
  activeElementInsideAnyTerminal,
  activeElementInsideTerminal,
  parseSizenote,
  TerminalSocketTracker,
  terminalOverlay,
  terminalRegion,
} from "./helpers/terminal";

// The bridge, one-live-client, resize,
// PTY env/EOF, Focus live pane and degraded states.
//
// The terminal bridge is exercised entirely through the Focus view's live pane — the one
// terminal surface that exists with a single launched session — driven against the real
// `-claude-bin` echo-loop stub (helpers/daemon.ts, upgraded for this plan) over a real
// `/ws/terminal/{id}` socket. No real `claude` is ever launched.
//
// Every test here takes the `daemon` fixture (./helpers/fixtures — a fresh scratch daemon
// per test), never a file-shared one: unlike sessions.spec.ts's shared-daemon tests (which
// only ever assert on a session scoped by its own title/card), most tests in this file
// launch a session and depend on Focus's default "auto-focus top of the §3.4 sort order"
// landing on THAT session — true only when it is the only session the daemon knows about.
// A file-shared daemon (the authoring-mode original) breaks that the moment two tests share
// one worker: later tests' newly launched session is no longer necessarily "top of sort",
// so its live terminal region never mounts and "MUSTER-STUB-READY" times out — reproduced
// directly (`--workers=1`, whole file sequential: 3/8 tests failed on exactly this
// depends-on-execution-order symptom; each test passed 5/5 in isolation). Per-test
// isolation removes the ordering dependency instead of just hiding it behind lucky worker
// scheduling. The restart test below needs it for a second reason: it kills and
// restarts its daemon, which no neighbour test could tolerate.

test("one live session in Focus: the bridge streams and echoes, tmux geometry matches the fit, a render tick and a sessionUpsert never move keyboard focus, a re-click brings it back, and a daemon restart reattaches (E1, E2, E3, E4, E8, E13, REQ-2, INV-1 source states (a), (b))", async ({
  page,
  daemon,
  request,
}) => {
  const { path: dir, cleanup } = await scratchDirectory();
  try {
    // The page clock drives main.ts's 1 s render tick, so the tick holds below are clock
    // steps; it flows in real time everywhere else.
    await page.clock.install();
    await page.goto(daemon.dashboardUrl);
    // The only session in the run — Focus auto-focuses "top of the §3.4 sort order" on
    // load, so no rail click is needed to attach it.
    const title = "bridge-e1e2";
    const session = await launchSession(page, daemon, { directory: dir, title });
    const region = terminalRegion(page, title);
    await expect(region).toBeVisible();

    await test.step("a 1s render tick never moves focus into a terminal when it starts outside one, and never steals it once inside (E8, INV-1 source state (a))", async () => {
      // On load the session is auto-focused (the live pane shows it) but keyboard focus is
      // deliberately NOT moved there — only a pointer click does that (by design).
      expect(await activeElementInsideTerminal(page, title)).toBe(false);
      // 2.5 s spans at least two of main.ts's 1 s render ticks — so the negative check
      // below proves focus STAYED outside the terminal.
      await page.clock.runFor(2_500);
      expect(await activeElementInsideTerminal(page, title)).toBe(false);

      // Now click in — the tick must neither steal focus away nor need to "re-assert" it;
      // the exact same DOM node stays focused across two more ticks (tagged so identity,
      // not just "some element under this aria-label", is what's checked).
      await railCard(page, title).click();
      expect(await activeElementInsideTerminal(page, title)).toBe(true);
      await page.evaluate(() => {
        const active = document.activeElement as (HTMLElement & { dataset: DOMStringMap }) | null;
        if (active) active.dataset.e2eFocusMarker = "terminal-focus-e8";
      });

      await page.clock.runFor(2_500);

      expect(await activeElementInsideTerminal(page, title)).toBe(true);
      const stillSameNode = await page.evaluate(
        () =>
          (document.activeElement as (HTMLElement & { dataset: DOMStringMap }) | null)?.dataset
            .e2eFocusMarker === "terminal-focus-e8",
      );
      expect(stillSameNode).toBe(true);
    });

    await test.step("focusing a launched session streams the stub's readback and echoes typed input (E1, E2)", async () => {
      // The daemon-owned PTY's `tmux attach` streams the stub's startup line verbatim.
      await expect(region).toContainText("MUSTER-STUB-READY", { timeout: 15_000 });

      // Typed bytes reach the stub process and its echoed line streams back — the full
      // round trip (client -> binary WS frame -> PTY -> tmux -> stub -> PTY -> WS -> xterm).
      await region.click();
      await page.keyboard.type("hello");
      await page.keyboard.press("Enter");
      await expect(region).toContainText("stub-echo:hello");
    });

    await test.step("the tmux oracle's window geometry matches the terminal's own fitted size (E4)", async () => {
      // The sizenote line renders "<cols>×<rows> · one live client · ...".
      const sizenote = page.getByText(/one live client/i);
      await expect(sizenote).toBeVisible();

      // Re-read the sizenote on every poll attempt rather than parsing it once: under load
      // the tick's refit and tmux's resize can land a moment apart, and re-reading both
      // sides inside the retry compares them fresh — the claim is that the two stay equal
      // once read together.
      await expect
        .poll(
          async () => {
            const { cols } = parseSizenote((await sizenote.textContent()) ?? "");
            const width = await daemon.tmuxDisplay(session.tmuxTarget, "#{window_width}");
            return width === cols;
          },
          {
            message:
              "waiting for the sizenote's fitted cols and tmux's #{window_width} to converge",
          },
        )
        .toBe(true);
      await expect
        .poll(
          async () => {
            const { rows } = parseSizenote((await sizenote.textContent()) ?? "");
            const height = await daemon.tmuxDisplay(session.tmuxTarget, "#{window_height}");
            return height === rows;
          },
          {
            message:
              "waiting for the sizenote's fitted rows and tmux's #{window_height} to converge",
          },
        )
        .toBe(true);
    });

    await test.step("re-clicking the already-focused session's card returns keyboard focus to its terminal after focus moved elsewhere (E3, REQ-2)", async () => {
      // First click puts focus in the terminal.
      await railCard(page, title).click();
      expect(await activeElementInsideTerminal(page, title)).toBe(true);

      // Move focus away deliberately ("the rail-sort select, say") before the re-click.
      await railSortSelect(page).focus();
      await expect(railSortSelect(page)).toBeFocused();
      expect(await activeElementInsideTerminal(page, title)).toBe(false);

      // "I clicked away, bring me back": the re-click's surface diff is a no-op (the
      // surface is already mounted), but `focus()` must still fire.
      await railCard(page, title).click();
      expect(await activeElementInsideTerminal(page, title)).toBe(true);
    });

    await test.step("a sessionUpsert for the focused session doesn't move keyboard focus into its terminal (INV-1 source state (b))", async () => {
      const initialBadge = await stateBadge(railCard(page, title)).textContent();

      // Focus deliberately outside any terminal beforehand (the precondition).
      await railSortSelect(page).focus();
      await expect(railSortSelect(page)).toBeFocused();

      // A turn-activity hook for the FOCUSED session's own claude id triggers a
      // sessionUpsert (state moves off its initial value) and a `render()` pass, with no
      // card click anywhere in this step.
      await request.post(daemon.ingestURL("hook"), {
        data: envelopedSessionStart("claude-inv1b-solo", await envelopeOpts(session, daemon)),
      });
      await request.post(daemon.ingestURL("hook"), {
        data: rawUserPromptSubmit("claude-inv1b-solo"),
      });

      await expect
        .poll(() => stateBadge(railCard(page, title)).textContent())
        .not.toBe(initialBadge);

      // The render pass this state change caused must not have moved focus.
      await expect(railSortSelect(page)).toBeFocused();
      expect(await activeElementInsideAnyTerminal(page)).toBe(false);
    });

    await test.step(`daemon down while a terminal is attached (E13): ${"shows the disconnected overlay while the daemon is down, and streams again after restart"}`, async () => {
      await daemon.kill();

      const banner = page.getByRole("alert");
      await expect(banner).toBeVisible({ timeout: 15_000 });
      // Assert it is the daemon-down banner specifically, not just any alert (the
      // protocol-mismatch element is also role="alert").
      await expect(banner).toContainText(/musterd unreachable/);
      await expect(terminalOverlay(region)).toHaveText(/disconnected/i, { timeout: 15_000 });

      await daemon.restart();
      await expect(banner).toBeHidden({ timeout: 15_000 });

      // On `hello` the client reattaches its current live surface; tmux itself
      // survived the daemon restart (a separate process), so the pane repaints intact.
      await expect(terminalOverlay(region)).toBeHidden({ timeout: 15_000 });
      await expect(region).toContainText("MUSTER-STUB-READY", { timeout: 15_000 });
    });
  } finally {
    await cleanup();
  }
});

test("two live sessions in Focus, A shown: card clicks, Enter, pin, Stop…, and an ended card's click and menu move keyboard focus into a terminal only on a live card's click (E1, E2, E4, E5, E7, E9, REQ-1, REQ-4–REQ-8, INV-3, plan rail-card-organise REQ-4)", async ({
  page,
  daemon,
  request,
}) => {
  const [dirA, dirB] = await Promise.all([scratchDirectory(), scratchDirectory()]);
  try {
    await page.goto(daemon.dashboardUrl);
    // A is launched first, so it is manual order's top-of-rail and the session Focus
    // auto-selects on load (main.ts's default-focus fallback in `render()`).
    await launchSession(page, daemon, { directory: dirA.path, title: "focus-e1-a" });
    const sessionB = await launchSession(page, daemon, {
      directory: dirB.path,
      title: "focus-e1-b",
    });
    await expect(terminalRegion(page, "focus-e1-a")).toBeVisible();
    const cardA = railCard(page, "focus-e1-a");
    const cardB = railCard(page, "focus-e1-b");

    await test.step("clicking a card's pin button pins the session, leaves the live pane unchanged, and never moves focus into a terminal (E4, REQ-5, INV-3)", async () => {
      const btn = pinButton(cardB);
      await expect(btn).toHaveAttribute("aria-pressed", "false");
      await btn.click();

      // Pinning B doesn't select it — the live pane stays on A — and focus never lands in
      // any terminal from a card-control click. The pin button is icon-only, so the state
      // flip is asserted by `aria-pressed` plus the accessible-name change.
      await expect(cardB.getByRole("button", { name: "Unpin" })).toHaveAttribute(
        "aria-pressed",
        "true",
      );
      await expect(page.locator("#mainhead .name")).toHaveText("focus-e1-a");
      expect(await activeElementInsideAnyTerminal(page)).toBe(false);
    });

    await test.step("a live rail card offers no Stop button, and Stop… from its menu opens the confirm dialog without moving focus into a terminal (REQ-5, REQ-7, INV-3)", async () => {
      await openCardMenu(page, cardA);
      await cardMenuItem(page, "Stop…").click();

      const dialog = page.getByRole("dialog", { name: "Stop session?" });
      await expect(dialog).toBeVisible();
      await expect(page.locator("#mainhead .name")).toHaveText("focus-e1-a");
      expect(await activeElementInsideAnyTerminal(page)).toBe(false);

      await dialog.getByRole("button", { name: "Cancel" }).click();
      await expect(dialog).toBeHidden();

      // Neither live card offers End.
      await expect(cardB.getByRole("button", { name: "Stop" })).toHaveCount(0);
      await expect(cardA.getByRole("button", { name: "Stop" })).toHaveCount(0);
    });

    await test.step("clicking a rail card in Focus moves keyboard focus into its terminal with no second click, and the typed round trip proves it end to end (E1, E2, E9, REQ-1, REQ-4)", async () => {
      // Auto-focus on load never moves keyboard focus into the terminal — only a pointer
      // click on a rail card does that (a deliberately narrow scope).
      expect(await activeElementInsideTerminal(page, "focus-e1-a")).toBe(false);

      await cardB.click();

      // The click alone — no second click on the region — lands keyboard focus
      // inside B's terminal container.
      expect(await activeElementInsideTerminal(page, "focus-e1-b")).toBe(true);
      // Exactly one live terminal exists — the old surface is gone, not hidden.
      await expect(page.locator('[aria-label^="Terminal: "]')).toHaveCount(1);

      const regionB = terminalRegion(page, "focus-e1-b");
      await expect(regionB).toContainText("MUSTER-STUB-READY", { timeout: 15_000 });

      // Behavioural proof: typing with NO click on the region at all proves the whole
      // path end to end — the callback moved DOM focus, not just some internal flag.
      await page.keyboard.type("hello");
      await page.keyboard.press("Enter");
      await expect(regionB).toContainText("stub-echo:hello");
    });

    await test.step("clicking a rail card swaps the live terminal to the newly focused session (REQ-7)", async () => {
      // The card click in the step above swapped the live terminal to B.
      const regionB = terminalRegion(page, "focus-e1-b");
      await expect(regionB).toBeVisible();
      await expect(regionB).toContainText("MUSTER-STUB-READY");
      // The old surface is gone from the DOM entirely, not merely hidden:
      // a session that is not the live surface never keeps an open terminal socket.
      await expect(terminalRegion(page, "focus-e1-a")).toHaveCount(0);
      await expect(page.locator('[aria-label^="Terminal: "]')).toHaveCount(1);
    });

    await test.step("Enter on a keyboard-focused rail card selects the session but leaves focus on the card (E7, REQ-8)", async () => {
      // B is shown now, so Enter on A's card is the swap under test. The "Tab to a card"
      // precondition is `focus()` on the card's own `tabindex="0"`; the activation is a
      // real Enter keypress.
      await cardA.focus();
      await expect(cardA).toBeFocused();

      await page.keyboard.press("Enter");

      // The live pane swaps to A, but focus stays on A's card — never the terminal.
      await expect(page.locator("#mainhead .name")).toHaveText("focus-e1-a");
      await expect(cardA).toBeFocused();
      expect(await activeElementInsideAnyTerminal(page)).toBe(false);
    });

    // B ends: it gets a claudeSessionId (via a real SessionStart) so its menu offers
    // Resume (absent while `claudeSessionId` is null), then the card switches to the ended
    // pair (Resume + Remove…).
    await request.post(daemon.ingestURL("hook"), {
      data: envelopedSessionStart("claude-inv3-dead-b", await envelopeOpts(sessionB, daemon)),
    });
    const endRes = await page.request.post(`${daemon.baseURL}/api/sessions/${sessionB.id}/end`);
    expect(endRes.status()).toBe(200);
    await expect(cardB).toHaveClass(/ended/, { timeout: 15_000 });

    await test.step("clicking an ended session's card shows the dead surface and leaves keyboard focus on that card, never in a terminal (E5, REQ-6)", async () => {
      await cardB.click();

      // The dead surface replaces the terminal slot entirely; no Terminal container ever
      // mounts for a dead session, and keyboard focus lands, and stays, on the clicked card.
      await expect(page.locator("#dead-surface")).toBeVisible({ timeout: 15_000 });
      await expect(page.locator('[aria-label="Terminal: focus-e1-b"]')).toHaveCount(0);
      expect(await activeElementInsideAnyTerminal(page)).toBe(false);
      await expect(cardB).toBeFocused();
    });

    await test.step("choosing Resume or Remove… from an ended card's menu never selects the session or moves focus into a terminal (REQ-5, INV-3, plan rail-card-organise REQ-4)", async () => {
      // A shown again, by keyboard so focus stays out of its terminal.
      await cardA.focus();
      await page.keyboard.press("Enter");
      await expect(page.locator("#mainhead .name")).toHaveText("focus-e1-a");

      const menu = page.getByRole("menu");
      const removeItem = menu.getByRole("menuitem", { name: "Remove…", exact: true });
      const resumeItem = menu.getByRole("menuitem", { name: "Resume", exact: true });

      await cardB.click({ button: "right" });
      await expect(removeItem).toBeVisible();
      await expect(resumeItem).toBeVisible();
      await removeItem.click();
      const removeDialog = page.getByRole("dialog", { name: "Remove session?" });
      await expect(removeDialog).toBeVisible();
      await expect(page.locator("#mainhead .name")).toHaveText("focus-e1-a");
      expect(await activeElementInsideAnyTerminal(page)).toBe(false);
      await removeDialog.getByRole("button", { name: "Cancel" }).click();
      await expect(removeDialog).toBeHidden();

      // Resume has no confirm dialog — the choice's own handling runs synchronously in the
      // same click, strictly before the async relaunch even starts.
      await cardB.click({ button: "right" });
      await expect(resumeItem).toBeVisible();
      await resumeItem.click();
      await expect(page.locator("#mainhead .name")).toHaveText("focus-e1-a");
      expect(await activeElementInsideAnyTerminal(page)).toBe(false);
    });
  } finally {
    await Promise.all([dirA.cleanup(), dirB.cleanup()]);
  }
});

test("focusing the same session from a second browser context supersedes the first (E3, INV-1)", async ({
  page,
  daemon,
  browser,
}) => {
  const { path: dir, cleanup } = await scratchDirectory();
  try {
    await page.goto(daemon.dashboardUrl);
    await launchSession(page, daemon, { directory: dir, title: "takeover-e3" });

    const regionA = terminalRegion(page, "takeover-e3");
    await expect(regionA).toContainText("MUSTER-STUB-READY", { timeout: 15_000 });

    // A second window authenticates via the same UI token URL (auth.spec.ts's pattern)
    // and, being the only session, also auto-focuses it — claiming the one-live-client
    // slot out from under the first window (second-browser-context source state).
    const contextB = await browser.newContext();
    try {
      const pageB = await contextB.newPage();
      await pageB.goto(daemon.dashboardUrl);
      const regionB = terminalRegion(pageB, "takeover-e3");
      await expect(regionB).toContainText("MUSTER-STUB-READY", { timeout: 15_000 });

      // The superseded overlay appears on the OLDER window's surface.
      await expect(terminalOverlay(regionA)).toHaveText(/another window/i);

      // The reclaimed surface must still round-trip input after supersede.
      await regionB.click();
      await page.keyboard.type("noop"); // typed into the (still-focused) old page — must not reach B
      await pageB.keyboard.type("hello");
      await pageB.keyboard.press("Enter");
      await expect(regionB).toContainText("stub-echo:hello");
    } finally {
      await contextB.close();
    }
  } finally {
    await cleanup();
  }
});

test("supersede reclaims cleanly even when the older client was mid-keystroke (INV-1)", async ({
  page,
  daemon,
  browser,
}) => {
  const { path: dir, cleanup } = await scratchDirectory();
  try {
    await page.goto(daemon.dashboardUrl);
    await launchSession(page, daemon, { directory: dir, title: "takeover-midtype" });
    const regionA = terminalRegion(page, "takeover-midtype");
    await expect(regionA).toContainText("MUSTER-STUB-READY", { timeout: 15_000 });

    // Start typing in the first window but do not submit — it is "mid-typing" when the
    // second window claims the socket (a named source state).
    await regionA.click();
    await page.keyboard.type("still-typ");

    const contextB = await browser.newContext();
    try {
      const pageB = await contextB.newPage();
      await pageB.goto(daemon.dashboardUrl);
      const regionB = terminalRegion(pageB, "takeover-midtype");
      await expect(regionB).toContainText("MUSTER-STUB-READY", { timeout: 15_000 });
      await expect(terminalOverlay(regionA)).toHaveText(/another window/i);

      // The new owner's own round trip still works — the mid-typing takeover left the
      // bridge in a healthy state, not a stuck one. Window A's unsubmitted "still-typ"
      // is still sitting in the real tty's canonical-mode line buffer (the daemon
      // transforms nothing — supersede swaps which socket owns the PTY, it does not, and
      // must not, touch the underlying line discipline's pending input), so Ctrl+U
      // (POSIX VKILL) clears it first — observed directly: without this, "world"+Enter
      // concatenates onto the pending buffer and echoes "stub-echo:still-typworld"
      // instead, which is correct raw-tty behaviour but would make this assertion an
      // accident of what window A happened to type rather than a clean proof that
      // window B's own round trip works.
      await regionB.click();
      await pageB.keyboard.press("Control+U");
      await pageB.keyboard.type("world");
      await pageB.keyboard.press("Enter");
      await expect(regionB).toContainText("stub-echo:world");
    } finally {
      await contextB.close();
    }
  } finally {
    await cleanup();
  }
});

test("killing the stub's tmux session ends its live surface, and focusing the dead session afterwards shows the dead surface without ever attempting a socket (E12, REQ-13)", async ({
  page,
  daemon,
}) => {
  const { path: dir, cleanup } = await scratchDirectory();
  try {
    // Constructed before anything can open a terminal socket (helpers/terminal.ts: the
    // `websocket` event only fires for connections made after the listener is attached).
    const tracker = new TerminalSocketTracker(page);
    await page.goto(daemon.dashboardUrl);
    const session = await launchSession(page, daemon, { directory: dir, title: "pane-ended-e12" });
    const region = terminalRegion(page, "pane-ended-e12");
    await expect(region).toContainText("MUSTER-STUB-READY", { timeout: 15_000 });

    // The reload step below checks the dead surface's pane snapshot, so wait for at least
    // one liveness-poll capture to land while the pane is still alive — otherwise killing
    // races the poll interval and the capture can land empty.
    await expect
      .poll(
        async () =>
          (await page.request.get(`${daemon.baseURL}/api/sessions/${session.id}/pane`)).status(),
        {
          message: "waiting for the first pane snapshot to be captured while the pane is alive",
          timeout: 15_000,
        },
      )
      .toBe(200);

    await test.step("killing the stub's tmux session ends its live surface: socket closed, dead surface shown, region unmounted (E12)", async () => {
      await daemon.killTmuxWindow(session.tmuxTarget);

      // Durable oracles only: the pane's `4001` "session ended" overlay is a ~25 ms
      // transient before the `alive:false` upsert disposes the surface and shows
      // `#dead-surface`. The close *code* is unit-covered by
      // TestHandleTerminal_KillingTheTmuxSessionCloses4001AndNudgesLiveness; here we assert
      // the socket actually closed and the UI settled where the product means it to.
      await expect
        .poll(() => tracker.liveCount, {
          message: "waiting for the terminal socket to close (4001) after kill-window",
        })
        .toBe(0);
      const deadSurface = page.locator("#dead-surface");
      await expect(deadSurface).toBeVisible();
      await expect(deadSurface.locator(".endbar")).toHaveText(/^ended /);
      await expect(deadSurface.locator(".endcap")).toContainText(/session ended/i);
      await expect(terminalRegion(page, "pane-ended-e12")).toHaveCount(0);

      // PTY EOF also nudges the liveness poll, so `alive` eventually flips too —
      // corroborating evidence that this is the EOF path, not a hung/broken bridge.
      await expect
        .poll(
          async () => {
            const state = await getState(page, daemon);
            return state.sessions.find((s) => s.id === session.id)?.alive;
          },
          { message: "waiting for the liveness poll to notice the killed pane", timeout: 10_000 },
        )
        .toBe(false);
    });

    await test.step("focusing a dead session shows the dead surface, never the terminal region, without ever attempting a socket (REQ-13)", async () => {
      // Track terminal-socket opens from here on, then reload to force a fresh focus
      // decision against the now-dead session (the only session in this run, so it is
      // still "top of sort" and gets refocused).
      const reloadTracker = new TerminalSocketTracker(page);
      await page.reload();

      const deadSurface = page.locator("#dead-surface");
      await expect(deadSurface).toBeVisible({ timeout: 15_000 });
      await expect(deadSurface.locator(".endbar")).toHaveText(/^ended /);
      await expect(deadSurface.locator(".endcap")).toContainText(/session ended/i);
      await expect(deadSurface.locator("pre.snapshot")).toContainText("MUSTER-STUB-READY");

      // The terminal region itself never mounts for a dead session.
      await expect(terminalRegion(page, "pane-ended-e12")).toHaveCount(0);

      // "no attach attempt": totalOpened, not liveCount — a socket that opened and then
      // closed nets to zero on the live gauge, but "no attempt" means the gross count is 0.
      expect(reloadTracker.totalOpened).toBe(0);
      expect(reloadTracker.liveCount).toBe(0);
    });
  } finally {
    await cleanup();
  }
});

// Terminal focus journeys.
// Every focus-invariant source state (a-f) is asserted from, not just a convenient subset — the
// Invariants section names them explicitly and the m1-sessions lesson in the e2e-specs
// brief is exactly this: assert every listed source state, not the convenient one. The drag
// source states (i-iii) are a render test in web/render/rail.spec.ts: a drag sends one PUT the
// render harness answers (kb:adr/process-render-harness-answers-named-writes).
//
// Not covered here, on purpose (Scope decisions, terminal-focus): the Tiles strip's
// promote click, ⌥⌘1–9 (`focusNth`), and any keyboard-activation path other than Enter on
// a card — none of them move focus into a terminal, and none of them are in scope for
// this plan to change.

test("a rail reorder from a state change in attention mode doesn't move keyboard focus into a terminal (INV-1 source state (c))", async ({
  page,
  daemon,
  request,
}) => {
  const dirs = await Promise.all([scratchDirectory(), scratchDirectory(), scratchDirectory()]);
  try {
    await page.goto(daemon.dashboardUrl);
    const a = await launchSession(page, daemon, {
      directory: dirs[0]?.path ?? "",
      title: "focus-inv1c-a",
    });
    const b = await launchSession(page, daemon, {
      directory: dirs[1]?.path ?? "",
      title: "focus-inv1c-b",
    });
    const c = await launchSession(page, daemon, {
      directory: dirs[2]?.path ?? "",
      title: "focus-inv1c-c",
    });
    await expect(terminalRegion(page, "focus-inv1c-a")).toBeVisible();

    await page.locator("#rail-sort").selectOption("attention");
    await expect(railSortSelect(page)).toHaveValue("attention");
    await expect.poll(() => railOrderIds(page)).toEqual([a.id, b.id, c.id]);

    // Focus deliberately outside any terminal beforehand (the precondition).
    await railSortSelect(page).focus();
    await expect(railSortSelect(page)).toBeFocused();

    // Drive C to needs-input — attention mode's pinned-then-need-sorted order (order-
    // sidebar) puts it first, reordering the rail with no click anywhere.
    await request.post(daemon.ingestURL("hook"), {
      data: envelopedSessionStart("claude-inv1c-c", await envelopeOpts(c, daemon)),
    });
    await request.post(daemon.ingestURL("hook"), { data: rawUserPromptSubmit("claude-inv1c-c") });
    await request.post(daemon.ingestURL("hook"), {
      data: rawNotification("claude-inv1c-c", "p1", "permission_prompt"),
    });

    await expect.poll(() => railOrderIds(page), { timeout: 15_000 }).toEqual([c.id, a.id, b.id]);

    // The reorder must not have moved focus off the select or into any terminal.
    await expect(railSortSelect(page)).toBeFocused();
    expect(await activeElementInsideAnyTerminal(page)).toBe(false);
  } finally {
    await Promise.all(dirs.map((d) => d.cleanup()));
  }
});
