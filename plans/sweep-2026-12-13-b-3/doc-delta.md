# Doc delta: sweep-2026-12-13-b-3

Seeded from plan.md § Doc Delta; the implementation log's one `doc-delta:` line adds nothing to it.
The names below are the ones the implementation chose.

No feature spec sentence changes: nothing either feature shows or does is different. The notes
spec's link sentence ("A click on a link in the rendered note opens it in a new tab") and the
reader spec's silence on link targets both stay true.

**diagram** (`docs/diagrams/web-components.md`, kb:diagram/web-components) — becomes true:
- a `markdown/` folder is the markdown owner (parse and sanitize, frontmatter, heading ids and
  outline, the diagram pass and the lazily loaded mermaid engine), entered through
  `markdown/render.ts` by the reader controller (`features/reader.ts`) and by notes' render module
  (`render/notes.ts`);
- a `popout/` folder is the pop-out pages' owner: `popout/start.ts` is the page start that `doc.ts`
  and `note.ts` call (theme, update-restart, the tick, the connection state, the socket client),
  and `popout/link.ts` holds the pure `?session=` link builders and parse that the reader
  controller and `features/noteswindows.ts` use;
- `render/reader.ts` builds the reader's structure itself through `render/readerstructure.ts`, and
  `index.html`/`doc.html` carry no reader markup.

Stops being true: `reader/` holding markdown rendering, frontmatter, slugging, the mermaid helpers
and the `?session=` parse; `render/` holding the diagram pass, the mermaid engine and the
frontmatter node builder; notes' render module importing the reader's folder; `doc.ts` and
`note.ts` each registering theme, update-restart, the tick, the connection state and the socket
themselves.

**directory guides** (hand-written halves, not generated): `web/src/reader/CLAUDE.md` and
`web/src/render/CLAUDE.md` were edited by web-impl with the move and `web/src/markdown/CLAUDE.md`
is new — check each against the tree. `web/src/popout/` has no guide; doc-reconcile decides
whether the two-module folder needs one. The reader guide's line that `query.ts` is shared with
`features/noteswindows.ts` stopped being true (the parse lives in `popout/link.ts`).

**ownership** (done by the orchestrator before the gates): the reader spec's `web:` globs name
`web/src/markdown/**` and `web/src/render/readerstructure.ts` in place of the three moved render
modules; the connection spec's `web:` gains `web/src/popout/**`.

**From the review cycles** (after the fix waves; the code is what moved, check each against the tree):
- `popout/link.ts` now also holds each page's own parse (`parseStandaloneQuery`, `parseNoteQuery`,
  `StandaloneTarget`), used by `doc.ts` and `note.ts`; the reader controller and
  `features/noteswindows.ts` use only the builders. The sentence above about who uses the parse is
  superseded by this one (code cycle-2 Note 1).
- `web/src/dom.ts` is the one element-construction helper as well as element lookup (`el`,
  `button`): the diff render modules, `features/diffviewer.ts`, `render/readerstructure.ts` and
  `render/railsections.ts` build through it. kb:diagram/web-components labels `dom.ts` "Element
  lookup" (code cycle-2 Note 1, maintainability cycle-2 Note 1).
- `web/src/markdown/CLAUDE.md`: `render.ts`'s entry is three functions (`renderMarkdownInto`,
  `rerenderMarkdownDiagrams`, `replaceHostContent`), and its invariant that the sanitized fragment
  is the only thing inserted into a host needs the exception `replaceHostContent` makes for a
  caller's own line (the empty-note line, the reader placeholder) (maintainability cycle-2 Note 2).
- `web/src/reader/CLAUDE.md:14` still reads "`zoom.ts` and `find.ts` join `slug.ts`'s old shape as
  exemplars" — history, and `slug.ts` is no longer in that folder (code cycle-1 Note 3).
- At directory granularity `popout/` and `features/` import each other (`features/reader.ts` and
  `features/noteswindows.ts` → `popout/link.ts`; `popout/start.ts` → three controllers) while the
  diagram says the graph is acyclic; at module granularity it is — `popout/link.ts` imports
  nothing (maintainability cycle-1 Note 2). Draw the two modules, not one folder node, if the
  folder node would close a loop.

## Diagrams

kb:diagram/web-components: updated — added `markdown/`, `popout/start.ts` and `popout/link.ts`, moved the reader's markdown and query parse off `reader/`, noted `dom.ts` construction and the readerstructure move.
