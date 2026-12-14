# Render Tests: sweep-2026-12-13-b-5

**Plan**: sweep-2026-12-13-b-5
**Verdict**: authored
**Pack**: kb: pack 26599 words (budget 30000)

## Summary

Red-first. Tests created: 0 new tests, 1 pin added as assertions in 2 existing tests | Passing: 23 (notes.spec.ts) | Failing: 0

## Tests

| File | Test Name | Criterion | What It Verifies | Status |
|------|-----------|-----------|------------------|--------|
| `notes.spec.ts` | the Focus glyph computes --fg and full opacity ... (R1, REQ-6) | R1 | Focus header glyph: aria-haspopup=dialog, aria-expanded=false, one svg with non-zero box, `use` href `#note-glyph` | pass (green today, by design) |
| `notes.spec.ts` | exactly the noted tiles show a full note glyph ... (R4, REQ-18, REQ-24) | R1 | same markup pin on every live tile's glyph | pass (green today, by design) |

Shared helper: `expectGlyphMarkup` in `web/render/helpers/notes.ts`.

## Fixtures used

- `notes`: Focus header glyph for noted and note-less sessions.
- `notes-tiles`: every live tile's glyph.

## Handoff

None

## Notes

`make render-test` stops at `tsc --noEmit` because web-tests' red files import modules not yet written (`./words`, `./notesglyph`). I built with `vite build` alone and ran `notes.spec.ts` under the gate lock. The full gate is red until web-impl adds those modules.

## Test Run Output

```
render-lint: clean
Running 23 tests using 4 workers
  23 passed (10.0s)
```
