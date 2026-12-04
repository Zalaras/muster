import {
  type APIRequestContext,
  expect,
  type ScratchDaemon,
  settleFor,
  test,
} from "./helpers/fixtures";
import { envelopedSessionStart, rawNotification, rawUserPromptSubmit } from "./helpers/payloads";
import {
  envelopeOpts,
  launchSession,
  scratchDirectory,
  type SessionObject,
} from "./helpers/session";
import { activeElementInsideAnyTerminal, liveTile } from "./helpers/terminal";
import {
  enterTiles,
  gridSessionIds,
  gridTiles,
  offScreenChip,
  tilesInbox,
} from "./helpers/tiles-tabs";

// The rebind of the whole session-
// shortcut family onto ⌥⌘ chords Safari and Chrome both leave alone (spikes/S5-key-probe.md
// is the measurement authority for it — reviewer-verified, NOT re-verified here: per
// Implementation Notes > Measurement, "no agent may 'verify' it with a Playwright run").
// The other acceptance checks and ⌥⌘0's edge cases 2, 3, 4 and 6 are render tests in
// web/render/shortcuts.spec.ts since 2026-10-20 (plans/_audit/relevel/shortcuts-views-tiles.md):
// what a chord does to the page for a given snapshot needs no daemon to falsify. What stays
// here is the one journey — ⌥⌘0 in Tiles bringing on screen a session that became the neediest
// only after the grid was filled, which only a hook can produce (Tiles membership is sticky, so the
// state is unreachable from a snapshot).
//
// The test presses the NEW chord only. Per the plan's Automated Checks dry-run note,
// "no test has a legitimate reason to press a chord Muster no longer binds" — so this file
// never presses "Meta+n" or a bare "Meta+<digit>" (the negative greps are aimed
// exactly at that). Chords are pressed via Playwright's code-based key names
// (`Digit0`-`Digit9`), matching the plan's "matching moves to event.code" rule.
//
// The test takes the per-test `daemon` fixture (helpers/fixtures.ts; mirrors
// rail-order.spec.ts/views.spec.ts's rationale): live-tile-membership assertions read full
// DOM state that a concurrently-running test's sessions would corrupt.

/** Drives a session to `needs_input` via the real ingest endpoints (SessionStart ->
 * UserPromptSubmit -> a permission Notification), exactly per kb:anchor/state.transitions — copied
 * from rail-order.spec.ts's local helper of the same name/shape (each spec file keeps
 * its own copy of this helper rather than sharing one, matching that file's pattern). */
async function makeNeedsInput(
  request: APIRequestContext,
  daemon: ScratchDaemon,
  session: SessionObject,
  claudeId: string,
): Promise<void> {
  await request.post(daemon.ingestURL("hook"), {
    data: envelopedSessionStart(claudeId, await envelopeOpts(session, daemon)),
  });
  await request.post(daemon.ingestURL("hook"), { data: rawUserPromptSubmit(claudeId) });
  await request.post(daemon.ingestURL("hook"), {
    data: rawNotification(claudeId, "p1", "permission_prompt"),
  });
}

test("pressing Opt+Cmd+0 in Tiles brings the neediest off-screen session onto the active tile's slot without moving keyboard focus (INV-5, REQ-5)", async ({
  page,
  request,
  daemon,
}) => {
  const dirs = await Promise.all(Array.from({ length: 5 }, () => scratchDirectory()));
  try {
    await page.goto(daemon.dashboardUrl);
    const titles = dirs.map((_, i) => `e6b-${i}`);
    const sessions: SessionObject[] = [];
    for (const [i, dir] of dirs.entries()) {
      sessions.push(
        await launchSession(page, daemon, { directory: dir.path, title: titles[i] ?? "" }),
      );
    }

    await enterTiles(page);
    await expect(gridTiles(page)).toHaveCount(4);
    const before = await gridSessionIds(page);
    const off = sessions.find((s) => !before.includes(s.id));
    if (!off) throw new Error("expected exactly one session off screen");
    const offTitle = off.title ?? "";
    await expect(offScreenChip(page, offTitle)).toBeVisible();

    // The grid is filled; only now does the off-screen session become the neediest.
    await makeNeedsInput(request, daemon, off, "claude-e6b");
    // Ingest is asynchronous: wait for the dashboard to show the session waiting before the chord.
    await expect(tilesInbox(page)).toHaveText("● 1 need you ▾");

    await page.keyboard.press("Alt+Meta+Digit0");

    await expect(liveTile(page, offTitle)).toBeVisible();
    await expect(offScreenChip(page, offTitle)).toHaveCount(0);
    // It takes the active tile's slot (the grid's first tile until the developer says otherwise).
    await expect
      .poll(() => gridSessionIds(page))
      .toEqual(before.map((id, i) => (i === 0 ? off.id : id)));
    // The chord selects; it never moves keyboard focus into a terminal.
    await settleFor(page, 600);
    expect(await activeElementInsideAnyTerminal(page)).toBe(false);
  } finally {
    await Promise.all(dirs.map((d) => d.cleanup()));
  }
});
