# Web Tests: sweep-2026-12-13-4

**Plan**: sweep-2026-12-13-4
**Verdict**: authored
**Pack**: kb: pack 16542 words (budget 30000)

## Summary

Tests created: 0 new | Passing: 319 (4 files) | Failing: 0. Red-first: five `// unit-lint: seam <why>` comments added; no assertion changed.

## Tests

| File | Test Name | Criterion | What It Tests | Status |
|------|-----------|-----------|---------------|--------|
| `dom.test.ts` | seam comments on `fakeRadio` and the element builder (2 casts) | W1 | the lint's seam escape has marked casts to honour; red until web-impl lands it (census below still lists 8 files) | red (lint), tests pass |
| `features/readerscroll.test.ts` | seam comment on the controller's scroll seam | W1 | same | red (lint), tests pass |
| `shortcuts.test.ts` | seam comment on matchShortcut input | W1 | same | red (lint), tests pass |
| `features/notify.test.ts` | seam comment on mocked buildNoticeCard return | W1 | same | red (lint), tests pass |
| the four files above | existing suites unchanged | W6 | stay green with the comments added (319 passed) | pass |

## Handoff Received

None

## Notes

None. `web/scripts/unit-lint.sh` untouched (web-impl owns it).

## Test Run Output

Red state of W1 (`sh scripts/unit-lint.sh --census`, no seam escape yet):

```
WARN  src/dom.test.ts: 2 hand-built DOM stand-in line(s)
WARN  src/features/diff.test.ts: 1 hand-built DOM stand-in line(s)
WARN  src/features/notify.test.ts: 3 hand-built DOM stand-in line(s)
WARN  src/features/readerscroll.test.ts: 1 hand-built DOM stand-in line(s)
WARN  src/features/theme.test.ts: 2 hand-built DOM stand-in line(s)
WARN  src/features/updaterestart.test.ts: 1 hand-built DOM stand-in line(s)
WARN  src/shortcuts.test.ts: 1 hand-built DOM stand-in line(s)
WARN  src/ws.test.ts: 1 hand-built DOM stand-in line(s)
unit-lint: census 8 of 126 test files build a DOM stand-in
```

Vitest on the four files: Test Files 4 passed, Tests 319 passed.
