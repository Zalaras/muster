# Maintainability review: sweep-2026-12-13-3

**Plan**: sweep-2026-12-13-3
**Verdict**: approved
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
