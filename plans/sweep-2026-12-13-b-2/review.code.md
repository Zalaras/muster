# Correctness review: sweep-2026-12-13-b-2

**Plan**: sweep-2026-12-13-b-2
**Verdict**: approved
**Cycle**: 2
**Pack**: kb: pack 41715 words (budget 30000)

Scope: delta re-review over `git diff 9ddd386d..HEAD` (8 commits, `3e0d693b`..`4c175839`). The
web changes are in `web/src/render/popover.ts`, `web/src/features/{restart,actions,actionscopy,groupscopy}.ts`
and `web/src/render/confirm.ts`. The test changes are in `web/render/{restart,popover}.spec.ts` and
`web/src/features/{actionscopy,groupscopy}.test.ts`. The plan change is REQ-7's *Amended* note plus
the Out-of-scope line it retires. §1 and §2 were run in full. §3–§6 were applied to the touched files.

## Requirements

| Req | Implemented | Tested | Status |
|-----|-------------|--------|--------|
| REQ-1 restart confirm closes when the daemon goes away | Yes, unchanged since cycle 1. `features/restart.ts:75` wires `#restart-dialog` through `wireConfirmDialog` | Yes. R1 "with the daemon down an open restart confirm dialog closes" (33-R1.log, 21 passed) | pass |
| REQ-2 one confirm owner `web/src/confirm/` | Yes. The delta now passes restart's ids through the owner's held target (`restart.ts:75,119,122`, `confirm/dialog.ts:15-25`), which is the same shape as `render/confirm.ts`'s `wireIdsDialog` | Yes. W2, W3, R2 (72 passed), E1 (38 passed) | pass |
| REQ-3 panel through the popover, right-aligned, re-placed on resize/outer scroll, kept on inner scroll | Yes, unchanged | Yes. R1 "the panel follows the readout on resize…" (`restart.spec.ts:122`); W4, W5 | pass |
| REQ-4 panel behaviour through the owner; Tab closes; focus-out gone; tick re-places on content change | Yes. The delta adds `popover.ts:85` `if (opener.isConnected) opener.focus()` after a close-on-Tab, so the browser's default Tab continues from the opener | Yes, and now complete. `restart.spec.ts:463` drives a content change in a 200px viewport and asserts re-placement plus kept focus. This falsifies a no-op `reposition()`: before.top 33.5 is the below placement and after is clamped to 8, so the old top would fail `after.actual ≈ after.top`. `restart.spec.ts:507` covers Tab/Shift+Tab focus. `popover.spec.ts:82` covers the menu | pass |
| REQ-5 confirmed restart marks sessions in flight | Yes. `restart.ts:124` calls `deps.actions.runBatch(ids, restartSessions(ids))` with the ids the dialog owner hands back | Yes. E1 `claude-restart.spec.ts` held-request steps (35-E1.log) | pass |
| REQ-6 group delete + "Stop and remove them" marks members in flight | Yes, untouched by the delta | Yes. E1 `groups.spec.ts` E7 step | pass |
| REQ-7 one batch path; `batchReport` in `actionscopy.ts`; *Amended:* the batch Stop/Remove copy moves beside actions and actions imports nothing from groupscopy | Yes. `actionscopy.ts:47-72` holds the six functions. `rg -n groupscopy web/src --glob '!*.test.ts'` finds no import in `features/actions.ts`. Each of the six names now appears only in `actions.ts`, `actionscopy.ts` and `actionscopy.test.ts` | Yes. W1 (45 passed). The moved W12 cases are byte-identical apart from the describe title (`actionscopy.test.ts:118-170`). W6 | pass |

## Build & Tests

E2E tests: pass (160, scoped to 19 files, `31-e2e.log`) · Daemon tests (race): skipped by the gate because no `.go` file changed (the full suite runs at Final Validation) · Web tests: pass (3656 in 126 files) · Daemon build: pass · Web build: pass · Lint: pass (golangci-lint 0 issues; web-lint, render-lint and e2e-lint clean) · Contrast: pass (61 pairs × 3 themes) · kb check: pass (841 records, 0 problems) · render fixtures: up to date (144) · render test: pass (680) · comments / comment-ledger / criteria / doc-checks / behind-main / features / suite-docs: pass. All of these were read from `$GATES_LOG_DIR` (`gates-sweep-2026-12-13-b-2-c2`, summary "36 lines, 0 failed, 3 warn-only"). The warn-only lines are `size` (`features/groups.ts` 532 lines, pre-existing; owned by review-maintainability), the `e2e-level` census and `test-cost`.

## Acceptance Checks

| ID | Command | Result |
|----|---------|--------|
| R1 | `make web-build && cd web && npm run -s render:lint && npx playwright test -c playwright.render.config.ts render/restart.spec.ts` | pass (21 passed, 33-R1.log) |
| R2 | `make web-build && cd web && npx playwright test -c playwright.render.config.ts render/popover.spec.ts render/terminals.spec.ts render/actions.spec.ts render/groups.spec.ts render/update.spec.ts` | pass (72 passed, 34-R2.log) |
| E1 | `make e2e SPECS='e2e/claude-restart.spec.ts e2e/groups.spec.ts'` | pass (38 passed, 35-E1.log) |
| W1 | `cd web && npx vitest run src/features/actionscopy.test.ts src/features/groupscopy.test.ts src/features/actionsunread.test.ts` | pass (45 passed, 23-W1.log) |
| W2 | `! rg -n 'on\("status"' web/src/features/actions.ts web/src/features/update.ts` | pass (empty) |
| W3 | `! rg -n 'cancelBtn\.addEventListener' web/src/render/confirm.ts web/src/render/update.ts web/src/features/restart.ts` | pass (empty) |
| W4 | `! rg -nH 'addEventListener\("(pointerdown\|keydown\|focusout)"\|placeAnchored' web/src/features/restart.ts` | pass (empty) |
| W5 | `rg -q 'createPopover' web/src/features/restart.ts` | pass |
| W6 | `! rg -n 'batchReport' web/src/features/groupscopy.ts web/src/features/restart.ts web/src/features/groupsdialogs.ts` | pass (empty) |
| W7 | `make web-lint` | pass (deduped to the gates' web-lint line, 07-web-lint.log) |
| DOC | doc upkeep + Doc Delta vs what shipped | pass. `doc-delta.md`'s diagram line now says restart calls the owner directly and the other four controllers go through `render/` builders, which matches `restart.ts:3,75`. Plan Doc Delta lines (actions ×2, groups ×1) still hold. The fix log says `doc-delta: none`, which is right: no feature spec, `docs/protocol.md` or `kb:diagram/web-components` names the copy modules or the menu's Tab focus (`rg` over specs and the diagram finds nothing). There are no `deviation:` lines, so no ADR is owed. This is a sweep batch, so the `TODO.md` tick belongs to the loop |

## Reviewer-Verified Criteria

| ID | Criterion | Result | Evidence |
|----|-----------|--------|----------|
| RV1 | No confirm wiring outside `web/src/confirm/`; `groupsdialogs.ts`/`terminalspanel.ts` keep a status handler only for new-group and the popover | pass | The delta adds no wiring. In the restart dialog, `restart.ts` lost its parallel `confirmIds` (`rg confirmIds web/src` finds nothing), so the held target now has one home, `confirm/dialog.ts:15` |
| RV2 | No displayed string changed in the six dialogs; each Confirm does what it did | pass | The six batch copy functions moved verbatim (diff read: identical bodies, and `sessionsPhrase` is still imported from `sessions/sections`). The moved W12 cases still pin every string. The restart Confirm sends the same `plan.ids`, captured at open as before (`showDialog(plan.ids)`, `restart.ts:119`) |
| RV3 | `restart.ts`/`groupsdialogs.ts` type `actions` structurally; import no sibling controller | pass | Unchanged by the delta. `restart.ts:22` still types only `runBatch`, its one call |
| RV4 | Popover opened with reposition on viewport change, keep on inner scroll, close on Tab | pass | `restart.ts:102-112` is unchanged |

## Hard-Rule Checklist

| # | Rule | Result |
|---|------|--------|
| 1 | Adapter boundary | pass. The delta is web-only and touches no Claude Code format |
| 2 | No terminal-output state parsing | pass |
| 3 | Non-blocking hook handler | pass. No daemon change |
| 4 | tmux via `-L muster` / sizing | pass. No tmux invocation |
| 5 | No payload logging | pass |
| 6 | Empty-gauge honesty | pass. No gauge path touched |
| 7 | Identity on tmux target | pass |
| 8 | No settings trespass / `CLAUDE_CONFIG_DIR` | pass |
| 9 | No real `claude` outside canary/probes | pass. The new tests are render-level, on generated fixtures (`claude-restart`, `claude-restart-queued`, `terminals-two`, all pre-existing and none edited) |

Web checks on the delta: no `innerHTML`, no new dependency, no CSS change, no second WebSocket client.

## Delta (delta re-review only)

| Prior issue (id) | Status | Fix commit | Verified how |
|---|---|---|---|
| correctness Major 1 `[orchestrator]` `plans/sweep-2026-12-13-b-2/doc-delta.md:diagram:restart via render builder` | resolved | `9ddd386d` | `git show 9ddd386d -- …/doc-delta.md`: the line now says "…through their `render/` builders and by the restart controller directly (`features/restart.ts` calls it)". That matches the code, and nothing else in the line changed |
| maintainability Minor 1 `[web-impl]`/`[web-tests]` `web/src/features/actions.ts:groupscopy-import:batch-copy-beside-one-caller` (routed to me this cycle) | resolved | `0f888186`, `399a40ac`, plan amended `3e0d693b` | `actions.ts:23-37` imports all copy from `./actionscopy`. `groupscopy.ts` no longer defines the six functions, and its header no longer names `features/actions.ts`. The unit cases moved unchanged in what they assert. Nothing beyond that changed |
| maintainability Minor 2 `[web-impl]` `web/src/features/restart.ts:confirmIds:parallel-held-target` (routed to me this cycle) | resolved | `0f888186` | `wireConfirmDialog<readonly number[]>`; `openDialog` calls `showDialog(plan.ids)`; `confirm(ids)` receives the held target. The `ids.length === 0` guard stays in `confirm`, as `wireIdsDialog` keeps its own. The diff touches only those 4 lines |

My cycle-1 Minor 1 (`web/render/restart.spec.ts:Popover.reposition:content change unasserted`) is
the orchestrator's to check. It is addressed by `892286a4` (`restart.spec.ts:463`); see the REQ-4
row. Browser Major 1 (`web/src/render/popover.ts:onKeydown:close-on-tab-focus-target`) is
review-browser's to verify this cycle. Note 1 gives what the code does.

## Issues

### Critical

None.

### Major

None.

### Minor

1. **[render-tests]** The title of `web/render/popover.spec.ts:82` says focus continues from the opener "never inside the terminal". The test asserts not-inside-`.xterm` only for the Shift+Tab case (`:114-119`). For Tab it asserts only that focus is the opener's next DOM tabbable. The fix log measured that next tabbable as the terminal's input ("Card-actions menu … Tab: closed, focus `TEXTAREA Terminal input`, because the terminal is the next tabbable after that opener", `web-implementation.md` Fix Attempt 1). So the title claims a property that one of its two cases does not hold. A fix must make the title match what the test asserts: Tab continues to the opener's DOM neighbour, and Shift+Tab never lands in the terminal. The assertions are right as they stand.
   id: web/render/popover.spec.ts:Tab and Shift+Tab close a plain menu:title overclaims never-in-terminal | confidence: 70

### Notes

1. **[note]** For review-browser and the orchestrator, on browser Major 1: `popover.ts:84-85` closes the popover, then focuses the opener, and leaves the default action to run. A Tab is therefore resolved from the opener's DOM position. This applies to the restart panel and to every `render/menu.ts` menu (both `closeOnTab: true`). The Terminals panel uses `closeOnTab: false` and is unaffected. The restart test asserts Shift+Tab → `#settings-button` and Tab → `#rail-sort`. From the focus header's Session actions menu, Tab still lands in the terminal input, because that is the opener's next tabbable. The browser issue's fix text ("on the opener or continuing from it in DOM order, never inside a terminal") cannot hold both halves for that opener. Whether this is acceptable is review-browser's judgement.
2. **[note]** The content-change test (`restart.spec.ts:463-497`) recomputes the placement formula itself: 4px gap, 8px clamp, anchored to `#claude-version`. The popover anchors to the notice button inside the readout. The two boxes share a vertical edge in this fixture, so the comparison holds (R1 green). If the readout gains vertical padding, this test fails while the placement is still correct. It is not a defect today.
