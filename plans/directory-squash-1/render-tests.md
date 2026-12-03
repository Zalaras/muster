# Render Tests: directory-squash-1

**Plan**: directory-squash-1
**Verdict**: authored
**Pack**: kb: pack 6329 words (budget 30000)

## Summary

Red-first. One test body, 16 instances (2 scenarios x 1512/1100 px x device scale 1, 1.5, 2, 2.2) in `web/render/focus.spec.ts`. Passing: 0 | Failing: 16 (all on assertion 1, as intended).

## Tests

| File | Test Name | Criterion | What It Verifies | Status |
|------|-----------|-----------|------------------|--------|
| `focus.spec.ts` | a short folder and branch show in full with sub-pixel room to spare (e1, REQ-1, REQ-2, REQ-3) [scenario width @scale] | e1 | RED: `.loc` max-width minus (widest `.rf`/`.rb` text Range + repo margin-right) >= 0.5 px. PINS (after the red line, so not yet reached today): slack <= 2 px; each line's text width <= its box width | fail (red) |

Measured today: `focus-header-tiny` cap 52.5009px over text 33.875px + margin 18.6259px (slack 0); `groups-focus-header` cap 72.8134px over text 54.1875px + margin 18.6259px (slack 0). Identical at every width and scale. The pin assertions follow the red one in the same test, so they are unexecuted until the fix; they are green by the research's numbers (slack 0 <= 2, text <= box).

## Fixtures used

- `focus-header-tiny`: the plain `api`/`main` session.
- `groups-focus-header`: the `muster`/`main` session.

## Handoff

None

## Notes

REQ-4 is pinned by the existing sweeps, which pass in this run (592 passed).

## Test Run Output

```
Error: cap 72.8134px over text 54.1875px + margin 18.6259px
Expected: >= 0.5   Received: 0
16 failed / 592 passed
```
