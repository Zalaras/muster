# Web Tests: sweep-2026-12-13-b-2

**Plan**: sweep-2026-12-13-b-2
**Verdict**: pass
**Pack**: kb: pack 20287 words (budget 30000)

## Summary

Tests created: 0 new (4 re-homed) | Passing: 3656 | Failing: 0

## Tests

| File | Test Name | Criterion | What It Tests | Status |
|------|-----------|-----------|---------------|--------|
| `web/src/features/actionscopy.test.ts` | actionscopy — batchReport (REQ-27) (4 cases) | W1 | partial-result phrase: null when all done, fixed phrase for skipped/failed/both, never lists ids | pass |

## Handoff Received

- `groupscopy.test.ts`: the `batchReport` block removed and moved unchanged (title prefix now `actionscopy`) to `actionscopy.test.ts`; the repointed import dropped.
- `actionsunread.test.ts`: `closeAll: vi.fn()` dropped from the `render/confirm` mock to match `{ openEnd, openRemove }`.

## Notes

None. No logic without a test was named in the implementation log's Decisions.

## Test Run Output

```
Test Files  126 passed (126)
Tests  3656 passed (3656)
```
`npx tsc --noEmit` and `npm run build` exit 0.

## Fix Attempt 1 (review cycle 1)

**Verdict**: pass

Maintainability Minor 1 (`[web-tests]` half): the two describe blocks for the six batch Stop/Remove copy functions (W12 cases, rows unchanged in what they assert) moved from `web/src/features/groupscopy.test.ts` to `web/src/features/actionscopy.test.ts` (titles now `actionscopy — bulk Stop/Remove`); `groupscopy.test.ts` dropped the `./actionscopy` import web-impl added. No test deleted or added; count unchanged.

`npx tsc --noEmit` and `npm run build` exit 0; `npm test`: 126 files, 3656 passed.
