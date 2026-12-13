# Review: sweep-2026-12-13-b-2

**Plan**: sweep-2026-12-13-b-2
**Verdict**: needs-changes
**Cycle**: 1
**Gates**: 0 failed
**Parts**: code, browser, maintainability
**Part verdicts**: code approved, browser needs-changes, maintainability approved

_Merged by orch-state.py merge-review; the verdict is computed from the parts and the gate run, never edited by hand._

## Correctness review

# Correctness review: sweep-2026-12-13-b-2

**Plan**: sweep-2026-12-13-b-2
**Part verdict**: approved
**Cycle**: 1
**Pack**: kb: pack 41715 words (budget 30000)

## Requirements

| Req | Implemented | Tested | Status |
|-----|-------------|--------|--------|
| REQ-1 restart confirm closes when the daemon goes away | Yes — `confirm/dialog.ts:closeConfirmsOnStatus` over every wired dialog; `features/restart.ts:76` wires `#restart-dialog` through it | Yes — R1 `render/restart.spec.ts` "with the daemon down an open restart confirm dialog closes" (red at authoring, `Received: visible`; green in 33-R1.log) | pass |
| REQ-2 one confirm owner `web/src/confirm/`, six dialogs wired through it, no controller adds the rule | Yes — `render/confirm.ts` (Stop, Remove, close-terminal), `render/update.ts`, `render/groupdialogs.ts` (delete), `features/restart.ts` call `wireConfirmDialog`; status handlers gone from `actions.ts`, `update.ts`; `groupsdialogs.ts:77` keeps only new-group, `terminalspanel.ts:84` only the popover; registered once at `main.ts:599` | Yes — W2, W3 pass; R2 (71 passed); E1 incl. E24; scoped e2e incl. `update.spec.ts` and `terminals.spec.ts` | pass |
| REQ-3 panel through the popover owner, right-aligned under the notice button, re-placed on resize / outer scroll, kept on inner scroll | Yes — `restart.ts:103-113` (`alignRight`, `onViewportChange: "reposition"`, `keepOnInnerScroll`) | Yes — R1 "the panel follows the readout on resize…" (red at authoring, gap 323px; green now); W4, W5 | pass |
| REQ-4 toggle, Escape + focus return, outside press, Restart…, Ignore, close on daemon/notice loss, tick keeps focus and re-places on content change, Tab closes, focus-out gone | Yes — through `createPopover`; `Popover.reposition()` added (`popover.ts:128-130`) and called from `showPanel` on a model change | Mostly — R2 tests (Escape, outside click, Restart…, Ignore focus), R6 daemon-down, E1 keyboard journey (focus across a tick), W4. Re-placement on a content change is asserted nowhere (Minor 1) | pass |
| REQ-5 confirmed restart marks its sessions in flight until the daemon answers | Yes — `restart.ts:127` `deps.actions.runBatch(ids, restartSessions(ids))` → `actions.ts:track` | Yes — E1 `claude-restart.spec.ts` steps "while the restart request is held…" / "once the request settled…" (red at authoring, green in 35-E1.log) | pass |
| REQ-6 group delete with "Stop and remove them" marks members in flight; ungroup/move mark nothing; error line unchanged | Yes — `groupsdialogs.ts:61-68` (members only for `remove`, `result.value.sessions` mapped to the batch result; same outcome as the old `settle` + `batchReport`) | Yes — E1 `groups.spec.ts` E7 step (red at authoring, green now) | pass |
| REQ-7 one batch path on actions' handle; `batchReport` in `actionscopy.ts`; restart no longer imports groupscopy | Yes — `ActionsHandle.runBatch` (`actions.ts:170-174`), used by batch Stop/Remove, restart, group delete; `batchReport` at `actionscopy.ts:41` | Yes — W1 (45 passed), W6 | pass |

## Build & Tests

E2E tests: pass (160, scoped to 19 files — `03-e2e.log`; the first run in `31-e2e.log` was 159/1, the one failure `e2e/plain-shell.spec.ts:128`, rerun green on the same tree, see Note 1) · Daemon tests (race): skipped by the gate (no `.go` file changed; runs at Final Validation) · Web tests: pass (3656 in 126 files) · Daemon build: pass · Web build: pass · Lint: pass (golangci-lint 0 issues; web-lint, render-lint, e2e-lint clean) · Contrast: pass (61 pairs × 3 themes, 0 failures) · kb check: pass · render fixtures: up to date (144) · render test: pass (677) — all read from $GATES_LOG_DIR. Warn-only: `size` (`features/groups.ts` 532 lines, review-maintainability's), `e2e-level` census, `test-cost`.

## Acceptance Checks

| ID | Command | Result |
|----|---------|--------|
| R1 | `make web-build && cd web && npm run -s render:lint && npx playwright test -c playwright.render.config.ts render/restart.spec.ts` | pass (19 passed, 33-R1.log) |
| R2 | `make web-build && cd web && npx playwright test -c playwright.render.config.ts render/popover.spec.ts render/terminals.spec.ts render/actions.spec.ts render/groups.spec.ts render/update.spec.ts` | pass (71 passed, 34-R2.log) |
| E1 | `make e2e SPECS='e2e/claude-restart.spec.ts e2e/groups.spec.ts'` | pass (38 passed, 35-E1.log) |
| W1 | `cd web && npx vitest run src/features/actionscopy.test.ts src/features/groupscopy.test.ts src/features/actionsunread.test.ts` | pass (45 passed, 23-W1.log) |
| W2 | `! rg -n 'on\("status"' web/src/features/actions.ts web/src/features/update.ts` | pass (empty) |
| W3 | `! rg -n 'cancelBtn\.addEventListener' web/src/render/confirm.ts web/src/render/update.ts web/src/features/restart.ts` | pass (empty) |
| W4 | `! rg -nH 'addEventListener\("(pointerdown\|keydown\|focusout)"\|placeAnchored' web/src/features/restart.ts` | pass (empty) |
| W5 | `rg -q 'createPopover' web/src/features/restart.ts` | pass |
| W6 | `! rg -n 'batchReport' web/src/features/groupscopy.ts web/src/features/restart.ts web/src/features/groupsdialogs.ts` | pass (empty) |
| W7 | `make web-lint` | pass (deduped to the gates' web-lint line, 07-web-lint.log) |
| DOC | doc upkeep + Doc Delta vs what shipped | FAIL — `doc-delta.md`'s diagram line says restart uses the confirm owner "through their `render/` builders"; restart's controller calls it directly (Major 1, `[orchestrator]`, non-blocking). Plan Doc Delta lines (actions ×2, groups ×1) hold; no `deviation:` lines, so no ADR owed; sweep batch, so the `TODO.md` tick is the loop's |

## Reviewer-Verified Criteria

| ID | Criterion | Result | Evidence |
|----|-----------|--------|----------|
| RV1 | No confirm dialog's cancel/confirm/open/close wiring outside `web/src/confirm/`; `groupsdialogs.ts` and `terminalspanel.ts` keep a status handler only for new-group and the popover | pass | `rg 'closeIfOpen\|closeAll\|\.showModal\(\)'` over `web/src`: the only `showModal` for the six dialogs is `confirm/dialog.ts:25`; `closeAll` survives only in `features/issue.ts` (issue dialog, out of scope). `groupsdialogs.ts:77` `app.on("status", () => newGroupDialog.close())`; `terminalspanel.ts:84` `app.on("status", () => popover.close())` |
| RV2 | No displayed string changed in the six dialogs; each Confirm does what it did | pass | Diff read: `wireDialog` still fills title/body/label before `open`; `initRestartConfirm` still sets `body.textContent`; delete-group radio/target fill untouched and its confirm still reads the radios (the dialog's `close()` before the callback doesn't reset them); restart dialog rendering untouched. Confirm actions: Stop/Remove and close-terminal unchanged; update `handlers.onConfirm`; group delete sends the same disposition and shows the same error/`batchReport` result as `settle`+`batchReport` did; restart sends the same ids and now also marks them in flight (REQ-5) |
| RV3 | `restart.ts` and `groupsdialogs.ts` type `actions` structurally with the exact methods they call; import no sibling controller | pass | `RestartDeps.actions: { runBatch(...) }` (only `runBatch` called, `:127`); `GroupsDialogsDeps { runBatch; showError }` (both called, `:67`, `:85`); imports are `api/`, `confirm/`, `render/`, `protocol/`, `sessions/` and own pure copy/plan modules |
| RV4 | Popover opened with reposition on viewport change, keep on inner scroll, close on Tab | pass | `restart.ts:103-113`: `onViewportChange: "reposition"`, `keepOnInnerScroll: true`, `closeOnTab: true` |

## Hard-Rule Checklist

| # | Rule | Result |
|---|------|--------|
| 1 | Adapter boundary | pass — web-only diff, no Claude Code format knowledge touched |
| 2 | No terminal-output state parsing | pass |
| 3 | Non-blocking hook handler | pass — no daemon change |
| 4 | tmux via `-L muster` / sizing | pass — no tmux invocation in the diff |
| 5 | No payload logging | pass |
| 6 | Empty-gauge honesty | pass — no gauge path touched |
| 7 | Identity on tmux target | pass |
| 8 | No settings trespass / `CLAUDE_CONFIG_DIR` | pass |
| 9 | No real `claude` outside canary/probes | pass — E2E steps fake Claude via the existing helpers |

Web checks: no `innerHTML`, no new dependency, no second WebSocket client, no CSS change (so no token, `[hidden]` or contrast exposure; `.restart-panel[hidden]` already exists at `style.css:522`).

## Issues

### Critical

None.

### Major

1. **[orchestrator]** `plans/sweep-2026-12-13-b-2/doc-delta.md`'s **diagram** line says the confirm owner is "used by the actions, restart, update, groups-dialogs and Terminals-panel controllers through their `render/` builders". That holds for four of the five. The restart controller calls the owner itself (`web/src/features/restart.ts:3` imports `../confirm/dialog`, `:76` `wireConfirmDialog<void>(dialogEls, confirm)`), and `render/restartdialog.ts` does not use it. The plan's own Doc Delta line (no "through their `render/` builders") is accurate. Before doc-reconcile promotes the delta, it must say that restart wires the owner directly and the other four go through their `render/` builders. Non-blocking (`DOC FAIL`).
   id: plans/sweep-2026-12-13-b-2/doc-delta.md:diagram:restart via render builder | confidence: 95

### Minor

1. **[render-tests]** REQ-4's clause "a render tick … re-places the panel when its content changed — through the owner" (edge case 3, which the plan maps to E1) has no assertion at any level, so the new `Popover.reposition()` (`web/src/render/popover.ts:128-130`, called from `restart.ts:93`) runs in no test. A no-op `reposition` passes every gate today. The keyboard journey's tick (`e2e/claude-restart.spec.ts:615`) only changes a current bystander's context gauge, which leaves the panel model unchanged, so `showPanel` returns before `reposition`. In `openPanel`, `reposition` runs before `popover.open`, so it is a no-op there too. The panel is a fixed 380px wide, so a content change can only move it vertically. A fix must make true: a render test in `web/render/restart.spec.ts`, with the panel open in a viewport short enough that it must flip or clamp, pushes a fixture frame through `dashboard.send` that changes the panel's content (e.g. a session becoming queued). It then asserts that the panel is placed again against the readout and that focus stayed where it was.
   id: web/render/restart.spec.ts:Popover.reposition:content change unasserted | confidence: 85

### Notes

1. **[note]** The scoped e2e line's first run (`31-e2e.log`) failed `e2e/plain-shell.spec.ts:128` "the shell runs in the session's own directory (E3)". It expected the scratch dir after `pwd` but received `"%%%%…damian@… muster-e2e-repo-… %  "`, so the keystrokes were garbled before the prompt was ready. The rerun on the same tree (`03-e2e.log`) passed 160/160. The branch touches no shell or terminal code, and `plans/sweep-2026-12-13-1/proposed-backlog.md` already records this flake. It is not a regression from this plan, and no Repairs row or soak applies.
2. **[note]** The plan's Q2 consequence holds in the code: the panel opens with focus on Restart…, and Tab or Shift+Tab inside it closes it, so a keyboard user cannot reach Ignore. The existing test "Ignore from the keyboard hides the behind notice…" (`e2e/claude-restart.spec.ts:459`, `:472`) reaches Ignore by calling `ignoreButton(page).focus()`, so it stays green over this regression. The plan sends this to the developer through the proposed backlog.
3. **[note]** The owner's close-on-status rule is pinned through three of its six dialogs: restart (R1), delete group (`groups.spec.ts` E24) and update restart (`update.spec.ts`). No test at any level drops the daemon while the Stop/Remove or close-terminal dialog is open; that gap was there before this plan. Those dialogs reach the rule only by being wired through `wireConfirmDialog`, so a per-caller test would re-test the shared module.
4. **[note]** Edge case 1's second half ("comes back: the dialog stays closed and nothing was posted") is not asserted. The R1 test checks only that the dialog closes, and `dropDaemon` pins the clock, so the page never reconnects. It holds by construction: nothing reopens the dialog, and closing it posts nothing.
5. **[note]** The new e3 render test finds the panel's box through a walk over every element for the literal text "Claude Code 2.1.318", then climbs to an ancestor containing "Restart" (`web/render/restart.spec.ts:131-142`). The `panel(page)` locator the same test uses two lines later would do. The test is correct as it stands, but it breaks if the head copy changes.
6. **[note]** For review-browser: the panel now anchors to the notice `<button>` (the popover's opener), not to `#claude-version`. In the notice shape with the version-warning glyph after the button, its right edge lines up with the button, not with the readout box. Also, a Tab inside the panel removes the panel (and its focused button) during the keydown, so where focus lands next is worth observing. For review-maintainability: `confirm/dialog.ts` keeps a module-level `Set` of wired dialogs.

## Delta (delta re-review only)

Not applicable: cycle 1.

## Browser review

# Browser review: sweep-2026-12-13-b-2

**Plan**: sweep-2026-12-13-b-2
**Part verdict**: needs-changes
**Cycle**: 1
**Pack**: kb: pack 11485 words (budget 30000)
**Rig**: `make web-build build` at 29edff5f (`bin/musterd` v0.37.2-39-g29edff5f-dirty); scratch daemons from `web/e2e/helpers/fixtures.ts` (per-test, data dir `$TMPDIR/muster e2e-4fbfff7e-*` with a space, private `tmux.sock` inside it, stub `claude` answering `--version` 2.1.318); headless Chromium through a throwaway `web/e2e/zz-review-browser.spec.ts` (deleted), run in the foreground under the gate lock; daemon-down = `daemon.kill()` (SIGTERM)

Gates log read (`gates-sweep-2026-12-13-b-2-c1`): the final scoped e2e run `03-e2e.log` is `160 passed`; an earlier run `31-e2e.log` had 1 failure in `plain-shell.spec.ts` E3, which this plan does not touch, and it passed on the re-run. `web-build` is green, so the app I drove is the one that will ship.

## Matrix

Hosts: the restart readout, its panel and every confirm dialog hang off the masthead or `<body>`, not a view, so "focus" and "tiles" mean the view that was active underneath. The card menu is reached from the rail card in focus view and from the tile's "Session actions" button in tiles view.

| Req | Host | State | Claim | Result | Evidence |
|-----|------|-------|-------|--------|----------|
| REQ-3 | focus | no data | panel absent, `[hidden]` really hidden | pass | no notice button (count 0); static `#restart-panel` has `hidden`, computed `display: none` |
| REQ-3 | focus | data | opens through the popover, right-aligned under the notice | pass | panel parent `BODY`, display block / visibility visible / opacity 1; panel box 1182–1562 × 33.5–212.8; readout 1424.7–1562 × 15.5–29.5. Right edges equal, panel top 4px under readout bottom; `aria-expanded="true"` |
| REQ-3 | focus | data | follows the readout on resize | pass | vw 1500/1400/1300/1200: panel right = readout right (1462/1362/1270/1170); back at 1600: 1562 = 1562 |
| REQ-3 / EC2 | focus | data | clamped when it cannot align | pass | vw 360: panel 8–352 inside 0–360. At vw 1100 and 1000 the readout itself sits past the viewport (right 1138.2), so the panel clamps to vw−8 (1092 / 992); see Note 2 |
| REQ-3 | focus | data | outer scroll keeps it open and placed | pass | vh 260: rail `#sessions` sh 351 > ch 148, overflow auto; a real wheel over the rail moved scrollTop 0→200; panel still connected, box unchanged, right edge on the readout's |
| REQ-3 | focus | data | inner scroll keeps it open | N/A — the panel cannot scroll: sh 177 = ch 177, overflow visible. A wheel over the panel left it open and placed | |
| REQ-3 | tiles | data | placed under the notice | pass | panel 1182–1562, readout right 1562; vw 1000 clamps to 992 (readout right 1138.2 is off-screen, Note 2) |
| REQ-3 | tiles | data | outer scroll (wheel over a tile) | pass | panel still open, box unchanged |
| REQ-3 | any | daemon-down | panel closes / cannot open | pass | panel disconnected; notice `disabled=true`; a forced click on it opens nothing |
| REQ-4 | focus | data | keeps focus across a render tick | pass | `document.activeElement` is the same node after 1.2 s (Restart…) |
| REQ-4 / EC3 | focus | data | content change re-places it and keeps focus | pass | a Stop hook made `rb-c` idle: text changed to "Restart now 3", panel bottom 212.8→194.8, right still 1562, activeElement the same node |
| REQ-4 | focus | data | Escape closes and returns focus to the notice | pass | panel disconnected, `aria-expanded="false"`, focus on the notice button |
| REQ-4 | focus | data | pointer press outside closes | pass | click at (800,600): panel disconnected |
| REQ-4 | focus | data | notice toggles | pass | a second click closes; focus on the notice |
| REQ-4 | focus | data | keyboard open (Enter on the notice) | pass | opens, focus on Restart… |
| REQ-4 | focus | data | Tab inside closes | pass, with a defect | Tab: closed, focus wraps to the masthead "Focus" button. Shift+Tab: closed, **focus lands in the live pane's xterm "Terminal input"** (Major 1) |
| REQ-4 | tiles | data | Shift+Tab inside closes | FAIL | closed, focus lands in tile 1's xterm "Terminal input" (Major 1) |
| REQ-4 | focus | data | Restart… closes the panel for the dialog | pass | panel disconnected; `#restart-dialog` open, display block, focus on Cancel |
| REQ-4 | focus | data | Ignore closes | pass | panel disconnected, notice gone (count 0), focus on `#settings-button` |
| REQ-2 | focus | data | restart dialog: Cancel closes | pass | `open=false`, display none, focus back on the "Claude Code update" notice |
| REQ-1 / REQ-2 | focus | daemon-down | restart dialog closes | pass | after SIGTERM, `#restart-dialog` `open=false` / display none; banner "musterd unreachable — …" display block, top 46, h 32 |
| EC1 | focus | down → up | stays closed, nothing posted | pass | after restart + hello + 2.5 s: dialog `open=false`; requests to `/api/sessions/restart` = [] |
| REQ-2 | focus | data / down | Stop confirm: Cancel, Confirm acts, closes on down | pass | Cancel → dialog count 0; Confirm → `/api/state` alive=false for `rbe-1`; open + SIGTERM → 0 `dialog[open]` |
| REQ-2 | focus | daemon-down | Remove confirm closes | pass | "Remove session?" open, SIGTERM → 0 `dialog[open]` |
| REQ-2 | focus | daemon-down | close-terminal confirm closes | pass | "Close shell 2?" open (shell running `sleep 600`), SIGTERM → not visible, 0 `dialog[open]` |
| REQ-2 | focus | daemon-down | delete-group confirm closes | pass | 1 `dialog[open]` before, 0 after SIGTERM |
| REQ-2 | any | daemon-down | update restart confirm closes | not driven (Note 1) | |
| REQ-5 | focus | data | held restart marks every posted card busy | pass | "Restart 3" confirmed with the request held: `Stop…` `disabled=true` on `rb-a`, `rb-b`, `rb-c`; a forced pointer click on it opened no Stop dialog |
| REQ-5 | focus | data | busy clears once it settles | pass | after release: `rb-a` `Stop…` `disabled=false` |
| REQ-5 | tiles | data | held restart marks the tile menu busy | pass | tile "Session actions" menu `Stop…` `disabled=true` |
| REQ-6 | focus | data | delete + "Stop and remove them" marks members busy | pass | held DELETE: `rbg-a1` and `rbg-a2` `Stop…` disabled; non-member `rbg-u1` enabled; afterwards `/api/state` sessions [3,4] and 2 rail cards |
| REQ-6 | focus | data | ungroup marks nothing | pass | default radio `ungroup`; held DELETE: member `rbg-b1` `Stop…` enabled |
| REQ-6 / REQ-7 | focus | data | action-error line after delete unchanged | pass | empty and hidden (display none) after ungroup and after remove, both fully handled |
| REQ-7 | focus | data | batch Stop still marks busy through the shared path | pass | select mode, 2 cards, "Stop…" held: `rbe-2` `Stop…` disabled; line empty after |
| EC5 | focus | data | partial restart result: line as before | pass | "Restart 1, queue 1": line empty/hidden. `batchReport` reports only skipped/failed, the same function as before the move |
| EC4 | — | — | failed held restart | N/A — plan: untested, settle path unchanged | |
| REQ-1..7 | pop-out | — | — | N/A — `/doc.html` hosts the reader only; none of these surfaces exist there | |

Honesty and terminal rules: the daemon-down banner is shown prominently (role alert, visible, 32px under the masthead), and the notice is disabled while the daemon is down. No gauge, cost, "Done", permission mode or xterm setting is touched by this diff. No Critical.

## Issues

### Critical

### Major
1. **[web-impl]** Shift+Tab inside the restart panel closes it and puts keyboard focus in the live Claude pane. Measured: focus view → `TEXTAREA.xterm-helper-textarea` "Terminal input" of the focused session; tiles view → tile 1's "Terminal input". A keyboard user pressing Shift+Tab to reach Ignore (the behaviour before this change) now types into Claude Code, and a second Shift+Tab goes to the pane. Cause: the popover appends the panel at the end of `<body>`, and its close-on-Tab (`web/src/render/popover.ts` `onKeydown`, `options.closeOnTab`) lets the browser's default Tab move from there. The Terminals panel does the same today (Shift+Tab from "+ New terminal" → "Terminal input"), so the fix belongs in the owner. What a fix must make true: after Tab or Shift+Tab closes an anchored popover, focus is on the opener (or continues from it in DOM order), never inside a terminal. The plan's accepted consequence (Ignore reachable by pointer only) stays as it is.
   id: web/src/render/popover.ts:onKeydown:close-on-tab-focus-target | confidence: 85

### Minor

### Notes
1. **[note]** The update-restart confirm (`#update-restart-dialog`) closing on daemon-down was not driven: it needs a staged release and the minisign/apply fixtures. It is covered by `update.spec.ts` (:846), which ran green in the gate's scoped e2e (`03-e2e.log`, 160 passed), and its wiring is the same `wireConfirmDialog` + `closeConfirmsOnStatus` I measured on five other dialogs.
2. **[note]** Outside this plan: at viewport widths of 1138px or less the masthead does not shrink, and the Claude readout's right edge (1138.2) is past the viewport (vw 1100 and 1000 measured, in both focus and tiles). The restart panel clamps correctly (edge case 2). The readout being off-screen is a masthead layout matter, not this diff.
3. **[note]** A disabled `Stop…` menu item computes opacity 1 and pointer-events auto. The `disabled` attribute blocks activation (a forced click opened nothing). Whether it looks disabled is the existing menu styling, which this diff does not change.
4. **[note]** The plain Tab from the restart panel's Restart… closes it and wraps focus to the masthead "Focus" button, because the panel is the last node in `<body>`. This is the same cause as Major 1. It is harmless here but would also be fixed by Major 1's fix.

## Maintainability review

# Maintainability review: sweep-2026-12-13-b-2

**Plan**: sweep-2026-12-13-b-2
**Part verdict**: approved
**Cycle**: 1
**Pack**: kb: pack 17586 words (budget 30000)
**Scope**: 14 files from `git diff main...HEAD -- cmd internal web/src ':!*_test.go' ':!*.test.ts'`

## Files

| File | Siblings opened | design: line | Size warnings | Result |
|------|-----------------|--------------|---------------|--------|
| web/src/confirm/dialog.ts | reader/ and sessions/ (capability folders, their CLAUDE.md), render/confirm.ts, render/groupdialogs.ts, render/update.ts, features/issue.ts | yes (capability folder + registry, reason stated) | none | pass |
| web/src/features/actions.ts | groups.ts, groupsdialogs.ts, restart.ts, actionscopy.ts, groupscopy.ts | yes (`runBatch`) | none | Minor 1 |
| web/src/features/actionscopy.ts | groupscopy.ts | n/a (moved function) | none | pass, note 3 |
| web/src/features/groups.ts | groupsdialogs.ts, groupsselect.ts, actions.ts | yes | filelen 532 (pre-existing, not grown) | pass, note 4 |
| web/src/features/groupscopy.ts | actionscopy.ts | n/a | none | pass (see Minor 1) |
| web/src/features/groupsdialogs.ts | groups.ts, render/groupdialogs.ts, issue.ts | yes | none | pass, note 5 |
| web/src/features/restart.ts | terminalspanel.ts, update.ts, render/restartdialog.ts, render/restartpanel.ts, render/popover.ts | yes | none | Minor 2 |
| web/src/features/terminalspanel.ts | restart.ts, render/popover.ts | n/a (removal only) | none | pass |
| web/src/features/update.ts | updaterestart.ts, settings.ts | n/a (removal only) | none | pass |
| web/src/main.ts | doc.ts, note.ts | yes (registered once) | none | pass |
| web/src/render/confirm.ts | render/groupdialogs.ts, render/update.ts, render/restartdialog.ts | yes | none | pass |
| web/src/render/groupdialogs.ts | render/confirm.ts, render/update.ts | yes | none | pass |
| web/src/render/popover.ts | render/anchored.ts, render/hovertip.ts, render/cardtip.ts | yes (`reposition()`) | none | pass |
| web/src/render/update.ts | render/confirm.ts, render/settings.ts | yes | none | pass |

Reuse checks pasted (question 1 and question 8, reverse direction) for the new owner `wireConfirmDialog`:

```
$ rg -n "function wire|closeAll|closeIfOpen|showModal" web/src --glob '!*.test.ts' | rg -v "^confirm/"
render/confirm.ts:50:function wireDialog<T>(          # now a thin wrapper over wireConfirmDialog
render/confirm.ts:63:function wireIdsDialog(
render/settings.ts:127:      if (!elements.dialog.open) elements.dialog.showModal();   # Settings, not a confirm
render/diagramdialog.ts:90:    if (!refs.diagramDialog.open) refs.diagramDialog.showModal();   # diagram viewer
features/issue.ts:49:  closeAll: () => void;            # issue form dialog
features/issue.ts:223:    elements.dialog.showModal();
features/issue.ts:277:  app.on("status", () => dialog.closeAll());
render/groupdialogs.ts:156:      if (!elements.dialog.open) elements.dialog.showModal();   # New group form dialog
features/launch.ts:687:    elements.dialog.showModal();     # launch form dialog
```

No confirm-shaped dialog (a Cancel, a Confirm and a held target) is left hand-rolled; what is left
is form and viewer dialogs. For `Popover.reposition()`: `rg -n "placeAnchored\(" web/src` finds
only `render/popover.ts`, `render/hovertip.ts`, `render/cardtip.ts` and `features/notes.ts`; the
restart panel's own copy is gone. For `runBatch`: `rg -n "runBatch|ApiResult<BatchResult>"` finds
one implementation (`features/actions.ts:170`) and three consumer-side structural types
(`groups.ts:64`, `groupsdialogs.ts:36`, `restart.ts:22`), which is the siblings' existing pattern
for `showError`.

## Issues

### Critical

### Major

### Minor
1. **[web-impl]** `web/src/features/actions.ts:33-40` imports the batch Stop/Remove dialog copy
   (`stopManyTitle`, `stopManyBody`, `stopManyConfirm`, `removeManyTitle`, `removeManyBody`,
   `removeManyConfirm`) from the groups feature's `features/groupscopy.ts`, and `actions.ts` is
   their only caller:
   ```
   $ for s in stopManyBody stopManyConfirm stopManyTitle removeManyBody removeManyConfirm removeManyTitle; do rg -l "\b$s\b" web/src --glob '!*.test.ts'; done
   features/groupscopy.ts
   features/actions.ts        (same two files for all six)
   ```
   This change moved `batchReport` from `groupscopy.ts` to `actionscopy.ts` for exactly this reason
   (one controller calls it) and edited this import block, but left the other six behind. That
   leaves one feature importing another's module for text only it uses. Rules broken:
   `docs/conventions.md` § Composition roots ("A DOM-free decision … that only one controller ever
   calls lives beside that controller") and § Design "An extraction moves every copy". To fix:
   the batch confirm copy lives beside its one caller, so `actions.ts` no longer imports
   `./groupscopy`, and `groupscopy.ts`'s header stops naming `features/actions.ts` as a caller. Or,
   if the copy belongs to groups for a reason, the Decisions log gives that reason. The copy's unit
   cases follow it (`[web-tests]`).
   id: web/src/features/actions.ts:groupscopy-import:batch-copy-beside-one-caller | confidence: 80
2. **[web-impl]** `web/src/features/restart.ts:74,119,125-127` keeps its own `confirmIds` and its
   own `ids.length === 0` guard beside `wireConfirmDialog`, which already holds a target for the
   confirm handler. Restart calls it as `wireConfirmDialog<void>` and reads the copy instead. Every
   other ids-confirm hands the ids to the owner and gets them back:
   `render/confirm.ts:63-70` `wireIdsDialog` uses `wireDialog<readonly number[]>(parts, (ids) => { if (ids.length > 0) onConfirm(ids); })`.
   Rule broken: `docs/conventions.md` § Design "One owner per concept" (the confirm target now has
   two homes that have to agree). To fix: the ids a restart confirm acts on are the ones held when
   the dialog opened, held in one place (the dialog owner's target), with no second module-level
   copy in `restart.ts`.
   id: web/src/features/restart.ts:confirmIds:parallel-held-target | confidence: 75

### Notes
1. **[note]** `confirm/dialog.ts`'s module-level `wired` set is a registry fed from three `render/`
   builders. Its `design:` line gives the reason (`render/` modules take no `App`). The set is
   written only at init and read on the `status` event, on one thread, and holds static page
   dialogs, so there is no interleaving to guard. It sits outside `render/`, so `render/CLAUDE.md`'s
   render-state rule is not broken. The registry earns its name.
2. **[note]** `features/restart.ts` is the only confirm user that wires `wireConfirmDialog` in its
   controller rather than in its `render/` builder (`render/restartdialog.ts` only renders; compare
   `render/update.ts` `initRestartConfirm` and `render/groupdialogs.ts` `initDeleteGroupDialog`).
   It wired its own Cancel/Confirm before this change too. `doc-delta.md`'s diagram entry says the
   controllers use the owner "through their `render/` builders", so doc-reconcile should word that
   sentence to match.
3. **[note]** `features/actionscopy.ts:1-5`'s header still says the module is the Stop/Remove
   dialogs' body text. It now also holds `batchReport`, the action-error phrase for every batch
   (restart and group delete included). That is comment truth, review-work's part.
   `features/issue.ts:48-49` still says `closeAll` "Mirrors render/confirm.ts's `closeAll`", which
   no longer exists: same owner.
4. **[note]** `features/groups.ts` filelen warning (532 lines, threshold 500): the reason in
   Decisions holds (it was over the threshold on `main` and this change does not grow it;
   `git show main:web/src/features/groups.ts | wc -l` gives 532). Decisions states 534 and "added
   two", but the net change is zero. TypeScript `dupl` (jscpd) did not run in this gate run
   (`01-size.log`: "node or web/node_modules/.bin/jscpd missing — TypeScript dupl skipped").
5. **[note]** `features/groupsdialogs.ts` now closes its two dialogs on a status change by two
   mechanisms: the delete confirm through `confirm/dialog.ts`'s registry, and the New group form
   through its own `app.on("status")` at line 77, as `issue.ts:277` and `settings.ts:49` do. The
   backlog entry this sweep closes scopes the shared rule to confirm dialogs. Form dialogs fall
   under the open TODO "Review how menus behave while the daemon is down", so this is not filed.
6. **[note]** Outside the delta: `features/groups.ts:321` `ungroupGroup` sends
   `deleteGroup(…, { sessions: "ungroup" }).then(settle)`, which drops the batch result. The
   delete dialog's Ungroup choice (`groupsdialogs.ts:67`) now goes through `actions.runBatch`, which
   reports it. These are two outcome paths for one daemon call. `groups.ts:178` `settle` is also a
   local copy of actions' outcome rule (its comment says "the same rule `features/actions.ts`
   follows"). For the run to propose.
7. **[note]** `features/notes.ts:195,245` still runs its own outside-`pointerdown` close and
   `placeAnchored` for the anchored note panel instead of `render/popover.ts`. That is outside the
   delta, for the run to propose (§ Design "An extraction moves every copy").
8. **[note]** Diagram: `confirm/` is a new node, with edges from `render/`, `features/` and
   `main.ts`. `kb:diagram/web-components` does not show it yet. `doc-delta.md` already stages this
   for doc-reconcile, together with the `render/CLAUDE.md` exemplar line. `confirm/` has no
   directory guide; `reader/`, `sessions/` and `terminal/` each have one. That is for doc-reconcile
   too.
