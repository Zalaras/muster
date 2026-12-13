# Correctness review: sweep-2026-12-13-3

**Plan**: sweep-2026-12-13-3
**Verdict**: approved
**Cycle**: 1
**Pack**: kb: pack 51492 words (budget 30000)

## Requirements

| Req | Implemented | Tested | Status |
|-----|-------------|--------|--------|
| REQ-1 | Yes. `tiles`, `effortstrip`, `options`, `selectbar`, `surfaceseg` and `dropguard` test files are deleted. The surviving `dragreorder`, `settings`, `anchored`, `launch` and `launchpast` tests call plain functions. `notify.test.ts` mocks `lowestShownBottom` and builds no layout anchors. | W1, W2 green | pass |
| REQ-2 | Yes. Every named function is exported where the plan puts it: `tileFooter` and `tileChromeModel` in `sessions/card.ts`, `radioChoice` and `adjacentTab`, `dragStep`, `anchoredPosition` and `pointPosition`, `effortStripSignature` in `sessions/effort.ts`, `launchFooterView` and `resumeFooterView`, `pastHeadText`, and `notifyStackTop`. The DOM writers call them. | W3 green. Each function has a table test. | pass |
| REQ-3 | Yes. The b rows are re-homed as follows. groups.spec gets the options reopen row, the select bar on `ended-pair`, and the `.cnt` node across a tick. notifications.spec gets the reopen that does not write the tab. The plain-shell E6 step covers busy → gone. rename.spec E11/E12 covers the field surviving mid-edit. The tile drag-focus row is deleted, with `focuskeep.ts:84-96` cited in render-tests.md. | R1, E1 green | pass (see Minor 2) |

## Build & Tests

- **E2E tests:** pass. 356 tests, scoped to 40 files (`NOTE e2e scope`).
- **Daemon tests (race):** skipped by the gate run, because no `.go` file changed. The whole suite runs at Final Validation.
- **Web tests:** pass, 3656 tests.
- **Render tests:** pass, 675 tests.
- **Daemon build:** pass.
- **Web build:** pass.
- **Lint:** pass (`golangci-lint` 0 issues, `web-lint` clean, `render-lint` clean, `e2e-lint` clean).

All results are read from `$GATES_LOG_DIR` (`gates-sweep-2026-12-13-3-c1`): 33 lines, 0 failed, 4 warn-only.

## Acceptance Checks

| ID | Command | Result |
|----|---------|--------|
| build | `go build ./...` | pass |
| lint | `make lint` | pass |
| web-build | `make web-build` | pass |
| web-test | `make web-test` | pass (3656) |
| renderfix-tag | `renderfix_tag` | pass |
| render-lint | `make render-lint` | pass |
| web-lint | `make web-lint` | pass. Its 3 unit-lint warnings are `notify.test.ts`'s `document`/`window` seam stubs, left for part 4 (answer 3). |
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
| size | `size-warn.sh --changed` | WARN: `card.ts` is 520 lines. This is review-maintainability's to read. |
| e2e-level | `e2e-lint.sh --census` | WARN: 21 of 614 tests touch no daemon. None of them is in a file this plan changed. |
| unit-dom | `unit-lint.sh` | WARN: the same 3 notify seam stubs (part 4) |
| test | `make test` | SKIP: no Go change. It runs at Final Validation. |
| render-fixtures | `make check-render-fixtures` | pass (144 scenarios) |
| render-test | `make render-test` | pass (675) |
| e2e | `make e2e SPECS='…40 files…'` | pass (356) |
| test-cost | `test-cost.py` | WARN-only: vitest −105, render +1, e2e ±0 |
| W1 | `cd web && ! (sh scripts/unit-lint.sh --census \| grep -E 'WARN  src/render/(tiles\|…\|launchpast)\.test\.ts')` | pass |
| W2 | `cd web && ! grep -nE 'getBoundingClientRect\|getClientRects' src/features/notify.test.ts` | pass |
| W3 | `cd web && npx vitest run src/render/ src/sessions/card.test.ts src/sessions/effort.test.ts src/features/notify.test.ts` | pass (300) |
| W4 | `make web-lint` | pass. Deduped to the gates' web-lint line, same command. |
| R1 | `make web-build && … playwright test -c playwright.render.config.ts render/tiles.spec.ts render/groups.spec.ts render/notifications.spec.ts render/surfaces.spec.ts` | pass (92) |
| E1 | `make e2e SPECS='e2e/plain-shell.spec.ts e2e/rename.spec.ts'` | pass (28) |
| DOC | doc upkeep + Doc Delta vs what shipped | pass. This is a sweep batch, so the TODO tick is the loop's on `main`. No `deviation:` or `doc-delta:` lines appear in any log. The Doc Delta says "No doc change", and that holds: no doc outside `docs/history` names any moved symbol (`stripSignature`, `placeStack`, `renderTileGeometry`, `updateTileChrome`, `draggingId`, `focusedBeforeDrag`), and no module changed directory. |

## Reviewer-Verified Criteria

| ID | Criterion | Result | Evidence |
|----|-----------|--------|----------|
| RV1 | Every deleted **a** row's cited covering assertion is still present; every **a†** / **d** / unreachable deletion cites the production path | pass | **Covering assertions.** About 70 cited lines were read in this tree. tiles: `render/tiles-groups.spec.ts:285,291,309,312,313,316,317,321,331,347,361,471,540,694` and `e2e/tiles.spec.ts:253,264,273,289,336,349`. settings: `render/notifications.spec.ts:57,67,73`, `render/theme.spec.ts:52`, `e2e/theme.spec.ts:107`, `e2e/rail-activity.spec.ts:81`, `e2e/tiles-controls.spec.ts:453-458`. surfaceseg: `render/surfaces.spec.ts:79,89,95`, `e2e/terminals.spec.ts:98,127,552,558,564,778-780,1032`, `render/terminals.spec.ts:36,107,179,181`, `e2e/reader.spec.ts:696,702`. dropguard: `render/drop.spec.ts:30,33`, `render/tiles.spec.ts:77-82`. selectbar: `render/groups.spec.ts:527,532,545,554,561`, `e2e/groups-select.spec.ts:512,522,547`. options: `render/groups.spec.ts:1245`. dragreorder: `e2e/rail-drag-groups.spec.ts:88,169-171,182-185`, `render/tiles-groups.spec.ts:504,506,509,520`. launch and past-sessions: `render/launch.spec.ts:375,383`, `e2e/past-sessions.spec.ts:88,140,219-223,310,331`, `e2e/launch.spec.ts:341`. effortstrip: `render/focus.spec.ts:118,123`. notify: `render/notifications.spec.ts:436-438`, `src/dom.test.ts:55-72`. Each line holds the assertion cited.<br><br>**Unreachable and no-effect deletions.** settings #2: the only `open()` caller is `features/settings.ts:43`, verified. settings #3: `close()` runs on every `status` event (`features/settings.ts:49`), and closing a closed dialog has no effect. dragreorder's two a† rows cite `features/rail.ts:157`, `railsections.ts` and `features/tiles.ts:272-273`. dropguard's two a† rows are written out. options "clears for no rows" is reachable (`groupdialogs.ts:93-94`), but the move row is then hidden, and `e2e/groups.spec.ts:476` asserts that. The tile drag-focus b row cites `focuskeep.ts:84-96`: `controlKeyOf` reads only the active element's own dataset, and no tile header control carries those keys. |
| RV2 | Extractions change no displayed string, DOM write order or drag outcome; `dragStep` reproduces the snapshot lifecycle; `anchoredPosition` gives `placeAnchored`'s coordinates | pass | **Diff read against `main`.** tiles: same strings, and the class, glyph, state word and maximise writes keep their order. settings: same guard and wrap. anchored: identical arithmetic, with the `DOMRect` passed as `Box`. effortstrip, launchpast and notify are verbatim moves (`Math.round(Math.max(52, b + 8))`).<br><br>**dragreorder.** The mousedown capture happens only from the handle. dragstart sets the id and leaves focus alone. `drop` returns `IDLE_DRAG`, so the snapshot is consumed once and a second drop needs a new dragstart. dragend returns `IDLE_DRAG`. A zone key beats a target, and a self or null target gives no effect. `clearDragState` still runs before `onDropZone`/`onMove`, as before.<br><br>**launch footers.** One trivial write-order swap: see Note 1. |

## Hard-Rule Checklist

| # | Rule | Result |
|---|------|--------|
| 1 | Adapter boundary | pass (web-only test refactor, no Claude-Code-format knowledge added) |
| 2 | Terminal-output state parsing | pass (none) |
| 3 | Blocking hook handler | pass (no daemon change) |
| 4 | Bare tmux | pass (no tmux invocation) |
| 5 | Payload logging | pass (none) |
| 6 | Empty-gauge dishonesty | pass. `pastHeadText` keeps its null-count branch, so no fabricated "· 0" appears. No new absent-data path. |
| 7 | Session identity on `session_id` | pass (none) |
| 8 | Settings trespass | pass (none) |
| 9 | Real `claude` outside canary/probes | pass. The E2E steps post synthesized hook and status payloads through the existing `envelopedSessionStart` / `envelopedStatusLineFull` helpers. |

## Issues

### Critical

None.

### Major

None.

### Minor

1. **[web-tests]** The "class and state word" table in `web/src/sessions/card.test.ts` (`tileChromeModel: … class and state word`) does not compare `model.className` to the whole expected string. It checks `toContain` of the first two tokens plus an `endsWith(" ended")` comparison. `tileChromeModel` builds the class exactly (`tile ${STATE_CLASS[state]}${ended}${active}`), and `STATE_CLASS` is one token per state (`card.ts:74-81`). So the table can state the whole string, and an extra or misplaced token would currently pass. A fix must make each row assert `model.className` equal to its full expected class.
   id: web/src/sessions/card.test.ts:tileChromeModel class and state word:partial class assertion | confidence: 85

2. **[e2e-specs]** The new mid-edit step in `web/e2e/rename.spec.ts` ("renaming a live tile's header … (E11, E12)") cannot fail if the guard it re-homes is removed. That guard is `if (!isEditingName)` in `render/tiles.ts:104`.
   - **What removing the guard does.** While the editor is open, `.nm` holds only the input (`render/rename.ts:112` `container.replaceChildren(field)`). So `requireElement("button.rename", nameEl)` would throw, and the rest of the tile's chrome update would abort: location, context, timer, model and state word.
   - **Why the step still passes.** The step asserts only the field's focus, value and node identity, and the header's `draggable`. A throw leaves all four untouched, and no e2e fixture traps page errors.
   - **What it already has but does not check.** The status post in the step carries `contextUsedPct: 77`, but nothing asserts it.

   A fix must make the step fail when the guard is gone, for example by asserting that the editing tile's chrome still updates (its context readout shows the posted 77%) while the field is open.
   id: web/e2e/rename.spec.ts:renaming a live tile's header:mid-edit step unfalsifiable | confidence: 70

### Notes

1. **[note]** `renderLaunchFooter` and `renderResumeFooter` (`render/launch.ts`) now write `textContent` before `hidden` in the no-path branch, where the old code wrote `hidden` first. Both writes happen in the same synchronous task and end in the same state, so nothing can observe the difference. RV2 still passes.
2. **[note]** `web/src/render/dragreorder.test.ts:12` passes `element: {} as never` inside its `FocusedControl` snapshot. The reducer never reads that value, so it is not a DOM stand-in in REQ-1's sense, and the census does not list it.
3. **[note]** The tile drag-focus b row was deleted, not asserted, under REQ-3's "no observable effect" clause. The disposition is in render-tests.md, and the shared handback is asserted at `render/rail.spec.ts:1222-1228`. The behaviour render-tests measured (a focused tile header button loses focus after a tile drag) exists on `main` too, so this plan did not cause it. It is proposed in `proposed-backlog.md`.
4. **[note]** For review-maintainability: `updateTileChrome` now builds the card view model twice per pass. `tileChromeModel` builds it once, and the `claudeNote` read at `render/tiles.ts:112` builds it again.
