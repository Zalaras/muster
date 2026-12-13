# Review: sweep-2026-12-13-3

**Plan**: sweep-2026-12-13-3
**Verdict**: approved
**Cycle**: 2
**Gates**: 0 failed
**Parts**: code, maintainability | skipped: browser
**Part verdicts**: code approved, maintainability approved

_Merged by orch-state.py merge-review; the verdict is computed from the parts and the gate run, never edited by hand._

## Correctness review

# Correctness review: sweep-2026-12-13-3

**Plan**: sweep-2026-12-13-3
**Part verdict**: approved
**Cycle**: 2
**Pack**: kb: pack 51492 words (budget 30000)

Delta cycle. The change under review is `git diff 3cb930d7..HEAD`: commits `1a6e5188` (web-impl), `c960816e` (e2e-specs) and `2dde35e7` (web-tests), plus the logs. §1 and §2 ran in full. §3–§6 cover the eleven `web/` files this diff touches.

## Requirements

| Req | Implemented | Tested | Status |
|-----|-------------|--------|--------|
| REQ-1 | Yes, unchanged from cycle 1. The new `render/effortstrip.test.ts` calls `effortStripSignature` with plain arrays and builds no stand-in. W1 still passes with `effortstrip` in its pattern. | W1, W2 green | pass |
| REQ-2 | Yes. `dragStep` now owns every `drag` assignment: mousedown (`dragreorder.ts:177`), dragstart (`:186`), drop (`:236-237`) and dragend (`:248`). `tileChromeModel` carries `claudeNote` (`card.ts:291`), and `tiles.ts:111` reads it. `effortStripSignature` moved back into `render/effortstrip.ts:13`. The plan names `src/sessions/effort.ts` for it: see Decision 1. | W3 green (300). `card.test.ts` adds a `claudeNote` row. | pass (Decision 1, Note 1) |
| REQ-3 | Yes, unchanged. The rename mid-edit step now also asserts that the editing tile's `.ctxinfo` shows `77%` (`rename.spec.ts:288`). | E1 green (28) | pass |

## Build & Tests

E2E tests: pass (356, scoped to 40 files) · Daemon tests (race): skipped (no `.go` change; the suite runs at Final Validation) · Web tests: pass (3656) · Render tests: pass (675) · Daemon build: pass · Web build: pass · Lint: pass (golangci-lint 0 issues; web-lint, render-lint and e2e-lint clean). All of these are read from `gates-sweep-2026-12-13-3-c2` and its `.out`: 33 lines, 0 failed, 4 warn-only.

## Acceptance Checks

| ID | Command | Result |
|----|---------|--------|
| build | `go build ./...` | pass |
| lint | `make lint` | pass |
| web-build | `make web-build` | pass |
| web-test | `make web-test` | pass (3656) |
| renderfix-tag | `renderfix_tag` | pass |
| render-lint | `make render-lint` | pass |
| web-lint | `make web-lint` | pass. The 3 warnings are `notify.test.ts`'s seam stubs, which are part 4's (answer 3). |
| contrast | `make contrast` | pass |
| features-inventory | `features_inventory` | pass |
| versions | `make check-versions` | pass |
| e2e-honest | `! rg -n 'test\.(skip\|fixme\|only)\(' web/e2e` | pass |
| kb-check | `make check-kb` | pass |
| e2e-lint | `make e2e-lint` | pass |
| features | `go tool kb scope --plan sweep-2026-12-13-3 --touch` | pass |
| comments | `comment-checks.py --gates` | pass |
| comment-ledger | `commentpass verify` | pass |
| behind-main | `behind_main 15744919` | pass |
| criteria | `criteria-check.py` | pass |
| doc-checks | `doc-checks.py --skip-diagrams` | pass |
| suite-docs | `suite_docs_guard` | pass |
| size | `size-warn.sh --changed` | WARN: `card.ts` is 522 lines. This is review-maintainability's; a `size:` reason is now in Decisions. |
| e2e-level | `e2e-lint.sh --census` | WARN: 21 of 614 tests touch no daemon. None is in a file this plan changed. |
| unit-dom | `unit-lint.sh` | WARN: the same 3 notify stubs (part 4) |
| test | `make test` | SKIP: no Go change |
| render-fixtures | `make check-render-fixtures` | pass (144) |
| render-test | `make render-test` | pass (675) |
| e2e | `make e2e SPECS='…40 files…'` | pass (356) |
| test-cost | `test-cost.py` | WARN-only: vitest −105 |
| W1 | `cd web && ! (sh scripts/unit-lint.sh --census \| grep -E '…(…\|effortstrip\|…)\.test\.ts')` | pass |
| W2 | `cd web && ! grep -nE 'getBoundingClientRect\|getClientRects' src/features/notify.test.ts` | pass |
| W3 | `cd web && npx vitest run src/render/ src/sessions/card.test.ts src/sessions/effort.test.ts src/features/notify.test.ts` | pass (300) |
| W4 | `make web-lint` | pass. Deduped to the gates' web-lint line, same command. |
| R1 | `make web-build && … playwright test -c playwright.render.config.ts render/tiles.spec.ts render/groups.spec.ts render/notifications.spec.ts render/surfaces.spec.ts` | pass (92) |
| E1 | `make e2e SPECS='e2e/plain-shell.spec.ts e2e/rename.spec.ts'` | pass (28) |
| DOC | doc upkeep + Doc Delta vs what shipped | pass. This is a sweep batch, so the TODO tick is the loop's. No log has a `deviation:` or `doc-delta:` line. "No doc change" still holds: no doc outside `docs/history` names `effortStripSignature`, `clearDragState`/`clearDragDom` or `fromHandle`. |

## Reviewer-Verified Criteria

| ID | Criterion | Result | Evidence |
|----|-----------|--------|----------|
| RV1 | Each deleted **a** row's covering assertion is still present; each a†/d/unreachable deletion cites a code path | pass | This diff deletes one more unit row: "a later mousedown outside the handle keeps the snapshot already taken". It also rewrites a second: "a mousedown outside the handle takes no snapshot" is now "with no focused control". web-tests.md cites the listener's early return (`dragreorder.ts:176`). See Note 1 for why that guard has no observable effect. The cycle-1 evidence is unchanged for every other row. |
| RV2 | The extractions change no displayed string, write order or drag outcome | pass | **Drag.** Read against cycle 1. drop: every branch the listener can reach returns `IDLE_DRAG`, which matches the old `clearDragState()` reset. The `from === null` branch is unreachable because of the `drag.draggingId === null` return at `:228`. dragend returns `IDLE_DRAG`, the same as before. `clearDragDom` still runs before `onDropZone`/`onMove`. mousedown: same guard, same snapshot. **Tiles.** `applyClaudeMarker` gets the same `vm.claudeNote` at the same point in the write order. **effortstrip.** Same body, new module. |

## Hard-Rule Checklist

| # | Rule | Result |
|---|------|--------|
| 1 | Adapter boundary | pass (web-only) |
| 2 | Terminal-output state parsing | pass (none) |
| 3 | Blocking hook handler | pass (no daemon change) |
| 4 | Bare tmux | pass (none) |
| 5 | Payload logging | pass (none) |
| 6 | Empty-gauge dishonesty | pass (no new absent-data path) |
| 7 | Session identity on `session_id` | pass (none) |
| 8 | Settings trespass | pass (none) |
| 9 | Real `claude` outside canary/probes | pass. The new step reuses the synthesized `envelopedStatusLineFull` post. |

## Delta (delta re-review only)

| Prior issue (id) | Status | Fix commit | Verified how |
|---|---|---|---|
| None: correctness cycle 1 had no Critical or Major | n/a | n/a | Its two Minors are the orchestrator's to check. For information, the diff makes both true. `card.test.ts:1162` now uses `toBe(className)`. `rename.spec.ts:288` asserts `77%`, and test-specs.md pastes the red run with the guard removed (`Received string: "ctx unknown"`). |

## Issues

### Critical

None.

### Major

None.

### Minor

None.

### Decisions

1. **[orchestrator:decision]** Where `effortStripSignature` lives. The plan's REQ-2 and its Affected Files place it in `src/sessions/effort.ts` ("moved from render/effortstrip.ts's private `stripSignature`"), with its table in `sessions/effort.test.ts`. To answer maintainability Minor 3, this diff moved it back to `render/effortstrip.ts:13` and its table to the new `render/effortstrip.test.ts`. The log records this as a `design:` line, not a `deviation:` against the plan. The function is the same, it is still plain, exported and table-tested, and W1 and W3 pass either way.
   - **Option A — keep it in `render/effortstrip.ts` (as shipped).** This matches the three sibling memo keys that stay beside their builders (`tilestabs.ts:56`, `railsections.ts:120`, `restartpanel.ts:54`) and `sessions/CLAUDE.md`'s scope of "derivations the views display". It departs from REQ-2's named location, so the plan text is read as satisfied in substance.
   - **Option B — move it back to `sessions/effort.ts`, as REQ-2 says.** This follows the plan as written. It leaves this the only memo key outside `render/`, which is maintainability Minor 3's objection.

### Notes

1. **[note]** `dragStep` no longer carries REQ-2's "no snapshot outside a `.thead`" clause.
   - **Where the guard is now.** The mousedown listener's `isFromHandle` early return (`dragreorder.ts:176`) holds it, and no test asserts it. The fakedom-b triage row for it was **c** (`dragStep`).
   - **Why it does not matter.** The guard has no observable effect. The snapshot is read only by a drop after a dragstart, and dragstart passes only from inside the handle (`:181`). Every such drag begins with a mousedown inside the handle, and that mousedown overwrites the snapshot. `captureFocusedControl` (`focuskeep.ts:101`) is a pure read.
   - **Why no change is requested.** Removing the guard would therefore change no drop's outcome. The plan's Affected Files lets the listeners keep `closest`. No change is requested.
2. **[note]** `card.ts` grew to 522 lines and now has a `size:` reason in Decisions. That is review-maintainability's to read.

## Maintainability review

# Maintainability review: sweep-2026-12-13-3

**Plan**: sweep-2026-12-13-3
**Part verdict**: approved
**Cycle**: 2
**Pack**: kb: pack 29560 words (budget 30000)
**Scope**: delta — 7 files from `git diff 3cb930d7..HEAD -- cmd internal web/src ':!*_test.go' ':!*.test.ts'` (fix commit 1a6e5188)

## Delta

| Prior issue | Fix commit | Verified how |
|-------------|------------|--------------|
| Major 1 — `dragStep` bypassed on reset; `DragInput` carried an unsent `fromHandle` | 1a6e5188 | Read `web/src/render/dragreorder.ts:148-251`. After the `let drag: DragState = IDLE_DRAG` initialiser (line 155), there are four writes to `drag`, and each is a `dragStep(...).state`: mousedown at 177, dragstart at 186, drop at 237 and dragend at 248. `clearDragState` became `clearDragDom` (164-168), and it now touches only `dragItem`, `dropTarget` and the `dragging` class. `DragInput` (82-86) has no field the listeners do not send: `fromHandle` is gone, and the reducer's mousedown case (100) has no unreachable branch. The dragend listener now sends the reducer's `dragend` case, so the aborted-drag test exercises a transition production actually takes. Fixed. |
| Minor 1 — card view-model built twice per tile (`tiles.ts:112`) | 1a6e5188 | `TileChromeModel` gains `claudeNote` (`sessions/card.ts:277`), filled from the `vm` that `tileChromeModel` already builds (291). `render/tiles.ts:111` reads `model.claudeNote`, and the `buildCardViewModel` import was removed. One view-model per tile per pass. Fixed. |
| Minor 2 — `card.ts` filelen with no reason | 1a6e5188 | Decisions (Fix Attempt 1) now has a `size:` line: the tile chrome and footer view-models are siblings of `tileHeaderTimerText`, and splitting them out would scatter one surface's text derivation. The reason holds, because the added functions derive the tile's displayed text from the same `buildCardViewModel`. See Note 1. Fixed. |
| Minor 3 — `effortStripSignature` moved into `sessions/` with no reason | 1a6e5188 | Moved back to `render/effortstrip.ts:13`, beside its only caller `renderEffortStrip` (23). That matches the memo-key siblings `render/tilestabs.ts:56 dotsSignature`, `render/railsections.ts:120` and `render/restartpanel.ts:54`. Decisions has a `design:` line naming them. Fixed. |

## Files

| File | Siblings opened | design: line | Size warnings | Result |
|------|-----------------|--------------|---------------|--------|
| web/src/render/dragreorder.ts | (cycle 1: focuskeep.ts, keyedreorder.ts); listeners re-read in full | yes (Fix Attempt 1 "drag state has one owner") | none | pass |
| web/src/render/effortstrip.ts | tilestabs.ts, railsections.ts, restartpanel.ts | yes | none | pass (Note 2) |
| web/src/render/launch.ts | main's `render/launch.ts` (JSDoc position) | n/a (comment move) | none | pass |
| web/src/render/launchpast.ts | main's position for the `renderPastHead` JSDoc | n/a (comment move) | none | pass |
| web/src/render/tiles.ts | sessions/card.ts | yes | none | pass |
| web/src/sessions/card.ts | tiles.ts | yes | filelen 522, reason holds | pass (Note 1) |
| web/src/sessions/effort.ts | render/effortstrip.ts | n/a (removal only) | none | pass |

## Issues

### Critical

None.

### Major

None.

### Minor

None.

### Notes

1. **[note]** The gates' `size` log reports `web/src/sessions/card.ts:1: file is 522 lines (threshold 500) (filelen)`. The Decisions `size:` line says "stays at 520 lines". The new `claudeNote` field added two lines. The reason still holds, and only the number in it is stale.
2. **[note]** `effortStripSignature` is exported from `render/effortstrip.ts` but called only by its own builder and `effortstrip.test.ts`, whereas the sibling memo keys (`dotsSignature`) are private. The export exists so the table test can reach it, which is this sweep's purpose, so no change is requested. For `review-work`: the code now places the signature in `render/effortstrip.ts`. Cycle 1's REQ-2 row recorded `sessions/effort.ts` as its planned home. Whether the plan's placement needs updating is a statement question.
3. **[note]** The JSDoc for `renderLaunchFooter` (`render/launch.ts:251`) and `renderPastHead` (`render/launchpast.ts:35`) is back above those functions, where it was on main. The browser note from cycle 1 is resolved. The pure helpers `launchFooterView` and `pastHeadText` carry no doc comment of their own.
4. **[note]** No new module or dependency edge in the delta. `render/effortstrip.ts` → `sessions/effort.ts` is now type-only, and `render/tiles.ts` lost one import from `sessions/card.ts`. kb:diagram/web-components still holds.
