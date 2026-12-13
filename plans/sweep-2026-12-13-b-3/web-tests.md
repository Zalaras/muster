# Web Tests: sweep-2026-12-13-b-3

**Plan**: sweep-2026-12-13-b-3
**Verdict**: pass
**Pack**: kb: pack 17164 words (budget 30000)

## Summary

Tests created: 1 new file (3 tests incl. 2 table rows) plus 3 moved files | Passing: 3637 (126 files) | Failing: 0

## Tests

| File | Test Name | Criterion | What It Tests | Status |
|------|-----------|-----------|---------------|--------|
| `web/src/popout/link.test.ts` | pop-out links round-trip through their page's parse (2 rows) | W1 | doc link (path with `/`, space, `&`) round-trips through `parseStandaloneQuery`; note link through `parseNoteQuery` | pass |
| `web/src/popout/link.test.ts` | a doc page without a path carries null | W1 | `parseStandaloneQuery` path null | pass |
| `web/src/popout/link.test.ts` | parseSessionParam (10 rows) | W1 | the table moved unchanged from `reader/query.test.ts` | pass |
| `web/src/markdown/{frontmatter,slug,mermaid}.test.ts` | unchanged (git mv) | W9 | pure markdown helpers | pass |

## Handoff Received

- `reader/frontmatter.test.ts`, `slug.test.ts`, `mermaid.test.ts`: `git mv` to `web/src/markdown/`, assertions unchanged; two comments naming old folders reworded.
- `reader/query.test.ts`: deleted. `parseSessionParam` table moved to `popout/link.test.ts`. Its `parseStandaloneQuery` copy of the same table was a second test of shared code and is dropped; its path case is covered by the doc-link round-trip row and the null-path test.
- `features/noteswindows.test.ts`: the `noteWindowUrl` round-trip is replaced by the note row in `popout/link.test.ts`; the `parseNoteQuery` copy of the table (a thin wrapper over `parseSessionParam`) is deleted, as it is covered once there. The `createNoteWindows` tests stay.

## Notes

None. No absence tests written.

## Test Run Output

```
npx tsc --noEmit: clean
npm test: Test Files 126 passed (126), Tests 3637 passed (3637)
npm run build: ok
make web-lint: unit-lint: clean
W1 (vitest run src/popout src/features/noteswindows.test.ts): 2 files, 18 tests passed
W9 (vitest run src/markdown): 3 files, 69 tests passed
```

## Fix Attempt 1 (review cycle 1)

**Changed**: `web/src/popout/link.test.ts` imports `parseStandaloneQuery` and `parseNoteQuery` from `./link` (they moved there from `features/reader.ts` and `features/noteswindows.ts` in the impl fix wave). Assertions unchanged; the three failing cases pass.

**Old `el`/`button` (diffrows -> dom.ts)**: no `*.test.ts` imports or calls them; `npx tsc --noEmit` clean. The generalised `el`/`button` only build DOM nodes, so no logic is falsifiable without a DOM; no tests added.

**Run**: tsc clean; `npm test` 126 files / 3637 tests pass; `npm run build` ok; `make web-lint` clean; W1 (18 tests) and W9 (69 tests) pass.
