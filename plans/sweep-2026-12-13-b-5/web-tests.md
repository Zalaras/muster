# Web Tests: sweep-2026-12-13-b-5

**Plan**: sweep-2026-12-13-b-5
**Verdict**: pass
**Pack**: kb: pack 27226 words (budget 30000)

## Summary

Red-first. New owner tests: 3 files red today (W1, W2, W3); edited rows of existing tests stay green.

## Tests

| File | Test Name | Criterion | What It Tests | Status |
|------|-----------|-----------|---------------|--------|
| `web/src/connection/words.test.ts` | the agreed words; every surface's connection text is built on the owner's words | W1 | three words pinned; each caller contains/equals them | red (assertion: owner module absent) |
| `web/src/render/notesglyph.test.ts` | noteGlyphClass | W2 | null -> `ng`, note / whitespace note -> `ng has` | red (assertion: owner module absent) |
| `web/src/sessions/format.test.ts` | plural and countOf: the one count wording | W3 | countOf 1/0/2, explicit plural, plural verb pair | red (`countOf`/`plural` not a function) |

## Handoff Received

None (red-first).

## Notes

- `notesview.test.ts`: "uses the agreed words" deleted (replaced by `words.test.ts` "the agreed words"); rows now pin literal texts, no wording constant imported.
- `reader/notice.test.ts`: reconnecting rows pin the full literal "musterd unreachable — showing last render".
- `card.test.ts`: the "note glyph: %s" rows (tileChromeModel glyphClass) deleted; replaced by `notesglyph.test.ts` rows.
- The two new-module tests load their owner with `import.meta.glob(..., { eager: true })` and `format.test.ts` reads the helpers off the module namespace, so the tree type-checks today (`npx tsc --noEmit` clean) and the red is an assertion. After the owners exist these can become plain imports.

## Test Run Output

```
FAIL words.test.ts (14 rows) - AssertionError: web/src/connection/words.ts exists: expected undefined to be defined
FAIL notesglyph.test.ts (3 rows) - AssertionError: web/src/render/notesglyph.ts exists: expected undefined to be defined
FAIL format.test.ts (7 rows) - TypeError: countOf/plural is not a function
Test Files 3 failed (3); Tests 24 failed | 80 passed
```
