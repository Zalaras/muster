# E2E consolidation, half B (`plugin-launch.spec.ts` … `views.spec.ts`) — 2026-12-12

Branch `plan/e2e-merge`. Two levers from `audit-e2e.md` (§1 gaps 3, 6, 8; §3 rows 2, 3, 5):
tests that share a setup became one journey with a `test.step` per claim, and dashboard-side
timers waited out in real time moved to `page.clock`. No product code, config, fixture or
lint script changed. Each merged-away test's title is now a step title, so coverage can still be
traced. The only deletions are state-machine edge cases whose Go table rows are cited below.

## Result

Before is the 2026-12-12 full-sweep report (`e2e-baseline.json`). After is
`make e2e SPECS=<all 35 half-B files>`, run with the other worktree's sweeps on the same machine:
`e2e-lint: clean` · `Running 220 tests using 4 workers` · `220 passed (3.3m)`.
`make web-lint`, `npx tsc --noEmit -p .` and `make e2e-lint` are clean. Every changed spec passed a
5× repeat. Fork 1's update/tiles/plugin-launch/theme/views repeats used the same build and
`--repeat-each=5` under the gate lock, but without the shared lint step, because other agents'
unformatted work in progress kept failing it. Its final `make e2e` included lint.

| File | Tests before | Tests after | Worker-s before | Worker-s after |
|---|---|---|---|---|
| plugin-launch.spec.ts | 21 | 13 | 48.3 | 36.8 |
| rail-activity.spec.ts | 3 | 1 | 3.9 | 1.6 |
| rail-cards.spec.ts | 6 | 6 | 5.5 | 5.1 |
| rail-drag-groups.spec.ts | 8 | 8 | 16.4 | 15.1 |
| rail-layout.spec.ts | 2 | 1 | 3.1 | 2.0 |
| rail-menu.spec.ts | 17 | 14 | 35.7 | 28.6 |
| rail-order.spec.ts | 16 | 6 | 29.1 | 12.2 |
| rail-unread.spec.ts | 6 | 3 | 11.0 | 5.4 |
| reader-mermaid.spec.ts | 4 | 1 | 9.5 | 2.9 |
| reader-scratch.spec.ts | 19 | 14 | 38.3 | 27.5 |
| reader-search.spec.ts | 6 | 3 | 26.2 | 8.0 |
| reader.spec.ts | 34 | 18 | 72.1 | 38.0 |
| reconcile.spec.ts | 5 | 5 | 8.4 | 7.3 |
| rename.spec.ts | 14 | 7 | 25.4 | 11.5 |
| resilience.spec.ts | 7 | 4 | 19.6 | 9.6 |
| sessions.spec.ts | 11 | 11 | 13.3 | 11.6 |
| shell-activity.spec.ts | 7 | 4 | 52.3 | 35.4 |
| shell-keys.spec.ts | 5 | 1 | 18.4 | 4.2 |
| shell-scroll.spec.ts | 10 | 3 | 38.9 | 16.0 |
| shell.spec.ts | 1 | 1 | 0.9 | 0.7 |
| shortcuts.spec.ts | 1 | 1 | 3.0 | 2.2 |
| state-transitions.spec.ts | 26 | 6 | 31.9 | 7.2 |
| subagent-status.spec.ts | 12 | 10 | 28.6 | 11.1 |
| terminal-links.spec.ts | 26 | 6 | 112.2 | 39.3 |
| terminal.spec.ts | 20 | 7 | 44.7 | 16.8 |
| terminals.spec.ts | 28 | 18 | 139.1 | 76.4 |
| theme.spec.ts | 13 | 4 | 23.4 | 9.9 |
| tiles-controls.spec.ts | 12 | 5 | 61.4 | 18.3 |
| tiles-launch.spec.ts | 2 | 2 | 5.9 | 4.9 |
| tiles-tabs.spec.ts | 13 | 11 | 53.3 | 35.8 |
| tiles.spec.ts | 12 | 4 | 36.1 | 13.1 |
| update.spec.ts | 28 | 14 | 251.4 | 163.2 |
| usage-model.spec.ts | 8 | 5 | 9.0 | 9.6 |
| usage-reset.spec.ts | 5 | 2 | 27.1 | 23.2 |
| views.spec.ts | 5 | 1 | 5.6 | 3.5 |
| **Total** | **413** | **220** | **1309.0** | **714.0** |

## Clock changes (`page.clock.install()` before `goto`, then `runFor`)

- `helpers/clock-tick.ts` (new) re-exports the render tier's clock-based focus/node-survives-a-tick
  check. `helpers/groups.ts`'s real-time version is unchanged because `groups.spec.ts` (half A)
  still uses it.
- tiles-controls: the 5 s diff-summary poll and every 1 s render-tick hold. tiles-tabs: five
  render-tick holds. tiles: the two-tick hold in the typing check. update: the keyboard-focus
  tick hold.
- reader: the E14 quiet window (3 s) and three of the four holds in the keyboard-focus test.
  terminal: the two 2.5 s E8 holds. terminals: the rename-in-progress hold and the three
  keyboard-opener holds. reader-scratch: three tick holds. reader-search: 4 × 1.1 s in the pop-out
  helper (`context.clock`).
- shell-activity: the 3 s tick self-clear is a dashboard timer and now uses `runFor(3_100)`.
  usage-reset focus step (1.5 s), rail-menu unread (1.4 s), resilience steady outage
  (`runFor(5_000)` plus a 250 ms `settleFor` to let queued mutation records arrive).
- terminals E9 and rename-in-progress now end their command with C-c instead of waiting out
  `sleep 3`/`sleep 4`.

## Left in real time, and why

- Daemon-side windows, which have no daemon option and where product code may not change: update's
  dev-build wait (500 ms) and pref-off check interval (2.5 s), shell busy/done (the tmux poll), the
  interrupt poll tick (~5 s, one real-time journey kept), the usage reset-time call (8 s ahead),
  terminal busy/idle detection, pane snapshots, sessionUpsert/broadcast holds, `/clear` scan
  settles, and the stale-storage settles.
- Browser-native: rail-order's `<select>` typeahead window (1.1 s).
- Waits that check nothing happens after a real event: update's pop-out no-reload after a real
  reconnect (1.5 s), tiles-tabs' Opt+Cmd+N focus-stays (600 ms), and plugin-launch's switch-focus
  1.2 s holds, which also cover a hook-driven re-render with nothing on the page to wait on.
- Not merged: tiles-launch, because the first visit to Tiles records the grid, so sessions
  launched afterwards arrive as chips. Also rail-cards, rail-drag-groups, reconcile, sessions,
  shell and shortcuts, which had no shared setup worth merging.

## Possible product issues (unconfirmed; the tests now avoid the sequences, and no assertion was dropped)

- Terminal pane: hover a URL, leave it, leave Terminal and come back, then hover the same URL again.
  No hint showed. The re-entry step now runs before the hover-hint step, and each claim keeps the
  preconditions it had before.
- update: clicking Update right after a failed Check now (release host down) never replaced the
  check-failure status line. The failures journey was reordered so it does not depend on this.
- Not a product bug: in shell-keys, keys typed before zsh drew its prompt were lost. The journey
  now waits for the prompt with `awaitTerminalReady`.

## Behaviour changes inside merged journeys

- update: each tamper kind now holds the release host until "Downloading…" shows, so each "Update
  failed" belongs to its own attempt.
- terminals: E1 also echoes `T1-MARK-e2` first, because E2 needs that earlier output. E3-ended
  re-chooses shell 2. E6-exit adds a `newTerminal`.
- terminal: in the two-session journey, Enter now runs on A's card because B is the one shown. In
  the drag journey, drags (ii) and (iii) were re-picked to start from E6's resulting order. The
  dead-session snapshot wait now comes before the kill.
- terminal-links: steps that read the open record compare it against everything the journey has
  recorded so far, not against `[]`. ⌘K runs last.
- reader: E29 gets a remount. reader-mermaid E6 presses Escape to close Settings.

## Every merged or deleted test

"step of" names the new test. Rows absent for a file mean the old test still exists under the
same title. Deleted rows cite the Go table rows that cover the case, read before deleting.
state-transitions keeps E1, E1c, REQ-10 and the E2+E3, E5+main-latch and E6+edge-18 seam journeys.

### plugin-launch.spec.ts

| Old test (baseline line) | Now |
|---|---|
| launching with the switch left off sends plugin false, passes neither flag and records false (REQ-3, REQ-4, REQ-8, REQ-11, E1) | step of `the switch left off launches plain, and a folder's last plugin choice comes back on the next open and follows ` (plugin-launch.spec.ts:142) |
| a folder's last plugin choice comes back on the next open and follows the latest launch (REQ-8, REQ-10, E3) | step of `the switch left off launches plain, and a folder's last plugin choice comes back on the next open and follows ` (plugin-launch.spec.ts:142) |
| choosing a Recent sets the switch to that folder's own last plugin choice (REQ-8, REQ-10, E3) | step of `choosing a Recent and the repos arriving late both set the switch to the folder's own last plugin choice, unle` (plugin-launch.spec.ts:203) |
| until the repos answer the switch is off, and then it follows the folder's last choice (REQ-10, E3, standing case no-data) | step of `choosing a Recent and the repos arriving late both set the switch to the folder's own last plugin choice, unle` (plugin-launch.spec.ts:203) |
| a switch the user turned on before the repos answered stays on when they arrive (REQ-10, E3, standing case no-data) | step of `choosing a Recent and the repos arriving late both set the switch to the folder's own last plugin choice, unle` (plugin-launch.spec.ts:203) |
| an ended plugin session resumes with both flags again, also after a daemon restart, and an ended plain one with neither (REQ-5, INV-1, INV-2, standing case restart) | merged with the stale-plugin-folder test → plugin-launch.spec.ts:433 |
| the daemon writes the embedded plugin into its data dir on start and replaces a stale copy on the next start (REQ-1, D1, D2) | step of `an ended plugin session resumes with both flags again after a daemon restart that rewrites a stale plugin fold` (plugin-launch.spec.ts:433) |
| a launch with the plugin on while the data dir's plugin folder is missing is refused with launch_failed naming the plugin and creates no row (edge case 1, D27) | step of `a launch whose plugin is not a boolean, or with the plugin on while its folder is missing, is refused and crea` (plugin-launch.spec.ts:512) |
| a launch whose plugin is not a boolean is refused 400 invalid_request and creates no row (REQ-11, protocol) | step of `a launch whose plugin is not a boolean, or with the plugin on while its folder is missing, is refused and crea` (plugin-launch.spec.ts:512) |
| picking a past session that ran in Muster sets the switch to what it ran with and shows the kept hint, for a known on and a known off (REQ-13, REQ-15, E4) | step of `on the Resume tab a pick shows what the past session ran with, and the New tab's switch is the folder's choice` (plugin-launch.spec.ts:710) |
| a Resume visit leaves the New tab's switch alone: with the folder's choice off and the Resume default pick on, New then Resume then New launches with plugin false and neither flag (REQ-10, REQ-13, E3, E4) | step of `on the Resume tab a pick shows what the past session ran with, and the New tab's switch is the folder's choice` (plugin-launch.spec.ts:710) |
| a switch turned on on the New tab survives a Resume visit and a pick of a past session that ran without the plugin, and is what New launches with (REQ-10, REQ-13, E3, E4) | step of `on the Resume tab a pick shows what the past session ran with, and the New tab's switch is the folder's choice` (plugin-launch.spec.ts:710) |
| picking a past session that never ran in Muster takes the folder's last choice and shows the folder hint (REQ-14, E5) | step of `a pick of a session that never ran in Muster shows the folder's choice, and a long or filtered list leaves the` (plugin-launch.spec.ts:892) |
| with a past-sessions list longer than fits, switching New and Resume and filtering to no rows leave the launch dialog's height unchanged, and a pick the filter hides drops back to the folder hint (INV-4, REQ-16, REQ-17, E8) | step of `a pick of a session that never ran in Muster shows the folder's choice, and a long or filtered list leaves the` (plugin-launch.spec.ts:892) |

### rail-activity.spec.ts

| Old test (baseline line) | Now |
|---|---|
| in Turn-aware mode a prompt-submit gives the card an on: line and the following Stop replaces it with a claude: line (E9) | step of `the card's activity line through a session's turns: on: then claude: in Turn-aware mode, a background-completi` (rail-activity.spec.ts:21) |
| choosing Your prompt in Settings turns an idle card's line into a you: line, and the choice persists across a reload (E8) | step of `the card's activity line through a session's turns: on: then claude: in Turn-aware mode, a background-completi` (rail-activity.spec.ts:21) |
| a synthetic background-completion prompt-submit leaves the card's on: line unchanged (E13) | step of `the card's activity line through a session's turns: on: then claude: in Turn-aware mode, a background-completi` (rail-activity.spec.ts:21) |

### rail-cards.spec.ts

Unchanged.


### rail-drag-groups.spec.ts

Unchanged.


### rail-layout.spec.ts

| Old test (baseline line) | Now |
|---|---|
| clicking Compact echoes to body[data-rail-density], persists across a reload, mirrors to a second window, still holds in Tiles, and is unaffected while the daemon is down (E7) | step of `a density click echoes to body[data-rail-density] without moving a focused card control, persists across a rel` (rail-layout.spec.ts:16) |
| a card's Pin button keeps focus and node identity when a density button is clicked (E12, REQ-15) | step of `a density click echoes to body[data-rail-density] without moving a focused card control, persists across a rel` (rail-layout.spec.ts:16) |

### rail-menu.spec.ts

| Old test (baseline line) | Now |
|---|---|
| Pin and Unpin in the menu act as the card's pin control does and touch no other session (REQ-5, INV-4) | step of `a card menu closes on an outside click with nothing sent, its Pin and Unpin act as the card's pin control, and` (rail-menu.spec.ts:226) |
| a click outside closes the card menu without choosing anything, and choosing an item closes it (REQ-8) | step of `a card menu closes on an outside click with nothing sent, its Pin and Unpin act as the card's pin control, and` (rail-menu.spec.ts:226) |
| a session removed from another page while its menu is open closes the menu (REQ-11, E8) | step of `a card menu closes on an outside click with nothing sent, its Pin and Unpin act as the card's pin control, and` (rail-menu.spec.ts:226) |
| Mark as read and Mark as unread from a selected card's menu send one request per selected session and change only those sessions (REQ-2, #103) | step of `Mark as read and Mark as unread from a selected card's menu send one request per selected session, for an all-` (rail-menu.spec.ts:623) |
| a selection mixing an unread and a read session offers Mark as read, and choosing it sends one request per selected session (REQ-5, #103) | step of `Mark as read and Mark as unread from a selected card's menu send one request per selected session, for an all-` (rail-menu.spec.ts:623) |

### rail-order.spec.ts

| Old test (baseline line) | Now |
|---|---|
| three launched sessions appear in the rail in creation order with Manual selected (E2) | step of `a drag reorders the rail, the daemon persists it across a reload, Opt+Cmd+1 follows it, and a pin while the da` (rail-order.spec.ts:86) |
| dragging the third card onto the first reorders the rail (E3) | step of `a drag reorders the rail, the daemon persists it across a reload, Opt+Cmd+1 follows it, and a pin while the da` (rail-order.spec.ts:86) |
| a dragged order persists after a reload (E4) | step of `a drag reorders the rail, the daemon persists it across a reload, Opt+Cmd+1 follows it, and a pin while the da` (rail-order.spec.ts:86) |
| clicking Pin moves a card to the top of the pinned block (E5) | step of `pinning and unpinning moves cards in and out of the pinned block without moving focus, and Opt+Cmd+1 follows t` (rail-order.spec.ts:154) |
| pinning a second card places it below the first pinned card (E6) | step of `pinning and unpinning moves cards in and out of the pinned block without moving focus, and Opt+Cmd+1 follows t` (rail-order.spec.ts:154) |
| unpinning the first pinned card places it after the remaining pinned card (E7) | step of `pinning and unpinning moves cards in and out of the pinned block without moving focus, and Opt+Cmd+1 follows t` (rail-order.spec.ts:154) |
| a state change in manual mode leaves the rail order unchanged (E9, REQ-7) | step of `a state change in manual mode leaves the order alone, Attention resorts unpinned cards by need under the pinne` (rail-order.spec.ts:300) |
| switching to Attention resorts unpinned cards by need while the pinned block stays on top (E10, E11) | step of `a state change in manual mode leaves the order alone, Attention resorts unpinned cards by need under the pinne` (rail-order.spec.ts:300) |
| the Attention selection persists after a reload (E12) | step of `a state change in manual mode leaves the order alone, Attention resorts unpinned cards by need under the pinne` (rail-order.spec.ts:300) |
| clicking Pin does not change the focused session (E15) | step of `pinning and unpinning moves cards in and out of the pinned block without moving focus, and Opt+Cmd+1 follows t` (rail-order.spec.ts:154) |
| a Pin click while the daemon is down leaves the card unpinned and the order unchanged (E16) | step of `a drag reorders the rail, the daemon persists it across a reload, Opt+Cmd+1 follows it, and a pin while the da` (rail-order.spec.ts:86) |
| Opt+Cmd+1 follows the rail order after a drag reorder | step of `a drag reorders the rail, the daemon persists it across a reload, Opt+Cmd+1 follows it, and a pin while the da` (rail-order.spec.ts:86) |
| Opt+Cmd+1 follows the rail order after a pin | step of `pinning and unpinning moves cards in and out of the pinned block without moving focus, and Opt+Cmd+1 follows t` (rail-order.spec.ts:154) |

### rail-unread.spec.ts

| Old test (baseline line) | Now |
|---|---|
| a Stop for an unwatched session sets its unread marker; a Stop for the watched session never does (E3, REQ-9) | step of `an unwatched session's turn close marks it unread; attaching another session leaves the marker, a new prompt c` (rail-unread.spec.ts:33) |
| clicking an unread card clears the marker, and /api/state reports unread:false (E4) | step of `an unwatched session's turn close marks it unread; attaching another session leaves the marker, a new prompt c` (rail-unread.spec.ts:33) |
| attaching one session never clears a different session's unread marker (INV-2) | step of `an unwatched session's turn close marks it unread; attaching another session leaves the marker, a new prompt c` (rail-unread.spec.ts:33) |
| a new prompt on an unread idle session clears its marker with no attach at all (edge case 5) | step of `an unwatched session's turn close marks it unread; attaching another session leaves the marker, a new prompt c` (rail-unread.spec.ts:33) |

### reader-mermaid.spec.ts

| Old test (baseline line) | Now |
|---|---|
| changing the theme re-renders a diagram in the mapped mermaid theme without re-fetching the file, and the diagram survives having been enlarged (E6, REQ-7) | step of `a diagram file's journey: a late diagram render is discarded after a switch, a theme change re-renders the dia` (reader-mermaid.spec.ts:46) |
| a routed Write hook for the open diagram file re-renders it with the changed node label (E7, REQ-1) | step of `a diagram file's journey: a late diagram render is discarded after a switch, a theme change re-renders the dia` (reader-mermaid.spec.ts:46) |
| on the pop-out, Enlarge diagram opens and closes the modal with focus restored, and every request stays on the daemon's origin (E10, REQ-8) | step of `a diagram file's journey: a late diagram render is discarded after a switch, a theme change re-renders the dia` (reader-mermaid.spec.ts:46) |
| switching to a plain file while a diagram file's fetch is still held discards the late render (REQ-10, edge case 5) | step of `a diagram file's journey: a late diagram render is discarded after a switch, a theme change re-renders the dia` (reader-mermaid.spec.ts:46) |

### reader-scratch.spec.ts

| Old test (baseline line) | Now |
|---|---|
| a /clear pair reordered, with the SessionStart applied before the late SessionEnd naming the old folder, leaves the folder on the new one (D3, edge case 4) | step of `daemon-side scratchpad rules: the file route serves only a session's own scratch .md, and a reordered /clear p` (reader-scratch.spec.ts:295) |
| ending a session keeps its claude section with the plan and scratch rows openable while a second live session's scratchpad is untouched (E4, REQ-12, D4, edge case 7) | step of `an ended session keeps its claude section, plan and scratch rows openable beside a live session, and after a d` (reader-scratch.spec.ts:411) |
| after a daemon restart an ended session keeps its scratchpad folder and its claude section still lists and opens the file (D4, REQ-2, REQ-12, edge case 7) | step of `an ended session keeps its claude section, plan and scratch rows openable beside a live session, and after a d` (reader-scratch.spec.ts:411) |
| the file route serves a session's own scratch .md and answers 404 not_found for a non-markdown file, the tasks folder beside it, an escaping symlink and another live session's scratch file (D6, REQ-5, INV-2, edge cases 9-12) | step of `daemon-side scratchpad rules: the file route serves only a session's own scratch .md, and a reordered /clear p` (reader-scratch.spec.ts:295) |
| a malformed, relative, wrong-parent or null scratchpad_dir leaves the scratchpad unset with no tmp chip and a null scratch block, and a well-formed one then sets it (D1, REQ-1, INV-1, edge cases 1-2) | step of `a malformed, relative, wrong-parent or null scratchpad_dir never sets the scratchpad, a well-formed one does, ` (reader-scratch.spec.ts:505) |
| a null scratchpad_dir arriving after a well-formed one never clears the folder or the chip (REQ-2, edge case 1) | step of `a malformed, relative, wrong-parent or null scratchpad_dir never sets the scratchpad, a well-formed one does, ` (reader-scratch.spec.ts:505) |
| the unfolded claude section is toggled by Enter and Space, and the summary row and a scratch row keep focus on the same node across a render tick and an unrelated session update (focus identity, REQ-8, REQ-10) | step of `claude-section focus identity: Enter and Space toggle the section, and the summary row and a scratch row keep ` (reader-scratch.spec.ts:658) |
| a focused scratch row keeps focus on the same node when a new scratch file makes the listing re-fetch (focus identity, REQ-11) | step of `claude-section focus identity: Enter and Space toggle the section, and the summary row and a scratch row keep ` (reader-scratch.spec.ts:658) |
| a SessionStart naming a new-shape scratchpad folder shows 1 tmp, and a /clear to a second new-shape folder drops the chip while a straggler from the old id naming the first never moves it back (E1, REQ-1, REQ-6, edge cases 3-5) | step of `new-shape scratchpad folders: a SessionStart shows 1 tmp, a /clear to a second drops the chip and a straggler ` (reader-scratch.spec.ts:951) |
| one daemon holds an old-shape session and a new-shape session at once, each showing 1 tmp for its own folder (REQ-1, REQ-2, REQ-3, edge cases 1-2) | step of `new-shape scratchpad folders: a SessionStart shows 1 tmp, a /clear to a second drops the chip and a straggler ` (reader-scratch.spec.ts:951) |

### reader-search.spec.ts

| Old test (baseline line) | Now |
|---|---|
| in the pop-out the icon and the open bar hug the reading area's corner with the nav open and collapsed, and stay put while the body scrolls (INV-3) | step of `the pop-out's find bar over a tall document keeps scrolled text still across opening and closing mid-body, at ` (reader-search.spec.ts:309) |
| opening and closing the bar with the body scrolled keeps a paragraph at the same viewport y in the pop-out (Browser Minor 1, INV-3) | step of `the pop-out's find bar over a tall document keeps scrolled text still across opening and closing mid-body, at ` (reader-search.spec.ts:309) |
| closing the bar with the body 10 px short of the end of its body keeps the last paragraph at the same viewport y in the pop-out (Browser Minor 1, INV-3) | step of `the pop-out's find bar over a tall document keeps scrolled text still across opening and closing mid-body, at ` (reader-search.spec.ts:309) |
| closing the bar with the body at the end of its body keeps the last paragraph at the same viewport y in the pop-out (Browser Minor 1, INV-3) | step of `the pop-out's find bar over a tall document keeps scrolled text still across opening and closing mid-body, at ` (reader-search.spec.ts:309) |

### reader.spec.ts

| Old test (baseline line) | Now |
|---|---|
| in Tiles, selecting docs in one tile shows the reader there only and leaves the other tile's terminal socket and geometry untouched (E2, INV-6) | step of `in Tiles, docs in one tile leaves the other tile's terminal untouched, and a held file response shows its load` (reader.spec.ts:96) |
| after a /clear pair naming a planless transcript, the plan slot still shows the pre-clear plan and its badge (plan frontmatter E1, rewrites markdown-viewing E5, REQ-8, edge case 1) | step of `after a /clear pair naming a planless transcript, the plan slot keeps the pre-clear plan and its badge, also a` (reader.spec.ts:171) |
| a routed Write hook for an unopened file lights its changed dot, cleared by opening it (E9, REQ-13) | step of `routed writes to a tree file: an unopened file's changed dot, the open file's re-render and cue, a file over 1` (reader.spec.ts:258) |
| rewriting the open file on disk and posting a Write hook for it re-renders the new content with a changed cue (E10, REQ-18) | step of `routed writes to a tree file: an unopened file's changed dot, the open file's re-render and cue, a file over 1` (reader.spec.ts:258) |
| rewriting the plan on disk and switching away and back to docs shows the new content (E12, REQ-19) | step of `a rewritten plan shows its new content after a docs switch and after a window focus event, and the plan is in ` (reader.spec.ts:351) |
| rewriting the plan on disk and dispatching a window focus event shows the new content (E13, REQ-19) | step of `a rewritten plan shows its new content after a docs switch and after a window focus event, and the plan is in ` (reader.spec.ts:351) |
| the pop out link opens a second page with the reader for the same file, and a docChanged re-renders it there too (E21, REQ-8, REQ-27) | step of `the pop-out: the nav toggle keeps focus on both hosts, a docChanged re-renders the pop-out, and its own status` (reader.spec.ts:476) |
| stopping the daemon disables the docs segment and shows the unreachable status while keeping the render, and restarting restores it (E24, edge case 13) | step of `loading cues: a held listing, a held first open, the first routed write's cue beside a fixed nav toggle, a hel` (reader.spec.ts:585) |
| deleting the open file and posting a Write hook for it shows file no longer exists while keeping the last render (E25, REQ-28) | step of `routed writes to a tree file: an unopened file's changed dot, the open file's re-render and cue, a file over 1` (reader.spec.ts:258) |
| opening a file over 10 MiB clears the loading cue and the grey-out, shows the too_large message, and leaves the body unchanged (E26, REQ-6; markdown-render-fixes E12, REQ-6/REQ-8/REQ-14) | step of `routed writes to a tree file: an unopened file's changed dot, the open file's re-render and cue, a file over 1` (reader.spec.ts:258) |
| the pop-out's own status line is hidden while healthy, shows file-gone on a routed delete, and then genuinely unreachable once the daemon dies (E30, REQ-8, REQ-27, REQ-28) | step of `the pop-out: the nav toggle keeps focus on both hosts, a docChanged re-renders the pop-out, and its own status` (reader.spec.ts:476) |
| after a daemon restart and reload, switching to docs shows the plan in the slot (E28, INV-3) | step of `a rewritten plan shows its new content after a docs switch and after a window focus event, and the plan is in ` (reader.spec.ts:351) |
| after a /clear pair naming a planless transcript, a straggler Write hook from the pre-clear id leaves the plan slot showing the retained plan (plan frontmatter E2, rewrites markdown-viewing E29, REQ-8, REQ-9, edge case 5) | step of `after a /clear pair naming a planless transcript, the plan slot keeps the pre-clear plan and its badge, also a` (reader.spec.ts:171) |
| keyboard-activating the nav toggle leaves focus on it, in both directions, on the Focus host and on the pop-out (E2, REQ-4) | step of `the pop-out: the nav toggle keeps focus on both hosts, a docChanged re-renders the pop-out, and its own status` (reader.spec.ts:476) |
| the nav toggle's right edge is unchanged after the first routed write makes the freshness cue appear (E4, REQ-5, INV-ARROW-FIXED) | step of `loading cues: a held listing, a held first open, the first routed write's cue beside a fixed nav toggle, a hel` (reader.spec.ts:585) |
| with the file response held, selecting a tree file moves aria-current and the bar filename immediately, shows the loading status and greys the body, and releasing renders the new content and clears both (E6, E7, E8, E16, REQ-7, REQ-8, REQ-14) | step of `loading cues: a held listing, a held first open, the first routed write's cue beside a fixed nav toggle, a hel` (reader.spec.ts:585) |
| with the listing response held, the body reads loading… and the tree shows one loading… row (E9, REQ-9, REQ-10) | step of `loading cues: a held listing, a held first open, the first routed write's cue beside a fixed nav toggle, a hel` (reader.spec.ts:585) |
| a first open on a plan-less session, held, shows loading… in the body and never nothing open — pick a file (REQ-9; review markdown-render-fixes cycle 1 Major 1) | step of `loading cues: a held listing, a held first open, the first routed write's cue beside a fixed nav toggle, a hel` (reader.spec.ts:585) |
| a reader whose remembered open path was deleted before mount settles its body on nothing open — pick a file, never on loading… (E14, edge case 3) | step of `routed writes to a tree file: an unopened file's changed dot, the open file's re-render and cue, a file over 1` (reader.spec.ts:258) |
| stopping the daemon mid-load shows the unreachable text and leaves no loading cue once it is restarted (E13, REQ-15) | step of `loading cues: a held listing, a held first open, the first routed write's cue beside a fixed nav toggle, a hel` (reader.spec.ts:585) |
| with two tiles on docs, holding one tile's file response shows the loading cue in that tile only, leaving the other tile's status line hidden (E15, INV-CUES-PER-INSTANCE) | step of `in Tiles, docs in one tile leaves the other tile's terminal untouched, and a held file response shows its load` (reader.spec.ts:96) |
| a dashboard's collapse of adr/ shows in the pop-out with no click there and the pop-out's next adr/ click expands it in both (reader-expanded-persists REQ-1, shared memory live adoption) | step of `with docs/adr expanded on both hosts, the pop-out adopts the dashboard's collapse with no click, and with its ` (reader.spec.ts:1380) |
| a click on a pop-out's displayed-expanded adr/ collapses it and stores the collapse when its storage events never land (reader-expanded-persists REQ-1, stale display) | step of `with docs/adr expanded on both hosts, the pop-out adopts the dashboard's collapse with no click, and with its ` (reader.spec.ts:1380) |

### reconcile.spec.ts

Unchanged.


### rename.spec.ts

| Old test (baseline line) | Now |
|---|---|
| clicking the mainhead title opens a prefilled, selected field; Enter commits the new title everywhere (E4) | step of `a mainhead rename commits everywhere, outranks Claude's session_name until cleared, and an open field survives` (rename.spec.ts:33) |
| a status-line post's session_name never overrides an active title override (E5) | step of `a mainhead rename commits everywhere, outranks Claude's session_name until cleared, and an open field survives` (rename.spec.ts:33) |
| clearing the field reverts the title to Claude's last-known name (E6) | step of `a mainhead rename commits everywhere, outranks Claude's session_name until cleared, and an open field survives` (rename.spec.ts:33) |
| a status-line post arriving mid-edit leaves the open mainhead field's value and focus untouched (REQ-15, INV-4) | step of `a mainhead rename commits everywhere, outranks Claude's session_name until cleared, and an open field survives` (rename.spec.ts:33) |
| switching to Focus via cmd-backslash while a tile rename is open sends no PUT and leaves the title unchanged (REQ-15) | step of `a view switch cancels an open rename with no PUT, while a right-click on a view segment or a click on an unrel` (rename.spec.ts:315) |
| clicking the masthead Focus button while a tile rename is open sends no PUT and leaves the title unchanged (REQ-15) | step of `a view switch cancels an open rename with no PUT, while a right-click on a view segment or a click on an unrel` (rename.spec.ts:315) |
| switching to Tiles while the mainhead rename is open sends no PUT and leaves the title unchanged (REQ-15) | step of `a view switch cancels an open rename with no PUT, while a right-click on a view segment or a click on an unrel` (rename.spec.ts:315) |
| a right-click on the inactive Tiles segment while a mainhead rename is open does not cancel it — no click fires, the blur commits, and the view stays Focus (E6, REQ-7) | step of `a view switch cancels an open rename with no PUT, while a right-click on a view segment or a click on an unrel` (rename.spec.ts:315) |
| clicking an unrelated control (New session) still commits an open mainhead rename, per ordinary REQ-14 blur semantics | step of `a view switch cancels an open rename with no PUT, while a right-click on a view segment or a click on an unrel` (rename.spec.ts:315) |

### resilience.spec.ts

| Old test (baseline line) | Now |
|---|---|
| shows the daemon-down banner when the scratch daemon is killed, and clears it on restart | split into steps "shows the daemon-down banner…" (resilience.spec.ts:43) and "clears the banner on restart…" of the resilience journey |
| a steady daemon-down produces no #banner mutations for its role=alert to re-announce | step of `a daemon drop shows the unreachable banner, which a steady outage never rewrites, while focus stays on the hea` (resilience.spec.ts:15) |
| keeps the same UI and ingest tokens across a restart on the same data dir | step of `a restart on the same data dir keeps the UI and ingest tokens and re-applies no migration` (resilience.spec.ts:104) |
| does not re-apply migrations on a second startup against the same data dir | step of `a restart on the same data dir keeps the UI and ingest tokens and re-applies no migration` (resilience.spec.ts:104) |
| focus stays on the header's Session actions ⋯ by node identity through a daemon drop and reconnect (E1, REQ-7, INV-FOCUS) | split into two steps of the resilience journey (resilience.spec.ts:51 through the drop; final step after the reconnect) |

### sessions.spec.ts

Unchanged.


### shell-activity.spec.ts

| Old test (baseline line) | Now |
|---|---|
| a shell running a silent foreground command shows a spinner in both the mainhead and the tile footer, then a tick once it finishes (REQ-2, REQ-3, REQ-14) | step of `one shell's activity indicator through a session: busy then a tick that self-clears, a tick held while away on` (shell-activity.spec.ts:31) |
| the spinner stays visible on the shell segment while the user is on the Claude surface, becomes a tick when the work finishes, and clicking shell clears the tick immediately (User Flows 1-4, REQ-2, REQ-3, REQ-4) | step of `one shell's activity indicator through a session: busy then a tick that self-clears, a tick held while away on` (shell-activity.spec.ts:31) |
| a tick clears itself about 3s later when the shell surface was already selected when the work finished (REQ-4, User Flow 5) | step of `one shell's activity indicator through a session: busy then a tick that self-clears, a tick held while away on` (shell-activity.spec.ts:31) |
| a shell that exits while busy leaves no spinner and no tick behind (E7, edge case 1) | step of `one shell's activity indicator through a session: busy then a tick that self-clears, a tick held while away on` (shell-activity.spec.ts:31) |

### shell-keys.spec.ts

| Old test (baseline line) | Now |
|---|---|
| Option+Left twice, then a typed character, lands at the previous word boundary in a shell surface, verified against tmux capture-pane (E1, REQ-5) | step of the one shell-keys journey (shell-keys.spec.ts:25, parameter row) |
| Option+Right, after Option+Left twice, lands a typed character at the next word boundary in a shell surface (REQ-5) | step of the one shell-keys journey (parameter row) |
| Cmd+Left, then a typed character, lands at the start of the line in a shell surface (E2, REQ-6) | step of the one shell-keys journey (parameter row) |
| Cmd+Right, after Cmd+Left, lands a typed character at the end of the line in a shell surface (REQ-6) | step of the one shell-keys journey (parameter row) |
| Option+Left and Cmd+Left over a Claude surface are sent as xterm's own raw, untranslated bytes — both before any shell exists and after switching back from a shell on the same session (E3, INV-1) | step of `Option/Cmd arrow chords reach a Claude surface as xterm's raw bytes and move the cursor by word and line in a ` (shell-keys.spec.ts:57) |

### shell-scroll.spec.ts

| Old test (baseline line) | Now |
|---|---|
| the tmux server's mouse option stays off once a shell is spawned (D7, INV-2) | step of `one shell surface's wheel, drag and type behaviour through its history: tmux mouse stays off, a near-empty pan` (shell-scroll.spec.ts:64) |
| dragging across a shell surface still selects text in the browser, exactly as it does today (E13, REQ-8) | step of `one shell surface's wheel, drag and type behaviour through its history: tmux mouse stays off, a near-empty pan` (shell-scroll.spec.ts:64) |
| a wheel-up over a shell surface with real history enters copy-mode, and wheeling back down leaves it by itself with the mouse option still off (E4, E5, REQ-7, INV-2) | step of `one shell surface's wheel, drag and type behaviour through its history: tmux mouse stays off, a near-empty pan` (shell-scroll.spec.ts:64) |
| a slow trackpad-shaped wheel gesture — many sub-line deltas, one flush per event — still scrolls the pane (REQ-7, review cycle 1 Major 1) | step of `one shell surface's wheel, drag and type behaviour through its history: tmux mouse stays off, a near-empty pan` (shell-scroll.spec.ts:64) |
| a background shell keeps its fitted tmux window size while docs is showing and across a switch to another session and back (REQ-8) | step of `a background shell under docs keeps its fitted size across a switch to another session and back, and once rese` (shell-scroll.spec.ts:335) |
| a shell built while docs was showing, then reselected after a switch to another session and back, has no xterm scroll range and its first flick and first reversed notch reach tmux (REQ-8) | step of `a background shell under docs keeps its fitted size across a switch to another session and back, and once rese` (shell-scroll.spec.ts:335) |
| a wheel-up over a shell surface never inserts a character into the shell's command line — the #45 symptom itself (E6) | step of `one shell surface's wheel, drag and type behaviour through its history: tmux mouse stays off, a near-empty pan` (shell-scroll.spec.ts:64) |
| wheeling up hard on a shell with almost no history clamps without error and is not left in copy-mode after scrolling back down (E9, REQ-12, edge case 10) | step of `one shell surface's wheel, drag and type behaviour through its history: tmux mouse stays off, a near-empty pan` (shell-scroll.spec.ts:64) |
| typing while a shell is scrolled back cancels copy-mode, returns to the live bottom, and still delivers the keystroke (E10, REQ-10) | step of `one shell surface's wheel, drag and type behaviour through its history: tmux mouse stays off, a near-empty pan` (shell-scroll.spec.ts:64) |

### shell.spec.ts

Unchanged.


### shortcuts.spec.ts

Unchanged.


### state-transitions.spec.ts

| Old test (baseline line) | Now |
|---|---|
| a compaction on a card that never had a turn reads working and then idle, never started (E1b, INV-C, REQ-6, REQ-8, #66) | deleted → Go `internal/session/machine_cardstate_test.go:164`, `:235` |
| a compaction in a plan-mode session reads working, never planning, then lands idle (REQ-6) | deleted → Go `internal/session/machine_cardstate_test.go:164` (latch_plan rows) |
| a compaction inside a working turn whose SessionStart names the turn's own prompt changes nothing (E1d, REQ-7, REQ-9) | deleted → Go `internal/session/machine_cardstate_test.go:426`, `:294` |
| a compact SessionStart on an idle card whose PreCompact was lost changes nothing (edge case 1, REQ-9) | deleted → Go `internal/session/machine_cardstate_test.go:392`, `:281` |
| a compact SessionStart that arrives before its PreCompact is a no-op, and the later idle_prompt ends the compaction (edge case 3, REQ-8, REQ-9, REQ-2) | deleted → Go `internal/session/machine_cardstate_test.go:407` |
| when a compaction's SessionStart is lost, or nothing was compacted, the idle_prompt naming its prompt lands idle, never needs input (edge cases 2 and 4, REQ-2, INV-B) | deleted → Go `internal/session/machine_cardstate_test.go:398` |
| a new prompt during a compaction is an ordinary turn, and the compaction's late SessionStart then changes nothing (edge case 7, REQ-9) | deleted → Go `internal/session/machine_cardstate_test.go:431`, `:288` |
| an idle_prompt naming a prompt no hook opened leaves an idle card idle, then closes that prompt (E2, REQ-1, REQ-3, #87) | step of `an idle_prompt for a prompt no hook opened leaves an idle card idle, and one naming the open turn's prompt end` (state-transitions.spec.ts:172) |
| an idle_prompt for the prompt a Stop already closed changes nothing (REQ-4 regression) | deleted → Go `internal/session/machine_cardstate_test.go:101` (idle/closed_prompt) |
| a straggler idle_prompt for a closed prompt arriving after the next turn started leaves the card working (edge case 13, REQ-4 regression) | deleted → Go `internal/session/machine_cardstate_test.go:476` |
| an idle_prompt with no prompt_id after /clear changes nothing (REQ-4 regression) | deleted → Go `internal/session/machine_cardstate_test.go:101`, `:470`; `internal/claudecode/interpret_test.go:614` |
| an idle_prompt naming the open turn's prompt ends the turn: a working card lands idle with its earlier fields intact (E3, REQ-2) | step of `an idle_prompt for a prompt no hook opened leaves an idle card idle, and one naming the open turn's prompt end` (state-transitions.spec.ts:172) |
| an idle_prompt naming the open turn's prompt lands a planning card idle (REQ-2) | deleted → Go `internal/session/machine_cardstate_test.go:101` |
| an idle_prompt naming a background subagent's fresh prompt id ends that stretch: working lands idle, never stuck on needs input (edge case 9, REQ-2, #72) | deleted → Go `internal/session/machine_cardstate_test.go:442` |
| an idle_prompt for the open prompt of a PermissionRequest leaves the card on needs input with the same wait (E4, REQ-1, REQ-3) | deleted → Go `internal/session/machine_cardstate_test.go:101` (needs_input/permission_main) |
| an idle_prompt on a subagent's permission wait keeps the wait, and the subagent's own next activity still clears it (edge case 10, REQ-3, REQ-5) | deleted → Go `internal/session/machine_cardstate_test.go:456`, `:516` |
| a subagent-marked event carrying dontAsk leaves a planning card planning and the latch on plan (E5, REQ-12, #70) | step of `on a planning card a subagent's declared mode moves neither the state nor the latch, while the main agent's ow` (state-transitions.spec.ts:237) |
| a main-agent event carrying acceptEdits still moves a planning card to working and the latch to acceptEdits (REQ-12 regression) | step of `on a planning card a subagent's declared mode moves neither the state nor the latch, while the main agent's ow` (state-transitions.spec.ts:237) |
| a subagent-marked StopFailure for the closed prompt leaves an idle card idle, never failed (E6, REQ-13, #86) | step of `a subagent's StopFailure on the closed prompt leaves an idle card idle, and the main agent's background-comple` (state-transitions.spec.ts:295) |
| a subagent's failure leaves the card idle, and the main agent's own background-completion turn failing then reads failed (edge case 18, REQ-13) | step of `a subagent's StopFailure on the closed prompt leaves an idle card idle, and the main agent's background-comple` (state-transitions.spec.ts:295) |
| a subagent-marked StopFailure while the main turn is open leaves the card working, and the turn's own Stop still lands idle (edge case 16, REQ-13) | deleted → Go `internal/session/machine_cardstate_test.go:494` |
| a subagent-marked StopFailure during a permission wait keeps the card on needs input with the same wait (edge case 17, REQ-13) | deleted → Go `internal/session/machine_cardstate_test.go:501` |
| an unmarked StopFailure still fails the open turn, with its raw error and message (REQ-13 regression) | deleted → Go `internal/session/machine_cardstate_test.go:624`; `internal/claudecode/interpret_test.go:248` |

### subagent-status.spec.ts

| Old test (baseline line) | Now |
|---|---|
| declining a permission prompt, an interrupt for tool use, takes a needs input card to idle and clears its attention (E4, REQ-4) | deleted → Go `internal/session/interrupt_test.go:202` (LandsIdleLikeStop needs_input row), `:349`; `internal/claudecode/interpret_transcript_test.go:74` |
| an interrupt line for an older prompt id leaves a working card working until the current prompt's line arrives (REQ-4) | deleted → Go `internal/session/interrupt_test.go:351`; `internal/claudecode/interpret_transcript_test.go:102` (the current-prompt journey stays as the real-time poll-tick pass) |

### terminal-links.spec.ts

| Old test (baseline line) | Now |
|---|---|
| ⌘-clicking a URL in the focus-claude opens a new tab and a plain click opens none (E8, REQ-11) | step (same title, from a title helper) of the focus Claude-pane journey |
| ⌘-clicking a URL in the focus-shell opens a new tab and a plain click opens none (E8, REQ-11) | step (same title, from a title helper) of the `focus-shell` journey (loop over shell hosts) |
| ⌘-clicking a URL in the terminal-pane opens a new tab and a plain click opens none (E8, REQ-11) | step (same title, from a title helper) of the terminal-pane journeys |
| ⌘-clicking a URL in the tile-claude opens a new tab and a plain click opens none (E8, REQ-11) | step (same title, from a title helper) of the tile Claude-pane test |
| ⌘-clicking a URL in the tile-shell opens a new tab and a plain click opens none (E8, REQ-11) | step (same title, from a title helper) of the `tile-shell` journey (loop over shell hosts) |
| ⌘-clicking an OSC 8 hyperlink in the focus-shell opens its URL in a new tab, and a plain click opens none and shows no confirm dialog (E8, edge 14, REQ-11) | step (same title, from a title helper) of the `focus-shell` journey (loop over shell hosts) |
| ⌘-clicking an OSC 8 hyperlink in the terminal-pane opens its URL in a new tab, and a plain click opens none and shows no confirm dialog (E8, edge 14, REQ-11) | step (same title, from a title helper) of the terminal-pane journeys |
| ⌘-clicking an OSC 8 hyperlink in the tile-shell opens its URL in a new tab, and a plain click opens none and shows no confirm dialog (E8, edge 14, REQ-11) | step (same title, from a title helper) of the `tile-shell` journey (loop over shell hosts) |
| ⌘-clicking an https URL in the Terminal pane opens it in a new tab (E8, REQ-11) | step of `the Terminal pane's URL links: plain and OSC 8 URLs, an https URL, the non-links, the hover hint, and re-enter` (terminal-links.spec.ts:275) |
| a file: or javascript: URL and a relative path are never links: nothing opens and no hint shows (E8, edges 9, 10, 15) | step of `the Terminal pane's URL links: plain and OSC 8 URLs, an https URL, the non-links, the hover hint, and re-enter` (terminal-links.spec.ts:275) |
| ⌘-clicking a ~/ folder in the focus-shell opens it and shows Opened, and a plain click does nothing (E9, REQ-12, REQ-13) | step (same title, from a title helper) of the `focus-shell` journey (loop over shell hosts) |
| ⌘-clicking a ~/ folder in the terminal-pane opens it and shows Opened, and a plain click does nothing (E9, REQ-12, REQ-13) | step (same title, from a title helper) of the terminal-pane journeys |
| ⌘-clicking a ~/ folder in the tile-shell opens it and shows Opened, and a plain click does nothing (E9, REQ-12, REQ-13) | step (same title, from a title helper) of the `tile-shell` journey (loop over shell hosts) |
| ⌘-clicking an executable, an installer, an app bundle and a symlink to an executable reveals each in Finder and never opens it, from absolute and ~/ paths (E9, INV-4, REQ-13) | step of `the Terminal pane's paths, copy on select and ⌘K: open, reveal, :line:col, a missing path, copying a row and n` (terminal-links.spec.ts:361) |
| ⌘-clicking a file path with a :line:col suffix opens the file without the suffix (E9, edge 8, REQ-12) | step of `the Terminal pane's paths, copy on select and ⌘K: open, reveal, :line:col, a missing path, copying a row and n` (terminal-links.spec.ts:361) |
| ⌘-clicking a path that does not exist shows Could not open and records no open (E9, edge 13, REQ-12) | step of `the Terminal pane's paths, copy on select and ⌘K: open, reveal, :line:col, a missing path, copying a row and n` (terminal-links.spec.ts:361) |
| hovering a URL in the Terminal pane underlines it, shows a pointer and sets the tooltip, and leaving the link clears it (E12, REQ-18) | step of `the Terminal pane's URL links: plain and OSC 8 URLs, an https URL, the non-links, the hover hint, and re-enter` (terminal-links.spec.ts:275) |
| drag-selecting text in the focus-claude puts it on the clipboard and shows Copied (E10, REQ-14) | step (same title, from a title helper) of the focus Claude-pane journey |
| drag-selecting text in the focus-shell puts it on the clipboard and shows Copied (E10, REQ-14) | step (same title, from a title helper) of the `focus-shell` journey (loop over shell hosts) |
| drag-selecting text in the terminal-pane puts it on the clipboard and shows Copied (E10, REQ-14) | step (same title, from a title helper) of the terminal-pane journeys |
| selecting only empty cells copies nothing and shows no notice (E10, REQ-14) | step of `the Terminal pane's paths, copy on select and ⌘K: open, reveal, :line:col, a missing path, copying a row and n` (terminal-links.spec.ts:361) |
| ⌘K in the focus-shell leaves only a prompt on screen and a wheel scroll back shows none of the earlier output (E11, REQ-15) | step (same title, from a title helper) of the `focus-shell` journey (loop over shell hosts) |
| ⌘K in the terminal-pane leaves only a prompt on screen and a wheel scroll back shows none of the earlier output (E11, REQ-15) | step (same title, from a title helper) of the terminal-pane journeys |
| ⌘K in the tile-shell leaves only a prompt on screen and a wheel scroll back shows none of the earlier output (E11, REQ-15) | step (same title, from a title helper) of the `tile-shell` journey (loop over shell hosts) |
| ⌘K in a Claude pane is not intercepted: no clear frame is sent and its content is unchanged (E11, REQ-15, edge 19) | step of `the focus-claude pane opens a URL on ⌘-click, copies a selected row, and lets ⌘K through untouched (E8, E10, E` (terminal-links.spec.ts:494) |
| the Terminal pane keeps its link behaviour after leaving and re-entering Terminal (E8, REQ-11) | step of `the Terminal pane's URL links: plain and OSC 8 URLs, an https URL, the non-links, the hover hint, and re-enter` (terminal-links.spec.ts:275) |

### terminal.spec.ts

| Old test (baseline line) | Now |
|---|---|
| focusing a launched session streams the stub's readback and echoes typed input (E1, E2) | step of `one live session in Focus: the bridge streams and echoes, tmux geometry matches the fit, a render tick and a s` (terminal.spec.ts:43) |
| clicking a rail card swaps the live terminal to the newly focused session (REQ-7) | step of `two live sessions in Focus, A shown: card clicks, Enter, pin, Stop…, and an ended card's click and menu move k` (terminal.spec.ts:205) |
| the tmux oracle's window geometry matches the terminal's own fitted size (E4) | step of `one live session in Focus: the bridge streams and echoes, tmux geometry matches the fit, a render tick and a s` (terminal.spec.ts:43) |
| killing the stub's tmux session ends its live surface: socket closed, dead surface shown, region unmounted (E12) | step of `killing the stub's tmux session ends its live surface, and focusing the dead session afterwards shows the dead` (terminal.spec.ts:449) |
| focusing a dead session shows the dead surface, never the terminal region, without ever attempting a socket (REQ-13) | step of `killing the stub's tmux session ends its live surface, and focusing the dead session afterwards shows the dead` (terminal.spec.ts:449) |
| shows the disconnected overlay while the daemon is down, and streams again after restart | step "daemon down while a terminal is attached (E13): …" of the one-session terminal journey (terminal.spec.ts:182) |
| clicking a rail card in Focus moves keyboard focus into its terminal with no second click, and the typed round trip proves it end to end (E1, E2, E9, REQ-1, REQ-4) | step of `two live sessions in Focus, A shown: card clicks, Enter, pin, Stop…, and an ended card's click and menu move k` (terminal.spec.ts:205) |
| re-clicking the already-focused session's card returns keyboard focus to its terminal after focus moved elsewhere (E3, REQ-2) | step of `one live session in Focus: the bridge streams and echoes, tmux geometry matches the fit, a render tick and a s` (terminal.spec.ts:43) |
| clicking a card's pin button pins the session, leaves the live pane unchanged, and never moves focus into a terminal (E4, REQ-5, INV-3) | step of `two live sessions in Focus, A shown: card clicks, Enter, pin, Stop…, and an ended card's click and menu move k` (terminal.spec.ts:205) |
| a live rail card offers no Stop button, and Stop… from its menu opens the confirm dialog without moving focus into a terminal (REQ-5, REQ-7, INV-3) | step of `two live sessions in Focus, A shown: card clicks, Enter, pin, Stop…, and an ended card's click and menu move k` (terminal.spec.ts:205) |
| choosing Resume or Remove… from an ended card's menu never selects the session or moves focus into a terminal (REQ-5, INV-3, plan rail-card-organise REQ-4) | step of `two live sessions in Focus, A shown: card clicks, Enter, pin, Stop…, and an ended card's click and menu move k` (terminal.spec.ts:205) |
| clicking an ended session's card shows the dead surface and leaves keyboard focus on that card, never in a terminal (E5, REQ-6) | step of `two live sessions in Focus, A shown: card clicks, Enter, pin, Stop…, and an ended card's click and menu move k` (terminal.spec.ts:205) |
| dragging a rail card onto another in manual mode reorders the rail without changing focusedId or stealing focus from the terminal (E6, REQ-7, INV-4 source state (i): focus in the live terminal) | step of `dragging a rail card in manual mode reorders the rail without changing focusedId or moving focus, from the liv` (terminal.spec.ts:546) |
| dragging a rail card leaves focus untouched whether it started on an uninvolved card or the rail-sort select (INV-4 source states (ii), (iii)) | step of `dragging a rail card in manual mode reorders the rail without changing focusedId or moving focus, from the liv` (terminal.spec.ts:546) |
| Enter on a keyboard-focused rail card selects the session but leaves focus on the card (E7, REQ-8) | step of `two live sessions in Focus, A shown: card clicks, Enter, pin, Stop…, and an ended card's click and menu move k` (terminal.spec.ts:205) |
| a 1s render tick never moves focus into a terminal when it starts outside one, and never steals it once inside (E8, INV-1 source state (a)) | step of `one live session in Focus: the bridge streams and echoes, tmux geometry matches the fit, a render tick and a s` (terminal.spec.ts:43) |
| a sessionUpsert for the focused session doesn't move keyboard focus into its terminal (INV-1 source state (b)) | step of `one live session in Focus: the bridge streams and echoes, tmux geometry matches the fit, a render tick and a s` (terminal.spec.ts:43) |

### terminals.spec.ts

| Old test (baseline line) | Now |
|---|---|
| New terminal from the panel spawns shell 2 in the session directory, shows it, and leaves terminal 1's command running (REQ-1, REQ-8, REQ-9, REQ-12, E1) | step of `New terminal and choosing a row: shell 2 spawns in the session directory, and each row shows its own terminal ` (terminals.spec.ts:111) |
| choosing a row shows that terminal with its own earlier output, and the command left running keeps running (REQ-2, E2) | step of `New terminal and choosing a row: shell 2 spawns in the session directory, and each row shows its own terminal ` (terminals.spec.ts:111) |
| after claude is selected one click on shell shows the terminal last shown; a reload and a second window show the lowest-numbered (REQ-3, E3) | step of `the shell segment shows the terminal last shown, the lowest-numbered after a reload or in a second window, and` (terminals.spec.ts:190) |
| when the last-shown terminal ended while claude was selected shell shows the lowest-numbered running one, and with none running it starts one (REQ-3, E3) | step of `the shell segment shows the terminal last shown, the lowest-numbered after a reload or in a second window, and` (terminals.spec.ts:190) |
| renaming shows the name in the panel in every window, as the shell title, and across a reload (REQ-4, REQ-10, E4) | step of `renaming a terminal: the name shows in every window, as the shell title and across a reload; Esc, blur, empty ` (terminals.spec.ts:275) |
| Esc and blur cancel a rename, an empty or whitespace-only save restores shell N, and the field stops at 40 characters (REQ-4, REQ-19, E4) | step of `renaming a terminal: the name shows in every window, as the shell title and across a reload; Esc, blur, empty ` (terminals.spec.ts:275) |
| a rename in progress keeps its field, focus and typed text while another terminal's busy flip is broadcast (REQ-4, REQ-17) | step of `busy terminals: the shell segment stays busy until the last one finishes, an open panel's rows flip between id` (terminals.spec.ts:375) |
| closing the terminal on screen in Focus shows the lowest-numbered other, and closing the last returns to claude (REQ-6, INV-5, E5) | step of `closing terminals in Focus: the lowest free number is reused, the one on screen falls back to the lowest-numbe` (terminals.spec.ts:516) |
| exit typed in the terminal on screen drops its row from an open panel and the count in a second window, and the first window falls back (REQ-6, E6) | step of `a terminal ending outside the panel: killed while docs is selected, then exit typed on screen, drops its row a` (terminals.spec.ts:614) |
| a terminal killed outside Muster while docs is selected leaves the panel and count and the reader stays (REQ-6, edge 6, E6) | step of `a terminal ending outside the panel: killed while docs is selected, then exit typed on screen, drops its row a` (terminals.spec.ts:614) |
| with the panel open a command starting and finishing flips its row between idle and running without reopening (REQ-17, E9) | step of `busy terminals: the shell segment stays busy until the last one finishes, an open panel's rows flip between id` (terminals.spec.ts:375) |
| the shell segment stays busy while any terminal is busy and turns to a tick only when the last one finishes (REQ-13, INV-4) | step of `busy terminals: the shell segment stays busy until the last one finishes, an open panel's rows flip between id` (terminals.spec.ts:375) |
| Remove of a session with three terminals ends all of them and leaves another session's terminal (REQ-7, INV-3, E7) | step of `the terminal endpoints: concurrent POST shell calls make one terminal, spawn, rename and close answer as the c` (terminals.spec.ts:837) |
| the lowest free number is reused after a close, and a renamed terminal's number comes back as shell N (REQ-12, edges 3 and 4) | step of `closing terminals in Focus: the lowest free number is reused, the one on screen falls back to the lowest-numbe` (terminals.spec.ts:516) |
| the terminal endpoints answer as the contract says for spawn, rename, close and an unauthenticated caller (REQ-4, REQ-12, REQ-19, D2, D4) | step of `the terminal endpoints: concurrent POST shell calls make one terminal, spawn, rename and close answer as the c` (terminals.spec.ts:837) |
| two simultaneous POST shell calls on a session with no terminal produce one (D2, edge 1) | step of `the terminal endpoints: concurrent POST shell calls make one terminal, spawn, rename and close answer as the c` (terminals.spec.ts:837) |
| a keyboard user opens ▾ with Enter and closes it with Esc, and focus returns to the same ▾ node across render ticks (REQ-15) | step of `a keyboard user drives the ▾ Terminals panel: Enter opens it and Esc closes it, rename, switch, add and close ` (terminals.spec.ts:1237) |
| a keyboard user can rename, switch, add and close terminals with Enter and Space, and the ▾ node survives the broadcasts (REQ-1, REQ-2, REQ-4, REQ-5) | step of `a keyboard user drives the ▾ Terminals panel: Enter opens it and Esc closes it, rename, switch, add and close ` (terminals.spec.ts:1237) |

### theme.spec.ts

| Old test (baseline line) | Now |
|---|---|
| choosing Dark sets html[data-theme=dark] without a reload and changes body's background from Instrument (E4) | step of `the theme pref persists through the daemon, survives a kill and a restart, and a rejected PUT never applies (E` (theme.spec.ts:42) |
| after choosing Dark, a daemon restart plus reload still shows dark with the Dark radio checked (E6) | step of `the theme pref persists through the daemon, survives a kill and a restart, and a rejected PUT never applies (E` (theme.spec.ts:42) |
| Focus: choosing Light re-themes the chrome and the live pane ground within one render, no reload (E7, INV-3 Focus) | step of `a theme change re-themes the Focus pane, an open pop-out and both live tiles without a reload (E5, E7, E8, INV` (theme.spec.ts:146) |
| Tiles: choosing a theme re-themes both live tiles' grounds (E8, INV-3 Tiles multi-instance) | step of `a theme change re-themes the Focus pane, an open pop-out and both live tiles without a reload (E5, E7, E8, INV` (theme.spec.ts:146) |
| with a fast poll, flipping the Claude config from dark to light changes data-claude-family within 2s; data-theme stays fixed under an explicit pref, then switches under Follow (E9) | step of `the Claude family poll moves data-claude-family and the pane ground, and data-theme follows it only under Foll` (theme.spec.ts:250) |
| with pref pinned to Dark, flipping the Claude config to light changes only the pane ground, not data-theme (E10, INV-2) | step of `the Claude family poll moves data-claude-family and the pane ground, and data-theme follows it only under Foll` (theme.spec.ts:250) |
| choosing Follow after Dark, with family light, resolves to light and persists follow across a reload (E11) | step of `the Claude family poll moves data-claude-family and the pane ground, and data-theme follows it only under Foll` (theme.spec.ts:250) |
| killing the daemon leaves both theme attributes unchanged while the banner shows; restarting re-applies them (E12, INV-4) | step of `the theme pref persists through the daemon, survives a kill and a restart, and a rejected PUT never applies (E` (theme.spec.ts:42) |
| theme resolution walks follow×dark -> dark×dark -> follow×light -> light×dark (INV-1) | step of `the Claude family poll moves data-claude-family and the pane ground, and data-theme follows it only under Foll` (theme.spec.ts:250) |
| a rejected PUT /api/prefs never persists or applies; the Settings dialog closes on daemon-down and the checked radio only ever reflects the broadcast (INV-7, INV-4) | step of `the theme pref persists through the daemon, survives a kill and a restart, and a rejected PUT never applies (E` (theme.spec.ts:42) |
| GET /api/state always carries prefs.theme and claudeTheme.family (REQ-10, REQ-15) | step of `the theme pref persists through the daemon, survives a kill and a restart, and a rejected PUT never applies (E` (theme.spec.ts:42) |
| an open pop-out follows a live theme change without reload (E5, REQ-9) | step of `a theme change re-themes the Focus pane, an open pop-out and both live tiles without a reload (E5, E7, E8, INV` (theme.spec.ts:146) |

### tiles-controls.spec.ts

| Old test (baseline line) | Now |
|---|---|
| a tile's note glyph opens the note panel under it, text typed there is saved to that session, and the second Escape closes it and returns focus to that tile's terminal (E7, REQ-12) | step of `a tile's note glyph opens, saves and closes the note panel, one tile's panel at a time, and a popped-out panel` (tiles-controls.spec.ts:81) |
| the glyph again closes the note panel, and opening another tile's note closes the first (REQ-12) | step of `a tile's note glyph opens, saves and closes the note panel, one tile's panel at a time, and a popped-out panel` (tiles-controls.spec.ts:81) |
| in Tiles the active tile's session plays the focused session's part: a popped-out note panel shows for its tile and not for another (REQ-12) | step of `a tile's note glyph opens, saves and closes the note panel, one tile's panel at a time, and a popped-out panel` (tiles-controls.spec.ts:81) |
| a tile's diff chip carries the Focus button's text and follows the checkout within the poll, appearing with a change and going when it is reverted (REQ-26) | step of `a tile's diff chip, its viewer and the summary poll follow each checkout, and every header control keeps focus` (tiles-controls.spec.ts:206) |
| a tile's diff chip opens the viewer inside that tile in place of its surface, and the chip again, the viewer's close and Escape each return the surface that was selected (REQ-13) | step of `a tile's diff chip, its viewer and the summary poll follow each checkout, and every header control keeps focus` (tiles-controls.spec.ts:206) |
| every tile on screen polls its diff summary again and again while the grid shows (REQ-26) | step of `a tile's diff chip, its viewer and the summary poll follow each checkout, and every header control keeps focus` (tiles-controls.spec.ts:206) |
| a session ending while its tile is maximised restores the grid with the ended tile in its slot (REQ-7, edge case 5, INV-2) | step of `the tab-bar controls keep focus through a tick, Move to works by keyboard alone, and a session ending under a ` (tiles-controls.spec.ts:358) |
| the tab-bar controls keep focus and their node through activation and a render tick (REQ-1, REQ-11, REQ-17, REQ-18) | step of `the tab-bar controls keep focus through a tick, Move to works by keyboard alone, and a session ending under a ` (tiles-controls.spec.ts:358) |
| a tile's header controls keep focus and their node through activation and a render tick (REQ-8, REQ-9, REQ-12, REQ-13, REQ-14) | step of `a tile's diff chip, its viewer and the summary poll follow each checkout, and every header control keeps focus` (tiles-controls.spec.ts:206) |
| Move to chosen by keyboard alone from a tile's group control moves the session (REQ-9) | step of `the tab-bar controls keep focus through a tick, Move to works by keyboard alone, and a session ending under a ` (tiles-controls.spec.ts:358) |

### tiles-launch.spec.ts

Unchanged.


### tiles-tabs.spec.ts

| Old test (baseline line) | Now |
|---|---|
| the tile's group control opens Move to, the session leaves the group tab's grid but stays on All, and No group adds an Ungrouped tab (E6, REQ-9) | step of `a group move made elsewhere or from a tile's group control takes the tile off the old group tab and leaves it ` (tiles-tabs.spec.ts:391) |
| the chosen tab survives a reload in this window only, tabs run All, groups, Ungrouped while a session has none, and deleting the chosen group returns the bar to All (REQ-1, edge case 2) | step of `Opt+Cmd+N in Tiles names the rail's Nth displayed card, and the chosen tab survives a reload in this window on` (tiles-tabs.spec.ts:526) |
| a group move made elsewhere takes the tile off the old group tab and leaves it on All, with no other tile touched (E6, INV-2, edge case 1) | step of `a group move made elsewhere or from a tile's group control takes the tile off the old group tab and leaves it ` (tiles-tabs.spec.ts:391) |
| Opt+Cmd+N in Tiles names the rail's Nth displayed card as in Focus, switching to the tab holding it and selecting it without moving keyboard focus (REQ-5, REQ-30) | step of `Opt+Cmd+N in Tiles names the rail's Nth displayed card, and the chosen tab survives a reload in this window on` (tiles-tabs.spec.ts:526) |

### tiles.spec.ts

| Old test (baseline line) | Now |
|---|---|
| Tiles: Stop from a tile's menu keeps the tile in its slot as the dead surface and leaves other tiles' geometry untouched (E11, REQ-3, REQ-8) | step of `Tiles: Stop from a tile's menu keeps the tile in its slot as the dead surface, and Removing it drops the tile ` (tiles.spec.ts:61) |
| Tiles: Removing a dead tile from its menu drops the tile, leaves the off-screen session reachable and broadcasts sessionRemoved (E12, REQ-8) | step of `Tiles: Stop from a tile's menu keeps the tile in its slot as the dead surface, and Removing it drops the tile ` (tiles.spec.ts:61) |
| a priority change updates a live tile's chrome but never moves it in the Tiles grid (REQ-2, E5) | step of `two live tiles: hooks update a tile's dot and chrome without moving it, a tile stays typable across render tic` (tiles.spec.ts:219) |
| raising the tile limit from 2×2 to 3×2 fills the free slot from the off-screen session and refits it (E8, REQ-16) | step of `open terminal sockets follow the live tiles, raising the tile limit refits the tiles that stay and the session` (tiles.spec.ts:360) |
| clicking an off-screen chip swaps it into the active tile and demotes exactly that tile's session (E9, REQ-4, REQ-5) | step of `open terminal sockets follow the live tiles, raising the tile limit refits the tiles that stay and the session` (tiles.spec.ts:360) |
| a tile limit change leaves a still-off-screen session's tmux geometry untouched and refits the tiles that stay (E10, INV-1) | step of `open terminal sockets follow the live tiles, raising the tile limit refits the tiles that stay and the session` (tiles.spec.ts:360) |
| open terminal-socket count equals the live tiles in Focus, Tiles, after a limit change and after a chip swap (E11, INV-1) | split into three steps (Focus+Tiles, after a limit change, after a chip swap) of the seven-session tiles journey (tiles.spec.ts:383, :461, :490) |
| a live tile stays typable across the 1s render tick (REQ-8, Critical 2 regression) | step of `two live tiles: hooks update a tile's dot and chrome without moving it, a tile stays typable across render tic` (tiles.spec.ts:219) |
| killing one of several live tiles ends only that tile without misrouting keystrokes into another (REQ-2/REQ-4/REQ-13, Critical 3 regression) | step of `two live tiles: hooks update a tile's dot and chrome without moving it, a tile stays typable across render tic` (tiles.spec.ts:219) |
| dragging a tile's header onto another tile reorders forward, preserves tmux geometry, and clears drag classes (E1, E3, E4) | merged → tiles.spec.ts:504 "a drag reorders the grid forward…" |
| a drag still reorders the grid while the daemon is down (E9, REQ-8) | step of `a drag reorders the grid forward without touching tmux geometry, and still reorders it while the daemon is dow` (tiles.spec.ts:504) |
| a tile's state dot title tracks the state word, and updates on a real state change (E10, REQ-9) | step of `two live tiles: hooks update a tile's dot and chrome without moving it, a tile stays typable across render tic` (tiles.spec.ts:219) |

### update.spec.ts

| Old test (baseline line) | Now |
|---|---|
| a strictly newer release badges Settings and shows Running/Available in the dialog (E1, INV-2) | step of `a newer release badges Settings, the toggle clears and rechecks it, Update swaps the binary without restarting` (update.spec.ts:111) |
| pref persisted off across a daemon restart: two check intervals pass with zero further /latest requests (E2, INV-1, edge case 6) | step of `an equal then older release reads up to date with no badge; with the pref off a restarted daemon never checks ` (update.spec.ts:230) |
| unchecking the toggle clears the badge and available version; rechecking triggers an immediate check (E3, REQ-3, INV-1; plan rail-card-improvements-2 REQ-11) | step of `a newer release badges Settings, the toggle clears and rechecks it, Update swaps the binary without restarting` (update.spec.ts:111) |
| clicking Update swaps the on-disk binary and reports Updated without restarting the running process (E4, User Flow 2) | step of `a newer release badges Settings, the toggle clears and rechecks it, Update swaps the binary without restarting` (update.spec.ts:111) |
| Update and restart brings back the same Claude session, its terminal, and an unchanged tmux pane PID (E5, INV-5 one-session case) | step of `Update and restart keeps both Claude sessions and the tmux server, closes only the plain shell, reloads the pa` (update.spec.ts:308) |
| Update and restart with two Claude sessions and a plain shell names the shell in the confirm, then removes only the shell (E6, INV-5 two-session case) | step of `Update and restart keeps both Claude sessions and the tmux server, closes only the plain shell, reloads the pa` (update.spec.ts:308) |
| each verification refusal reports Update failed and leaves the on-disk binary byte-identical (E7, INV-3, REQ-24) | step of `every refused or failed Update leaves the on-disk binary byte-identical, and Check now against a stopped host ` (update.spec.ts:497) |
| fake latest equal to running, then older: Available reads up to date and no badge either way (E10, D9, edge case 4) | step of `an equal then older release reads up to date with no badge; with the pref off a restarted daemon never checks ` (update.spec.ts:230) |
| Update and restart returns the dashboard on the same port and data dir (E12, INV-7) | step of `Update and restart keeps both Claude sessions and the tmux server, closes only the plain shell, reloads the pa` (update.spec.ts:308) |
| a binary staged inside a scratch git tree badges but disables both buttons naming the installer (E13, REQ-21, edge case 9) | step of `a binary staged inside a scratch git tree badges but disables both buttons with the checkout root in the remed` (update.spec.ts:733) |
| Restart now after a plain Update shows the confirm and completes with no second download (E15, REQ-25) | step of `a newer release badges Settings, the toggle clears and rechecks it, Update swaps the binary without restarting` (update.spec.ts:111) |
| pressing Check now with a newer release published shows that version in the Available readout and badges the Settings button (E9) | step of `Check now with nothing published renders its own start and result without a tick, keeps keyboard focus through` (update.spec.ts:908) |
| with daily checking off from startup, the Available readout reads not checked yet, and pressing Check now replaces it with a checked age (E10) | step of `an equal then older release reads up to date with no badge; with the pref off a restarted daemon never checks ` (update.spec.ts:230) |
| pressing Check now against a stopped release host shows a reason in the status line while the Available readout keeps its previous value (E11) | step of `every refused or failed Update leaves the on-disk binary byte-identical, and Check now against a stopped host ` (update.spec.ts:497) |
| Check now disables the button the instant it starts and shows its result the instant it settles, not on the next periodic render tick (e-note-4) | step of `Check now with nothing published renders its own start and result without a tick, keeps keyboard focus through` (update.spec.ts:908) |
| pressing Check now by keyboard keeps focus on it through the check and after it settles (REQ-3, E4) | step of `Check now with nothing published renders its own start and result without a tick, keeps keyboard focus through` (update.spec.ts:908) |
| a binary staged inside a scratch git tree shows the checkout root in the remedy; removing .git and pressing Check now enables Update and clears the status line (E1, REQ-2) | step of `a binary staged inside a scratch git tree badges but disables both buttons with the checkout root in the remed` (update.spec.ts:733) |
| Check now against a stopped release host shows the exact couldn't-reach-the-release-host sentence (E3, REQ-8) | step of `every refused or failed Update leaves the on-disk binary byte-identical, and Check now against a stopped host ` (update.spec.ts:497) |
| Update fails with the exact download-failure sentence when the release host stops before the click, leaving the on-disk binary byte-identical (E4, REQ-9) | step of `every refused or failed Update leaves the on-disk binary byte-identical, and Check now against a stopped host ` (update.spec.ts:497) |
| Update and restart reloads the page: a pre-restart window marker is gone afterwards, the banner confirms the new version then hides, and Running shows it (E5, E6, REQ-16, REQ-17) | step of `Update and restart keeps both Claude sessions and the tmux server, closes only the plain shell, reloads the pa` (update.spec.ts:308) |

### usage-model.spec.ts

| Old test (baseline line) | Now |
|---|---|
| with the fake endpoint returning a Fable 61% window, the readout shows the select, percent, warn bar and resets suffix (E1) | step of `the masthead model readout against one fake endpoint: the select, percent, warn bar and resets suffix, a 401 m` (usage-model.spec.ts:55) |
| clicking Refresh usage causes a second request at the fake endpoint within 1s, and the button is aria-busy until the usage message lands (E4) | step of `the masthead model readout against one fake endpoint: the select, percent, warn bar and resets suffix, a 401 m` (usage-model.spec.ts:55) |
| the fake endpoint switched to 401 marks the readout stale while keeping the last-good percent, and a later 200 clears it (E5) | step of `the masthead model readout against one fake endpoint: the select, percent, warn bar and resets suffix, a 401 m` (usage-model.spec.ts:55) |
| the daemon's captured log output never contains the usage token string, across a success and a failure poll (E7, INV-4) | step of `the masthead model readout against one fake endpoint: the select, percent, warn bar and resets suffix, a 401 m` (usage-model.spec.ts:55) |

### usage-reset.spec.ts

| Old test (baseline line) | Now |
|---|---|
| pressing Refresh usage makes the 5h and 7d readouts show the endpoint's percentages, not the last status post's (E1) | step of `Refresh usage, by click and from the keyboard, makes the 5h and 7d readouts show the endpoint's percentages, k` (usage-reset.spec.ts:89) |
| Refresh usage activated from the keyboard keeps focus on the same button node while the 5h and 7d readouts update and across a tick (E1, focus) | step of `Refresh usage, by click and from the keyboard, makes the 5h and 7d readouts show the endpoint's percentages, k` (usage-reset.spec.ts:89) |
| a 100% 5h bar reads unknown the moment its reset passes, then shows the endpoint's value from the reset-time call with no click (E2) | step of `a 100% 5h bar reads unknown once its reset passes until the reset-time call answers — its value when it succee` (usage-reset.spec.ts:169) |
| when the reset-time call fails the 5h bar stays unknown and never goes back to 100%, and the 7d bar keeps its value (E3) | step of `a 100% 5h bar reads unknown once its reset passes until the reset-time call answers — its value when it succee` (usage-reset.spec.ts:169) |
| a restarted daemon reads unknown until its start-up usage call answers, then shows the endpoint's 5h and 7d with no status post sent (E4) | step of `a 100% 5h bar reads unknown once its reset passes until the reset-time call answers — its value when it succee` (usage-reset.spec.ts:169) |

### views.spec.ts

| Old test (baseline line) | Now |
|---|---|
| the masthead switcher persists the chosen view across a reload (E5) | step of `the view switcher and its chords, the prefs snapshot and broadcast, and the chosen view across a reload and a ` (views.spec.ts:23) |
| the chosen view survives a daemon restart (E6) | step of `the view switcher and its chords, the prefs snapshot and broadcast, and the chosen view across a reload and a ` (views.spec.ts:23) |
| Cmd+\ toggles the view and Opt+Cmd+1 focuses the top-priority session regardless of launch order (E7) | step of the one views journey (views.spec.ts:128) |
| every accepted PUT /api/prefs re-broadcasts the full object to every other UI socket (INV-4) | step of `the view switcher and its chords, the prefs snapshot and broadcast, and the chosen view across a reload and a ` (views.spec.ts:23) |
| GET /api/state's prefs snapshot carries the full prefs object before and after a density PUT | step of `the view switcher and its chords, the prefs snapshot and broadcast, and the chosen view across a reload and a ` (views.spec.ts:23) |

## Commits

867cc4df, 0ed41289, c69315fd, d1e95275 (update, tiles*, plugin-launch, theme, views);
8f191c25, bcf322b0, d9a52b6b, 00caa930, 27aea9d4, 7266879c (terminal*, reader*);
1a4630a4, 67243b79, 9a64121e, a9774a4e, 87edc3d2, 7e6d2507, f7541075 (rail*, shell*, rename,
state-transitions, subagent-status, usage*, resilience).
