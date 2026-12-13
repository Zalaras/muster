# Doc Reconcile: sweep-2026-12-13-b-3

**Verdict**: reconciled
**Pack**: kb: pack 23490 words (budget 30000)
**Features derived**: reader, notes (plan header: reader, notes; touches connection, theme, diff, groups). The header did not widen; no spec sentence changed.

## Claims

| Feature | Claim | Verified against | Action |
|---------|-------|------------------|--------|
| reader, notes | `markdown/` is the markdown owner, entered through `markdown/render.ts` by the reader controller and notes' render module | `web/src/markdown/render.ts:replaceHostContent`, imports in `features/reader.ts`, `render/reader.ts`, `render/notes.ts` | diagram updated |
| connection | `popout/start.ts` is the pop-out page start used by `doc.ts` and `note.ts` | `web/src/popout/start.ts:bootPopout` | diagram updated |
| reader, notes | `popout/link.ts` holds the link builders and each page's parse, imports nothing | `web/src/popout/link.ts:docPopoutUrl,parseStandaloneQuery,parseNoteQuery` | diagram updated |
| reader | `render/readerstructure.ts` builds the reader structure | `web/src/render/readerstructure.ts` | diagram updated |
| reader | `reader/` no longer holds markdown, slug, mermaid or the `?session=` parse | `ls web/src/reader` | diagram updated, guide line removed |
| all | `dom.ts` is the element construction helper (`el`, `button`) | `web/src/dom.ts` | diagram label updated |

## Diagrams

| Diagram | Depicts (changed files) | Action |
|---------|-------------------------|--------|
| kb:diagram/web-components | `web/src/doc.ts`, `note.ts`, `markdown/*`, `popout/*`, `render/readerstructure.ts`, `dom.ts` and more | added `markdown/`, `popout/start.ts`, `popout/link.ts` nodes and edges (popout drawn as two modules to stay acyclic), re-described `reader/` and `dom.ts`, trimmed prose to the 300-word budget |

Directory guides: `web/src/reader/CLAUDE.md` (dropped the "`slug.ts`'s old shape" history line), `web/src/markdown/CLAUDE.md` (entry is three functions; `replaceHostContent` exception in the insertion invariant). `web/src/render/CLAUDE.md` already matched the tree. `popout/` gets no guide: two small modules covered by the diagram nodes.

## Contradictions
None

## For the orchestrator
None

## Checks
`make gen-kb && make check-kb`: `kb: 841 records, 34 features, 0 problem(s)` / `kb: all checks pass`. `doc-checks.py` prints no `kb:diagram/` line. Commit 8f4638da. No spec bodies touched.
