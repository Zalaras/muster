# Correctness review: sweep-2026-12-13-b-2

**Plan**: sweep-2026-12-13-b-2
**Verdict**: approved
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
