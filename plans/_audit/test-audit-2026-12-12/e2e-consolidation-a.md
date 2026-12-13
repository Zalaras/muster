# E2E consolidation, half A (actions.spec.ts → past-sessions.spec.ts) — 2026-12-12

Branch `plan/e2e-clock`, from `10d696aa`. This half covers the 37 spec files that sort from `actions.spec.ts` to
`past-sessions.spec.ts`. It pulls the two levers in `audit-e2e.md` §3 rows 2–3: fake the
dashboard's clock, and merge tests that share a setup into journeys with `test.step`. No product code, fixture,
config or lint changed. Every merged test's old title is now a step title, and no assertion was dropped.

## Result

| | Tests | Worker-s (raw) | Worker-s (load-adjusted) | Wall |
|---|---|---|---|---|
| Before (baseline sweep `e2e-baseline.json`) | 463 | 1,362.8 | 1,362.8 | — |
| After (final run, all 37 files, 4 workers) | **381** | 1,293.3 | **≈1,045** | 5.5 min |

The final run shared the machine with the other half's agent (load average 8–11). The 15 files
nobody changed ran 1.24× slower than in the baseline (188.3 → 233.1 s), so the adjusted column
divides by 1.24. For the 22 changed files: 367 → 285 tests, 1,174.5 → 1,060.3 s raw, **≈857 s adjusted (−27%)**.
A clean sweep on a quiet machine will give the real figure.

Final run: `381 passed (5.5m)`; `make e2e-lint`, `make web-lint` and `npx tsc --noEmit -p .` are clean.
Every changed file passed `make e2e-soak N=5` on its own.

| File | Tests | Worker-s raw → adj |
|---|---|---|
| notifications | 27 → 26 | 162.1 → 73.6 |
| diff | 26 → 17 | 164.8 → 109.6 |
| diff-review | 13 → 8 | 121.4 → 120.6 |
| notes | 37 → 29 | 99.7 → 69.4 |
| global-terminal | 29 → 17 | 86.6 → 59.2 |
| added-dirs | 19 → 12 | 67.7 → 44.9 |
| card-location | 20 → 9 | 58.5 → 40.2 |
| claude-restart | 10 → 9 | 47.7 → 30.6 |
| launch | 26 → 19 | 46.9 → 38.7 |
| effort-header | 32 → 31 | 64.4 → 58.6 |
| past-sessions | 21 → 18 | 32.7 → 23.8 |
| focus-header | 7 → 6 | 31.8 → 28.7 |
| effort-launch | 14 → 11 | 22.4 → 19.2 |
| launch-opens-session | 5 → 3 | 14.8 → 8.6 |
| drop | 8 → 4 | 10.1 → 6.5 |
| notifications-restart | 3 → 2 | 18.1 → 14.1 |
| focus-marker | 3 → 1 | 5.2 → 2.9 |
| actions | 13 → 12 | 18.3 → 16.9 |
| auth | 7 → 5 | 1.1 → 0.9 |
| groups-focus | 7 → 6 | 14.7 → 13.8 |
| groups, launch-model-check | unchanged counts | clock only |

## Clock changes (`page.clock.install()` before `goto`, then `runFor`)

Where a fixed hold also covered a daemon echo, the step now waits for that echo before it runs
the tick: the `prefs` or `sessionUpsert` WebSocket frame, the write's response, or a visible
badge. Waiting for the echo is stricter than the old hold, which only assumed it had arrived.

- **notifications**: the dashboard's 8 s in-page card clock. The held-under-Settings tests, the
  card-showing-when-Settings-opens test and E9 now run the card clock with `runFor`, with no
  9.5 s, 7 s, 5 s or 3 s real waits. In the focus-identity test, each 1.1 s tick hold became
  "wait for the `prefs` echo frame, then `runFor(1100)`".
- **diff, diff-review**: the dashboard's 5 s diff poll is run forward after each change on disk
  (new `helpers/diff.ts` exports `gotoWithClock`, `runDiffPoll`, `pollUntil` and `DIFF_POLL_MS`; no
  existing export changed). The "two more answers" checks step the clock instead of waiting
  10 s. Focus-identity tick holds became `runFor(1_400)`, after the tick POST has answered.
- **notes, focus-header, effort-header, groups (filter/caret/Select), global-terminal,
  past-sessions, launch (refused launch), card-location (rename focus), claude-restart (keyboard
  test), launch-opens-session, launch-model-check (focus retained)**: the 1 s render-tick holds
  (1.1–2.5 s) are now `runFor`. groups gained an `echoThenTick` export in `helpers/groups.ts`
  that waits for each write and its socket frame first.

## Left in real time, and why

- **Notify flap window, 5 s** (`notifications.spec.ts`, "the same event re-entered within five
  seconds…", 6.5 s hold). This is daemon-side, and no daemon option shortens it.
  `internal/server/notify_test.go:291` covers its edges, and this is the one E2E journey for it.
- **Notify hold window, 10 s**: daemon-side. The real-time "dropped after ten seconds" journey is
  deleted because Go covers it (see the table below). The window keeps its
  delivered-within-ten-seconds journey, which needs no wait.
- **Daemon-side holds**: the repo poll and liveness (card-location, added-dirs), claude-restart's
  held installed-version window (now paid once instead of twice), restart re-send holds
  (notifications-restart), held responses (launch-model-check), "nothing arrives" holds after a
  post (cache-warmth, effort-header's 500 ms after a repeat post, groups-select with the daemon
  down, ⌥⌘G stays-absent).
- **Unchanged files**: masthead-update-dot and launch-defaults (each depends on controlling the
  first network call), claude-version (a 7 s stub `--version`), and issue-capture (merging saves
  under 1 s per test).

## Implementation bugs

None found. One test that was already flaky before this work, in added-dirs ("a pane that dies
without a SessionEnd…"), read the neighbour's list before its first branch reading had arrived.
It now waits for the full reading, which is stricter.

## Merged and deleted tests (old title → where it is now)

Generated by comparing test titles at `10d696aa` and HEAD. Titles with `${…}` were generated in
loops. 103 titles left their own test: 99 survive verbatim as step titles, 2 survive as steps
under a slightly shorter title, and 2 were deleted as fully covered.

| File | Old test | Now |
|---|---|---|
| actions.spec.ts | Resume is refused 409 not_resumable when another alive session already holds the same claude id (REQ-12) | step of "Resume is refused 409 not_resumable when another alive session, startup-bound or resume-bound, already holds the same claude id (REQ-12)" |
| actions.spec.ts | Resume is refused 409 not_resumable when the same claude id is held by a resume-bound session (REQ-12) | step of "Resume is refused 409 not_resumable when another alive session, startup-bound or resume-bound, already holds the same claude id (REQ-12)" |
| added-dirs.spec.ts | a post with no added_dirs key leaves the suffix and the list as they were, and a later shorter list lowers it (D2, REQ-1, edge case 1) | step of "a status post whose list is only the launch directory, under any spelling of it, leaves no suffix and an empty list, and a later post with directories brings it back (D1, D3, INV-2, INV-3)" |
| added-dirs.spec.ts | a checkout of a new branch in an added directory shows in the panel within one repo-poll tick (E5, REQ-5) | step of "one session's added directories follow branch changes, a restart, the daemon going down, a removed directory and the session ending (E3, E4, E5, REQ-3, REQ-4, REQ-5, REQ-7, D8, D9)" |
| added-dirs.spec.ts | an added directory removed under a live session stays listed with its last-known branch while a neighbour's checkout still refreshes (D9, REQ-5, edge case 12) | step of "one session's added directories follow branch changes, a restart, the daemon going down, a removed directory and the session ending (E3, E4, E5, REQ-3, REQ-4, REQ-5, REQ-7, D8, D9)" |
| added-dirs.spec.ts | stopping the session removes the suffix and the panel's Added section (E3, REQ-3, INV-1, REQ-6) | step of "one session's added directories follow branch changes, a restart, the daemon going down, a removed directory and the session ending (E3, E4, E5, REQ-3, REQ-4, REQ-5, REQ-7, D8, D9)" |
| added-dirs.spec.ts | restarting the daemon while the session is alive keeps +2 and the branches in the panel (E4, REQ-4, D8) | step of "one session's added directories follow branch changes, a restart, the daemon going down, a removed directory and the session ending (E3, E4, E5, REQ-3, REQ-4, REQ-5, REQ-7, D8, D9)" |
| added-dirs.spec.ts | with the daemon down the panel still opens on hover with the last-known directories and branches (W5, REQ-7, edge case 16) | step of "one session's added directories follow branch changes, a restart, the daemon going down, a removed directory and the session ending (E3, E4, E5, REQ-3, REQ-4, REQ-5, REQ-7, D8, D9)" |
| added-dirs.spec.ts | with the mouse resting on the readout an added directory's new branch shows in the open panel without reopening it (REQ-5, REQ-7, review cycle 1 browser Minor 1) | step of "one session's added directories follow branch changes, a restart, the daemon going down, a removed directory and the session ending (E3, E4, E5, REQ-3, REQ-4, REQ-5, REQ-7, D8, D9)" |
| added-dirs.spec.ts | with the mouse resting on the readout the session ending drops the open panel's Added directories section and keeps the Location row (REQ-3, REQ-7, INV-1, review cycle 1 browser Minor 1) | step of "one session's added directories follow branch changes, a restart, the daemon going down, a removed directory and the session ending (E3, E4, E5, REQ-3, REQ-4, REQ-5, REQ-7, D8, D9)" |
| auth.spec.ts | shows the relaunch page for an unauthenticated visit to / | step of "shows the 401 relaunch page with no cookie, for a bad token at /auth and for a stale cookie" |
| auth.spec.ts | shows the relaunch page for a stale cookie | step of "shows the 401 relaunch page with no cookie, for a bad token at /auth and for a stale cookie" |
| auth.spec.ts | gets a 401 relaunch page for a bad token at /auth | step of "shows the 401 relaunch page with no cookie, for a bad token at /auth and for a stale cookie" |
| card-location.spec.ts | a detached HEAD leaves no repo to show, so the card falls back to the folder name alone (REQ-1, edge case 2) | step of "a checkout in the launch directory changes the card's branch with no hook posted, on the rail card and the Focus header (E1, REQ-1)" |
| card-location.spec.ts | a launch directory deleted under a live session keeps the last-known branch while a neighbour still follows its checkout (REQ-2) | step of "a dead session keeps its last-known branch while a live neighbour follows its checkout, and resume re-reads it (REQ-1, edge case 27)" |
| card-location.spec.ts | a main-agent hook whose cwd is a worktree under .claude/worktrees shows the ↳ block on the rail card, the Focus header and the tile header while the card stays on the launch directory (E2, REQ-5, REQ-12, REQ-13, REQ-15) | step of "a session moving between worktrees, subfolders and a plain directory shows where Claude is on every surface while the card stays on the launch directory (E2, E3, E4, E5, REQ-3, REQ-5, REQ-8, REQ-12, REQ-13, REQ-14, REQ-15)" |
| card-location.spec.ts | a status-line post whose workspace.current_dir is a worktree shows the ↳ block, and a later post from the launch directory clears it (REQ-3) | step of "a session moving between worktrees, subfolders and a plain directory shows where Claude is on every surface while the card stays on the launch directory (E2, E3, E4, E5, REQ-3, REQ-5, REQ-8, REQ-12, REQ-13, REQ-14, REQ-15)" |
| card-location.spec.ts | a hook cwd inside the launch checkout never shows ↳, and returning to the launch directory clears it (E3, REQ-5, edge case 4) | step of "a session moving between worktrees, subfolders and a plain directory shows where Claude is on every surface while the card stays on the launch directory (E2, E3, E4, E5, REQ-3, REQ-5, REQ-8, REQ-12, REQ-13, REQ-14, REQ-15)" |
| card-location.spec.ts | the Focus header's location hover carries the repo, the directory and, while moved, where Claude is and its branch, and the rail card and tile header carry theirs (E4, REQ-14, REQ-15) | step of "a session moving between worktrees, subfolders and a plain directory shows where Claude is on every surface while the card stays on the launch directory (E2, E3, E4, E5, REQ-3, REQ-5, REQ-8, REQ-12, REQ-13, REQ-14, REQ-15)" |
| card-location.spec.ts | a move outside any checkout shows the folder name alone with no branch line, and a three-line hover (REQ-12, REQ-14, edge case 7) | step of "a session moving between worktrees, subfolders and a plain directory shows where Claude is on every surface while the card stays on the launch directory (E2, E3, E4, E5, REQ-3, REQ-5, REQ-8, REQ-12, REQ-13, REQ-14, REQ-15)" |
| card-location.spec.ts | while Claude is in a worktree the docs reader and the session's directory stay on the launch directory (E5, REQ-8) | step of "a session moving between worktrees, subfolders and a plain directory shows where Claude is on every surface while the card stays on the launch directory (E2, E3, E4, E5, REQ-3, REQ-5, REQ-8, REQ-12, REQ-13, REQ-14, REQ-15)" |
| card-location.spec.ts | a subagent-marked hook naming a second worktree does not retarget an existing ↳ block (E6, REQ-4, INV-4) | step of "a subagent-marked hook whose cwd is a worktree shows no ↳, while the same cwd from the main agent does (E6, REQ-4, INV-4)" |
| card-location.spec.ts | a late SessionStart naming the same model id leaves the display name the status line confirmed (REQ-9, edge case 21) | step of "a SessionStart naming a different model id shows the id, not the launch alias, until the status line confirms the display name (E8, REQ-9)" |
| card-location.spec.ts | a resumed-from-list session with no recorded model reads unknown, then shows the id a SessionStart names, never an empty string (E9, REQ-9, edge case 22) | step of "a SessionStart naming a different model id shows the id, not the launch alias, until the status line confirms the display name (E8, REQ-9)" |
| card-location.spec.ts | the Focus header's session name carries its full text as a hover title, and follows a rename (E12, REQ-17) | step of "the rename button keeps focus and node identity across a repo-poll re-render of the header (focus survival, REQ-1)" |
| claude-restart.spec.ts | a pending session that becomes free while its mark is held is not restarted until the first installed-version result, which then restarts it (REQ-6, REQ-9) | step of "a pending restart survives a daemon restart, stays off the wire until the first installed-version result, then shows as queued and fires when the session becomes free (REQ-2, REQ-6, REQ-9, D10)" |
| diff-review.spec.ts | a comment saved on one line is kept across a reload, a daemon restart and a second window (E12, REQ-5, REQ-17, REQ-18) | step of "a comment saved on a line, then edited, then resolved is kept at each stage across a reload, a daemon restart and a second window (E12, REQ-5, REQ-17, REQ-18, REQ-19, INV-3)" |
| diff-review.spec.ts | a range comment made by dragging from a line's plus saves as Lines 2–4 and is kept across a reload, a daemon restart and a second window (E12, REQ-5, REQ-17, REQ-18) | step of "a resolved comment reopened, then resolved and deleted, then a range comment made in its place are kept at each stage across a reload, a daemon restart and a second window (E12, REQ-5, REQ-17, REQ-18)" |
| diff-review.spec.ts | editing a comment keeps its new text across a reload, a daemon restart and a second window (E12, REQ-5, REQ-18) | step of "a comment saved on a line, then edited, then resolved is kept at each stage across a reload, a daemon restart and a second window (E12, REQ-5, REQ-17, REQ-18, REQ-19, INV-3)" |
| diff-review.spec.ts | resolving a comment folds it to a Resolved row that is kept across a reload, a daemon restart and a second window, and drops the open counts (E12, REQ-5, REQ-18, REQ-19, INV-3) | step of "a comment saved on a line, then edited, then resolved is kept at each stage across a reload, a daemon restart and a second window (E12, REQ-5, REQ-17, REQ-18, REQ-19, INV-3)" |
| diff-review.spec.ts | reopening a resolved comment brings its card back and is kept across a reload, a daemon restart and a second window (E12, REQ-5, REQ-18) | step of "a resolved comment reopened, then resolved and deleted, then a range comment made in its place are kept at each stage across a reload, a daemon restart and a second window (E12, REQ-5, REQ-17, REQ-18)" |
| diff-review.spec.ts | deleting a resolved comment removes it for good, across a reload, a daemon restart and a second window (E12, REQ-5, REQ-18) | step of "a resolved comment reopened, then resolved and deleted, then a range comment made in its place are kept at each stage across a reload, a daemon restart and a second window (E12, REQ-5, REQ-17, REQ-18)" |
| diff-review.spec.ts | changes ticked one by one are kept across a reload, a daemon restart and a second window, and a change whose lines then change reads unticked (E13, REQ-6, REQ-15) | step of "ticks are kept across a reload, a daemon restart and a second window — a whole file, then Reset, then changes one by one — and a change whose lines then change reads unticked (E13, REQ-6, REQ-15)" |
| diff-review.spec.ts | a file ticked as a whole is kept across a reload, a daemon restart and a second window, and Reset unticks every change for good (E13, REQ-6, REQ-15) | step of "ticks are kept across a reload, a daemon restart and a second window — a whole file, then Reset, then changes one by one — and a change whose lines then change reads unticked (E13, REQ-6, REQ-15)" |
| diff.spec.ts | clicking the button shows the viewer in place of the pane listing the changed files, and the button ends Close diff × with no surface selected (E4, REQ-2, REQ-10) | step of "in one Focus session, the button opens the viewer, both scopes list what the daemon reads, and every way of closing it returns to the surface it was opened from (E4–E8, REQ-2, REQ-3, REQ-10, REQ-11, INV-2)" |
| diff.spec.ts | the button, Close diff viewer and Escape each close the viewer and return to the ${surface} surface it was opened from (E5, REQ-2, INV-2) | step of "in one Focus session, the button opens the viewer, both scopes list what the daemon reads, and every way of closing it returns to the surface it was opened from (E4–E8, REQ-2, REQ-3, REQ-10, REQ-11, INV-2)" |
| diff.spec.ts | choosing a surface segment while the viewer is open closes it and shows that surface, each in turn (E6, REQ-2, INV-2) | step of "in one Focus session, the button opens the viewer, both scopes list what the daemon reads, and every way of closing it returns to the surface it was opened from (E4–E8, REQ-2, REQ-3, REQ-10, REQ-11, INV-2)" |
| diff.spec.ts | Uncommitted lists a modified, an untracked added, a deleted, a git mv renamed and a binary file as the daemon reads them (E7, REQ-3, REQ-11) | step of "in one Focus session, the button opens the viewer, both scopes list what the daemon reads, and every way of closing it returns to the surface it was opened from (E4–E8, REQ-2, REQ-3, REQ-10, REQ-11, INV-2)" |
| diff.spec.ts | Branch additionally lists a file changed only in a commit since main, against the merge base (E8, REQ-3) | step of "in one Focus session, the button opens the viewer, both scopes list what the daemon reads, and every way of closing it returns to the surface it was opened from (E4–E8, REQ-2, REQ-3, REQ-10, REQ-11, INV-2)" |
| diff.spec.ts | with the ${view} view open, a changed checkout shows the bar naming what changed and the lines on screen stay put apart from the bar's height (E9, REQ-4, INV-1) | step of "in each view a changed checkout shows the bar naming what changed and the lines on screen stay put apart from the bar's height (E9, REQ-4, INV-1)" |
| diff.spec.ts | the viewer's toolbar and side-panel controls keep focus and node identity across a real key press and a render tick (REQ-2, kb:lesson/select-rebuilt-every-tick-passed-selectoption) | step of "in Focus the viewer's toolbar, side-panel and Review controls keep focus and node identity across a real key press and a render tick (…)" — step title drops the kb:lesson suffix |
| diff.spec.ts | the Review controls keep focus and node identity across a real key press and a render tick (REQ-15, kb:lesson/select-rebuilt-every-tick-passed-selectoption) | step of "in Focus the viewer's toolbar, side-panel and Review controls keep focus and node identity across a real key press and a render tick (…)" — step title drops the kb:lesson suffix |
| drop.spec.ts | dropping a file that exists in the session directory pastes its escaped path, echoes it after Enter, and moves focus into the pane (E1, E11, REQ-2, REQ-11) | step of "in one session, a dropped file is located and pasted escaped, a name with a space gains a backslash, and dropped text pastes verbatim (E1, E2, E6, E11, REQ-2, REQ-4, REQ-10, REQ-11)" |
| drop.spec.ts | a dropped filename containing a space is pasted backslash-escaped (E2, REQ-4) | step of "in one session, a dropped file is located and pasted escaped, a name with a space gains a backslash, and dropped text pastes verbatim (E1, E2, E6, E11, REQ-2, REQ-4, REQ-10, REQ-11)" |
| drop.spec.ts | dropping a file with no match anywhere on disk shows the not-located notice and pastes nothing (E3) | step of "in one session, a drop matching two copies or none shows its notice and moves no focus, and a slow locate shows Locating until it succeeds (E3, E4, REQ-6)" |
| drop.spec.ts | dropping a file that matches two identical on-disk copies shows the ambiguous notice with the count (E4) | step of "in one session, a drop matching two copies or none shows its notice and moves no focus, and a slow locate shows Locating until it succeeds (E3, E4, REQ-6)" |
| drop.spec.ts | shows a transient 'Locating …' notice while the locate request is in flight, then clears it on success (REQ-6) | step of "in one session, a drop matching two copies or none shows its notice and moves no focus, and a slow locate shows Locating until it succeeds (E3, E4, REQ-6)" |
| drop.spec.ts | dropping text/plain with no files pastes the text verbatim (E6, REQ-10) | step of "in one session, a dropped file is located and pasted escaped, a name with a space gains a backslash, and dropped text pastes verbatim (E1, E2, E6, E11, REQ-2, REQ-4, REQ-10, REQ-11)" |
| effort-header.spec.ts | Dismiss is reachable and activates from the keyboard (REQ-9) | step of "Dismiss is reachable from the keyboard, keeps its node across a tick, and a real Enter dismisses with focus put in the session's terminal (REQ-9, REQ-1, E4)" |
| effort-header.spec.ts | a keyboard Dismiss puts focus in the session's terminal (REQ-1, E4) | step of "Dismiss is reachable from the keyboard, keeps its node across a tick, and a real Enter dismisses with focus put in the session's terminal (REQ-9, REQ-1, E4)" |
| effort-launch.spec.ts | POST /api/sessions with effort ${JSON.stringify(value)} is refused 400 invalid_request and writes no repo row, settings file, tmux session or session (REQ-3, D3) | step of "POST /api/sessions refuses an invalid effort 400 invalid_request, writing nothing, and checks it after permissionMode and before the model pre-check (REQ-3, D3)" |
| effort-launch.spec.ts | an invalid effort is checked after permissionMode and before the model pre-check (REQ-3) | step of "POST /api/sessions refuses an invalid effort 400 invalid_request, writing nothing, and checks it after permissionMode and before the model pre-check (REQ-3, D3)" |
| focus-header.spec.ts | the Session actions ⋯ keeps focus and node identity when a real Enter opens its menu and Escape closes it, with aria-expanded in step, then across a tick (REQ-4, REQ-5) | step of "the Focus header's Session actions ⋯ and surface switch keep focus and node identity through real keys, re-renders and ticks (REQ-4, REQ-5)" |
| focus-header.spec.ts | the surface switch's claude segment keeps focus and node identity across a hook-driven re-render and a tick, and a real Enter on it (REQ-4) | step of "the Focus header's Session actions ⋯ and surface switch keep focus and node identity through real keys, re-renders and ticks (REQ-4, REQ-5)" |
| focus-marker.spec.ts | Tiles marks nothing as the current card (tabs mark theirs with aria-selected); switching back to Focus restores exactly one (E3) | step of "the current-card marker holds across a view switch, a Remove and a manual drag reorder (E3, REQ-3, INV-3)" |
| focus-marker.spec.ts | removing the focused session falls the marker through to the remaining session (REQ-3) | step of "the current-card marker holds across a view switch, a Remove and a manual drag reorder (E3, REQ-3, INV-3)" |
| focus-marker.spec.ts | a manual drag reorder follows the current session's id, never a stale DOM slot (REQ-3, INV-3) | step of "the current-card marker holds across a view switch, a Remove and a manual drag reorder (E3, REQ-3, INV-3)" |
| global-terminal.spec.ts | clicking Terminal shows one live shell in the home directory with keyboard focus already in the pane (E1, REQ-1) | step of "the Terminal segment puts keyboard focus in one live shell in the home directory, by click and by Enter (E1, REQ-1)" |
| global-terminal.spec.ts | pressing Enter on the focused Terminal segment puts focus in the pane, and the same node still holds it a tick later (E1, REQ-1) | step of "the Terminal segment puts keyboard focus in one live shell in the home directory, by click and by Enter (E1, REQ-1)" |
| global-terminal.spec.ts | choosing Terminal sends no prefs PUT, leaving to the persisted Focus sends none, and leaving to Tiles sends exactly one (E3, REQ-3, INV-1) | step of "Terminal is never persisted: leaving it, ⌘\\ and a reload all follow the persisted view (E3, REQ-3, REQ-4, REQ-5, INV-1)" |
| global-terminal.spec.ts | from persisted Tiles, leaving Terminal to Tiles sends no prefs PUT and leaving to Focus sends exactly one (E3, REQ-3, INV-1) | step of "Terminal is never persisted: leaving it, ⌘\\ and a reload all follow the persisted view (E3, REQ-3, REQ-4, REQ-5, INV-1)" |
| global-terminal.spec.ts | a reload or a new window opens on the persisted view, never on Terminal (E3, REQ-5) | step of "Terminal is never persisted: leaving it, ⌘\\ and a reload all follow the persisted view (E3, REQ-3, REQ-4, REQ-5, INV-1)" |
| global-terminal.spec.ts | ⌘\\ from Terminal returns to the persisted Focus view with no prefs PUT, and toggles Focus <-> Tiles as before elsewhere (E3, REQ-4, INV-1) | step of "Terminal is never persisted: leaving it, ⌘\\ and a reload all follow the persisted view (E3, REQ-3, REQ-4, REQ-5, INV-1)" |
| global-terminal.spec.ts | ⌘\\ from Terminal returns to the persisted Tiles view with no prefs PUT (E3, REQ-4, INV-1) | step of "Terminal is never persisted: leaving it, ⌘\\ and a reload all follow the persisted view (E3, REQ-3, REQ-4, REQ-5, INV-1)" |
| global-terminal.spec.ts | exit shows the ended overlay, and clicking it starts a fresh shell in the home directory (E4, REQ-7) | **deleted** — covered by step "clicking the ended overlay leaves keyboard focus in the pane…", which makes every one of its assertions and types with no pane click |
| global-terminal.spec.ts | clicking the ended overlay leaves keyboard focus in the pane, so typing reaches the fresh shell with no pane click, and the same node holds it a tick later (E4, REQ-7) | step of "a global shell that ends — by exit or killed, shown or not — is replaced by a fresh one in the home directory (E4, REQ-7)" |
| global-terminal.spec.ts | choosing Terminal again from another view after exit starts a fresh shell (E4, REQ-7) | step of "a global shell that ends — by exit or killed, shown or not — is replaced by a fresh one in the home directory (E4, REQ-7)" |
| global-terminal.spec.ts | a shell killed externally while Terminal is shown shows the ended overlay (E4, edge 2) | step of "a global shell that ends — by exit or killed, shown or not — is replaced by a fresh one in the home directory (E4, REQ-7)" |
| global-terminal.spec.ts | a shell that ends while Terminal is not shown is replaced by a fresh one on re-entry, never a stale ended overlay (E4, edge 3) | step of "a global shell that ends — by exit or killed, shown or not — is replaced by a fresh one in the home directory (E4, REQ-7)" |
| global-terminal.spec.ts | a second window opening Terminal supersedes the first, and clicking the overlay takes the shell back (E5, REQ-6) | step of "a second window opening Terminal supersedes the first, and the first takes the shell back, live or after it exited there (E5, REQ-6, REQ-7)" |
| global-terminal.spec.ts | taking the shell back from the superseded overlay after it exited in the other window ends at a fresh shell, never disconnected (E5, REQ-6, REQ-7) | step of "a second window opening Terminal supersedes the first, and the first takes the shell back, live or after it exited there (E5, REQ-6, REQ-7)" |
| global-terminal.spec.ts | the global shell exiting leaves every session alive (E6, INV-3) | step of "restart-impact reports globalShell true only while the global shell runs, and keeps shells to session terminals (REQ-10, INV-5)" |
| global-terminal.spec.ts | with Terminal shown a daemon restart shows the disconnected overlay, then a fresh attached shell (E7, REQ-8, edge 4) | step of "the Terminal pane shows the disconnected overlay while the daemon is down and attaches a shell when it is back (E7, REQ-8)" |
| global-terminal.spec.ts | choosing Terminal while the daemon is down shows the disconnected overlay, and the pane attaches a shell when it is back (E7, REQ-8) | step of "the Terminal pane shows the disconnected overlay while the daemon is down and attaches a shell when it is back (E7, REQ-8)" |
| groups-focus.spec.ts | ⌥⌘G in Focus opens a new group in the rail with a focused name field that Enter keeps, and ⌘G or ⌥⇧⌘G alone do nothing (REQ-1, W11) | step of "⌥⌘G is inert in Tiles and in Focus opens a new group with a focused name field (REQ-1, W11)" |
| groups-focus.spec.ts | ⌥⌘G is inert in Tiles: no name field appears, nothing is created, and Focus shows no pending group on return (REQ-1, W11) | step of "⌥⌘G is inert in Tiles and in Focus opens a new group with a focused name field (REQ-1, W11)" |
| launch-opens-session.spec.ts | launching a second session in Focus focuses it, shows its title in the mainhead, and routes typed keys to its terminal with no click (REQ-7, E5, E6) | step of "launching the only session in Focus focuses it and routes typed keys to its terminal with no click (REQ-7, INV-4)" |
| launch-opens-session.spec.ts | in attention sort with another session needing input, the launched session stays focused across a render tick (REQ-7, E8) | step of "launching the only session in Focus focuses it and routes typed keys to its terminal with no click (REQ-7, INV-4)" |
| launch.spec.ts | clicking a child entry descends into it, updating the crumb bar and Launch in, and marks a git checkout (REQ-4, REQ-5, E3) | step of "opens on the browse root with an empty sidebar when there are no recents (REQ-16, E2, INV-1)" |
| launch.spec.ts | clicking an ancestor crumb navigates up, and the previously-current directory reappears as an entry (REQ-5, E4) | step of "opens on the browse root with an empty sidebar when there are no recents (REQ-16, E2, INV-1)" |
| launch.spec.ts | Cmd+ArrowUp navigates to the parent, and is a no-op at the filesystem root (REQ-6, E5) | step of "opens on the browse root with an empty sidebar when there are no recents (REQ-16, E2, INV-1)" |
| launch.spec.ts | the child listing shows No subdirectories for an empty directory (REQ-16) | step of "opens on the browse root with an empty sidebar when there are no recents (REQ-16, E2, INV-1)" |
| launch.spec.ts | keyboard traversal: Enter descends into a focused child entry (REQ-15) | step of "opens on the browse root with an empty sidebar when there are no recents (REQ-16, E2, INV-1)" |
| launch.spec.ts | ArrowLeft at the filesystem root is a genuine no-op and does not move focus (REQ-15, review cycle 2 Minor 1) | step of "opens on the browse root with an empty sidebar when there are no recents (REQ-16, E2, INV-1)" |
| launch.spec.ts | GET /api/browse returns 400 for a relative path and 404 for a directory that doesn't exist (kb:anchor/browse.get, unchanged) | step of "opens on the browse root with an empty sidebar when there are no recents (REQ-16, E2, INV-1)" |
| notes.spec.ts | typing a note and leaving edit mode turns the glyph foreground and shows the rail marker, and a reload shows the same text rendered (E1, REQ-6, REQ-7, REQ-8, REQ-18) | step of "one session's note is typed, cleared, autosaved and kept across a reload (E1, E2, E3, E4)" |
| notes.spec.ts | clearing a note's text to whitespace turns the glyph muted, removes the rail marker and stores null (E2, REQ-2, REQ-6, REQ-18) | step of "one session's note is typed, cleared, autosaved and kept across a reload (E1, E2, E3, E4)" |
| notes.spec.ts | typing without leaving edit mode puts the text in the daemon's state within two seconds (E3, REQ-9) | step of "one session's note is typed, cleared, autosaved and kept across a reload (E1, E2, E3, E4)" |
| notes.spec.ts | typing and reloading at once keeps every character after the reload (E4, REQ-9, REQ-10) | step of "one session's note is typed, cleared, autosaved and kept across a reload (E1, E2, E3, E4)" |
| notes.spec.ts | with the panel popped out, clicking the terminal and typing leaves the panel open and the typed text reaches the pane (E9, REQ-12) | step of "with the panel popped out and the terminal focused, typing and Escape reach the pane and leave the panel open (E9, E10)" |
| notes.spec.ts | with the panel popped out and the terminal focused, Escape reaches the terminal and leaves the panel open (E10, REQ-23, INV-2) | step of "with the panel popped out and the terminal focused, typing and Escape reach the pane and leave the panel open (E9, E10)" |
| notes.spec.ts | removing a session whose note panel is popped out shows no panel for the next focused session, which is not popped out, and the removed note is gone from the state (E11, REQ-1, edge case 9) | step of "removing a session whose popped-out panel is open closes it, first with another session left and then as the only one (E11, REQ-15)" |
| notes.spec.ts | removing the only session closes a popped-out panel (REQ-15, edge case 9) | step of "removing a session whose popped-out panel is open closes it, first with another session left and then as the only one (E11, REQ-15)" |
| notes.spec.ts | the glyph keeps focus and node identity across a tick, and a real Enter opens the panel without dropping focus to the page (REQ-6, REQ-7) | step of "the note's glyph, panel controls and editor keep focus and node identity across ticks and work from the keyboard (REQ-6, REQ-7, REQ-8, REQ-9, REQ-12)" |
| notes.spec.ts | Pop out, Pop in and Close work from the keyboard and leave focus in the panel across a tick (REQ-12) | step of "the note's glyph, panel controls and editor keep focus and node identity across ticks and work from the keyboard (REQ-6, REQ-7, REQ-8, REQ-9, REQ-12)" |
| notes.spec.ts | the editor keeps focus, node identity and its text across render ticks and a session upsert while typing (REQ-8, REQ-9) | step of "the note's glyph, panel controls and editor keep focus and node identity across ticks and work from the keyboard (REQ-6, REQ-7, REQ-8, REQ-9, REQ-12)" |
| notes.spec.ts | Close and Open in window work from the keyboard on the anchored panel and keep focus across a tick before they act (REQ-6, REQ-7, REQ-8) | step of "the note's glyph, panel controls and editor keep focus and node identity across ticks and work from the keyboard (REQ-6, REQ-7, REQ-8, REQ-9, REQ-12)" |
| notifications-restart.spec.ts | the installed Claude Code changing to a version Muster has verified produces one Claude Code updated naming both versions (E7, REQ-5) | step of "the installed Claude Code changing while the daemon is down produces one Claude Code updated naming both versions and whether Muster has verified the new one (E7, REQ-5)" |
| notifications-restart.spec.ts | the installed Claude Code changing to a version Muster has not verified says so in the notification (E7, REQ-5) | step of "the installed Claude Code changing while the daemon is down produces one Claude Code updated naming both versions and whether Muster has verified the new one (E7, REQ-5)" |
| notifications.spec.ts | an event raised with no tab open for longer than ten seconds is dropped and not delivered to a tab that opens after (REQ-22) | **deleted** — covered by `internal/server/notify_test.go:406` `TestNotify_HeldEventIsDeliveredWhenATabAppearsWithinTenSeconds` (rows "after 10s", "after 11s": 0 sent); the 10 s window keeps one E2E journey, "an event with no open tab waits and is delivered to a tab that opens within ten seconds" |
| past-sessions.spec.ts | a long-titled bypass row's chip stays visible inside the row (REQ-11) | step of "resuming a fixture session spawns claude --resume <id> --permission-mode plan with no --model and no --name, seeds the row, and opens it like any launch, leaving a bystander session untouched (REQ-10, REQ-13, E6)" |
| past-sessions.spec.ts | #launch-error clears when switching tabs | step of "selecting a past-session row by keyboard keeps focus on the chosen row" |
| past-sessions.spec.ts | #launch-error clears when a new row is selected | step of "selecting a past-session row by keyboard keeps focus on the chosen row" |
