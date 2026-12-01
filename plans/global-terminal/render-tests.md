# Render Tests: Global terminal and terminal links

**Plan**: global-terminal
**Verdict**: pass
**Pack**: kb: pack 24470 words (budget 30000)

## Summary

Tests created: 4 | Passing: 4 | Failing: 0 (full sweep 569 passed)

## Tests

| File | Test | Criterion | Status |
|---|---|---|---|
| global-terminal.spec.ts | from Focus, choosing Terminal presses it alone... (R1, REQ-1, INV-2) | R1 | pass |
| global-terminal.spec.ts | from Tiles ... (R2) | R2 | pass |
| global-terminal.spec.ts | header + full-width pane at 1400 (R3) | R3 | pass |
| global-terminal.spec.ts | header + full-width pane at 1024 (R3) | R3 | pass |

## Fixtures used

empty, empty-tiles

## Implementation Bugs

None. The earlier usage.spec.ts:922 (E7) masthead overflow at 1280 px was fixed by web-impl in b53084d9; re-run after rebuild: 569 passed (3.1m), including E7 at 1280, 1440, 1512.

## Handoff

None (no needs-scenario).
