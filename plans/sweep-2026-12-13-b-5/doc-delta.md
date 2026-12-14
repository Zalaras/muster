# Doc delta: sweep-2026-12-13-b-5

Seeded from plan.md § Doc Delta ("No doc change."); the implementation log's one `doc-delta:` line
is `doc-delta: none`. No feature spec sentence changes: every text and control reads as before
(review cycle 1's browser part measured each surface character for character).

**No sentence changes** in the connection, notes, reader, diff, rail, tiles, groups, actions or
update specs — check against the tree only where a spec names a module this branch moved a word
or a rule out of.

**diagram** (`docs/diagrams/web-components.md`, kb:diagram/web-components) — check against the
tree: `web/src/connection/` is a new folder with one module, `words.ts` (the three shared
connection words; it imports nothing), imported by `reader/notice.ts`, `render/diffcomment.ts` and
`features/` (`connection.ts`, `connectionhealth.ts`, `notesview.ts`, `diffbutton.ts`). The diagram
draws neither the folder nor those edges (review cycle 1, maintainability Note 4).
`render/notesglyph.ts` is a new render module of the notes feature (the note glyph's builder and
class rule, used by `features/notes.ts` and `render/tiles.ts`); `sessions/format.ts` gained
`plural` and `countOf`, imported by `features/diffbutton.ts`, `features/restartplan.ts`,
`features/restartnotice.ts` and `features/updateview.ts` — decide whether either changes a node or
an edge the diagram draws.

**directory guides**: `web/src/render/CLAUDE.md` and `web/src/sessions/CLAUDE.md` Owns lines were
edited by web-impl (the glyph module, the count wording). `web/src/connection/` has no guide —
doc-reconcile decides whether one module needs one.
