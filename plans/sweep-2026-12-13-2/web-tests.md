# Web Tests: sweep-2026-12-13-2

**Plan**: sweep-2026-12-13-2
**Verdict**: pass
**Pack**: kb: pack 17441 words (budget 30000)

## Summary

Tests created: 3 tables (19 rows) + 1 table (6 rows) | Passing: 3725/3725 (whole suite) | Failing: 0
Seven fake-DOM files deleted whole (86 entries); census no longer lists any of them.

## Tests

| File | Test Name | Criterion | What It Tests | Status |
|------|-----------|-----------|---------------|--------|
| `src/sessions/usage.test.ts` | modelWeekOptions (5 rows) | W2 | null / undefined / [] / list with pref / list lacking pref (placeholder) | pass |
| `src/sessions/usage.test.ts` | selectNeedsRebuild (8 rows) | W2 | unchanged, add, drop, change, reorder, placeholder flip both ways | pass |
| `src/sessions/usage.test.ts` | modelWeekStale (5 rows) | W2 | null/undefined fresh; each error kind is the title | pass |
| `src/features/updateview.test.ts` | restartImpactText (6 rows) | W2 | empty, singular, plural, Terminal alone, Terminal first and counted, null title "untitled" | pass |
| (census) | unit-lint --census grep | W1 | none of the seven files listed | pass |
| (lint) | `make web-lint` | W3 | passes | pass |

## Handoff Received

Impl log Handoff: "None". Existing fake-DOM tests all still passed at hand-off; this step deleted them.

## Deletions (all seven files removed whole; every entry is in a triage row)

Covering assertions for **a** rows re-checked by grep: all present, several at drifted line numbers (content matched):
e2e/masthead-indicators.spec.ts:258/268/300, render/usage.spec.ts:505-510/553-560/591-594/995-1003/1014/1056-1080,
e2e/gauges.spec.ts:301-302/338-340/500-501, render/connection.spec.ts:104-112/126-127/143-152/196/203/211
(rail `.r3.unk` now render/rail.spec.ts:1032, focus ctx unknown render/focus.spec.ts:875, effort-header message e2e/effort-header.spec.ts:653,
update `updateApplyButton … toHaveCount(0)` render/update.spec.ts:39), e2e/views.spec.ts:153-160, render/global-terminal.spec.ts:14/25,
e2e/usage-model.spec.ts:74/103/120/184/310/336/362, e2e/update.spec.ts:133-147/186/389/392/416/425/926/944/951,
e2e/actions.spec.ts:159/177/754, render/actions.spec.ts:108/134-135, e2e/groups-select.spec.ts:209/479/489,
e2e/resilience.spec.ts:47/48/94, render/notes-places.spec.ts:456, e2e/sessions.spec.ts:451, e2e/issue-capture.spec.ts:481/485.

Answer 1, unreachable / duplicate rows:
- masthead #4 (throws without `.sr-only`, d): `renderConnectionStatus` reads `requireElement(".sr-only", el)` (render/masthead.ts:24); the only host is `#connection-status` in web/index.html:54, which always carries `<span class="sr-only">`. Throwing needs a broken template; `requireElement`'s own throw is the shared contract in src/dom.ts.
- update a† "no throw when dot missing": `renderSettingsBadge` queries `#settings-button .update-dot` (render/update.ts:79); index.html:52 always holds `.update-dot`.
- update a† "close() no-op when already closed": production `close()` is `if (elements.dialog.open) elements.dialog.close()` (render/update.ts:130), and `dialog.close()` on a closed dialog is a no-op in a real DOM anyway.
- dead a† x5 (showDeadSurfaceNotice): `showDeadSurfaceNotice` is `showNotice(refs.noticeEl, text)` (render/dead.ts:95); the same cases are src/terminal/notice.test.ts "un-hides the target and sets its text" (:24), "auto-hides after exactly 5s" (:32), "passing null clears an already-shown notice immediately…" (:45), "calling with null when nothing was ever shown is a safe no-op…" (:54), "…a second outcome replaces a first and resets the auto-hide timer…" (:62).
- context #6 (mixed null/non-null): src/sessions/context.test.ts:38 "is unknown (defensive, protocol INV-2) when usedPct is null but totalInputTokens is populated".
- masthead #24 (warn at 60 vs 59.9): src/sessions/usage.test.ts "applies the 'warn' modifier at or above the 60% threshold and omits it below".

**b** rows deleted, not mine (render-tests / e2e-specs home them): masthead #2, #3, #8, #9, #16, #33; update section aria-busy pair, renderSettingsBadge removal, open() twice, close() when daemon down; dead "Resume enabled once bound"; actionerror "a later failure replaces an earlier one"; banner "adds .neutral" and "removes .neutral".

**c** rows: masthead #21/#22/#28/#30/#32/#34/#37 and update's six renderRestartImpact rows are the new tables above (#21 undefined, #22 [], #28 error kinds, #30/#32/#34/#37 selectNeedsRebuild + modelWeekOptions).

## Implementation Bugs

None.

## Notes

Component-level node-reuse and aria-busy claims moved to the render/E2E files other agents are editing. An intermittent `make web-lint` format error and a vite "command lock" on `npm run build` appeared while those agents had files mid-edit; both were green on re-run.

## Test Run Output

```
 Test Files  131 passed (131)
      Tests  3725 passed (3725)
unit-lint: clean   (make web-lint)
census grep for the seven files: no output
tsc --noEmit, npm run build: exit 0
```
