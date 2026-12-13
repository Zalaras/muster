# Maintainability review: sweep-2026-12-13-2

**Plan**: sweep-2026-12-13-2
**Verdict**: approved
**Cycle**: 1
**Pack**: kb: pack 18002 words (budget 30000)
**Scope**: 5 files from `git diff main...HEAD -- cmd internal web/src ':!*_test.go' ':!*.test.ts'` (79 insertions, 41 deletions; no Go change)

## Files

| File | Siblings opened | design: line | Size warnings | Result |
|------|-----------------|--------------|---------------|--------|
| web/src/sessions/usage.ts | context.ts, card.ts (exemplar named in sessions/CLAUDE.md), sections.ts, locationpanel.ts, format.ts | yes (first `design:` line) | none (`21-size.log`: `size-warn: 0 hits`) | pass |
| web/src/render/masthead.ts | update.ts, confirm.ts (render/CLAUDE.md exemplar), restartpanel.ts | yes (first `design:` line) | none | pass |
| web/src/features/updateview.ts | update.ts, updaterestart.ts, restartplan.ts, restartnotice.ts | yes (second `design:` line) | none | pass |
| web/src/features/update.ts | updateview.ts, updaterestart.ts | yes (second `design:` line) | none | pass |
| web/src/render/update.ts | confirm.ts, restartdialog.ts, masthead.ts | yes (second `design:` line) | none | pass |

### Per-file answers

- **Does it already exist?** I searched for each new function and for any shared array-equality helper:
  - `rg -n "re-adopted|plain-terminal" web/src --glob '!*.test.ts'` finds only `features/updateview.ts:142,145` among code. `restartImpactText` is the old `renderRestartImpact` body moved, not a second copy, and `render/update.ts` no longer has the old function.
  - `rg -n "Equal\(|every\(\(\w+, i\) => …\[i\]\)|some\(…\)" web/src --glob '!*.test.ts'` finds only `features/diffreviewui.ts:19` and `render/restartpanel.ts:49`. Both inline their element-wise comparison over DOM nodes or rows, and both were there before this branch. No shared `namesEqual`/`arraysEqual` helper exists for `selectNeedsRebuild` to have reused. The private `namesEqual` it replaces is deleted.
  - `rg -n "modelWeek|selectNeedsRebuild|restartImpactText|ModelWeekBuilt"`: each name has one definition and one caller.
- **Does it match its siblings?** `restartImpactText` has the same shape as `features/restartplan.ts`'s pure string producers (`restartConfirmLabel(now, queued): string`, `sessionsRunOlder(count): string`). `initRestartConfirm.open(bodyText: string)` now takes the computed value, which is what `render/CLAUDE.md` asks for ("a builder takes the computed value, never the raw data"). `render/masthead.ts` calling into `sessions/usage.ts` follows the pattern it already used for `buildUsageBucketViewModel`.
- **Shared state:** none was added. JS runs on one thread, and the model-week refs are still held by the caller (`features/usage.ts:40`), as the render-state rule in `render/CLAUDE.md` requires.
- **Layers:** `render/update.ts` drops its `../api/update` import and has no `../features` import. `render/masthead.ts` now imports fewer protocol types (`ModelWindow` is gone). No composition root is touched.
- **Patterns:** no factory, registry or strategy was introduced.
- **Diagram:** no new module or dependency edge. `render → sessions`, `features → api` and `features → render` all existed before this branch.

## Issues

### Critical

### Major

### Minor

### Notes

1. **[note]** In `web/src/sessions/usage.ts`, the single model-week readout gets three derive functions (`modelWeekOptions`, `selectNeedsRebuild`, `modelWeekStale`) and two types. The exemplar named in `sessions/CLAUDE.md` is "one view-model type, one derive function". The `design:` line gives its reason for keeping `modelWeekStale` separate ("different input: the fetch error"), so per the review rules this divergence is acceptable. A reader may still notice that both inputs come from the same `usage` object at the one call site (`render/masthead.ts:244,273`). They may also notice that `modelWeekStale`'s `stale` is just `title !== null`, so its two outputs carry one bit. `selectNeedsRebuild` is a different kind of function (it compares previous and next state), so keeping it separate is natural. No change is requested.
2. **[note]** In `web/src/sessions/usage.ts:88`, `modelWeekStale` declares its return type inline (`{ stale: boolean; title: string | null }`). Its neighbours in the same file name theirs (`UsageBucketViewModel`, `ModelWeekOptions`). This is a matter of taste and no change is requested.
3. **[note]** The `size` gate printed `NOTE node or web/node_modules/.bin/jscpd missing — TypeScript dupl skipped (npm ci in web/)`. TypeScript duplication was therefore not machine-checked this cycle. I did the duplication check by hand with the searches listed above.
4. **[note]** `render/masthead.ts`'s `renderUsageModelWeek` still takes the raw `Usage` protocol object and calls the `sessions/` helpers itself, rather than receiving a computed model. This was already the case before this branch, and the diff reduces the protocol surface there. No change is requested.
