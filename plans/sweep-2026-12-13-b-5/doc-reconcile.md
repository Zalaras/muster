# Doc Reconcile: sweep-2026-12-13-b-5

**Verdict**: reconciled
**Pack**: not run (claims derived from the delta and the tree)
**Features derived**: connection (plan header: not compared; delta states no spec sentence changes)

## Claims

| Feature | Claim | Verified against | Action |
|---------|-------|------------------|--------|
| connection | No spec sentence changes; `web/src/connection/**` already in the spec's `web:` glob | `docs/features/connection/spec.md` frontmatter | none needed |

## Diagrams

| Diagram | Depicts (changed files) | Action |
|---------|-------------------------|--------|
| kb:diagram/web-components | `web/src/connection/words.ts`, `words.test.ts` and importers | added a `connection/` leaf node and three edges (features, render, reader); prose updated |
| kb:diagram/web-components | `web/src/render/notesglyph.ts`, `web/src/sessions/format.ts` | unchanged — inside `render/` and `sessions/`, edges already drawn |

## Contradictions
None

## For the orchestrator
None

## Checks
`make gen-kb`: all generated files fresh. `make check-kb`: 841 records, 34 features, 0 problem(s), all checks pass. `doc-checks.py` prints no `kb:diagram/` line. No spec touched. Diagram commit b382e32a.
