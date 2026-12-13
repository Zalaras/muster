# Maintainability review: sweep-2026-12-13-b-3

**Plan**: sweep-2026-12-13-b-3
**Verdict**: needs-changes
**Cycle**: 1
**Pack**: kb: pack 17585 words (budget 30000)
**Scope**: 24 files from `git diff main...HEAD -- cmd internal web/src ':!*_test.go' ':!*.test.ts'` (plus `web/index.html`, `web/doc.html`, read for the removed reader template)

## Files

| File | Siblings opened | design: line | Size warnings | Result |
|------|-----------------|--------------|---------------|--------|
| web/src/doc.ts | note.ts, main.ts | yes (popout) | none | pass |
| web/src/note.ts | doc.ts, main.ts | yes (popout) | none | pass |
| web/src/features/noteswindows.ts | notes.ts, notespage.ts, reader.ts | yes (popout) | none | Minor 2 (parse half stays here) |
| web/src/features/reader.ts | readerfind.ts, readerscroll.ts, readerscratch.ts, notes.ts | yes | filelen 770 (main 799), no reason; Decisions says none reported | Minor 2, Minor 3 |
| web/src/markdown/CLAUDE.md | reader/CLAUDE.md, render/CLAUDE.md | n/a (guide) | none | doc — review-work's |
| web/src/markdown/render.ts | diagrams.ts, markdown.ts, frontmatternode.ts | yes | none | Minor 1, Minor 4 |
| web/src/markdown/diagrams.ts (moved) | mermaid.ts, mermaidengine.ts | yes (move) | none | pass |
| web/src/markdown/frontmatter.ts (moved, 100%) | frontmatternode.ts | yes (move) | none | pass |
| web/src/markdown/frontmatternode.ts (moved) | frontmatter.ts, render.ts | yes (move) | none | pass |
| web/src/markdown/markdown.ts (moved) | slug.ts, frontmatter.ts | yes (move) | none | pass |
| web/src/markdown/mermaid.ts (moved) | mermaidengine.ts, diagrams.ts | yes (move) | none | pass |
| web/src/markdown/mermaidengine.ts (moved) | mermaid.ts, diagrams.ts | yes (move) | none | pass |
| web/src/markdown/slug.ts (moved, 100%) | markdown.ts | yes (move) | none | pass |
| web/src/popout/link.ts | features/reader.ts, features/noteswindows.ts | yes | none | Minor 2 |
| web/src/popout/start.ts | main.ts, doc.ts, note.ts, confirm/dialog.ts | yes ("as the plan chose") | none | Note 2 |
| web/src/reader/CLAUDE.md | markdown/CLAUDE.md | n/a (guide) | none | doc — review-work's |
| web/src/reader/query.ts (deleted) | — | yes (moved to popout/link.ts) | none | pass |
| web/src/render/CLAUDE.md | — | n/a (guide) | none | doc — review-work's |
| web/src/render/diagramdialog.ts | reader.ts | n/a (comment) | none | pass |
| web/src/render/notes.ts | notespanel.ts, reader.ts | yes (render.ts line) | none | Minor 1 |
| web/src/render/reader.ts | readerfind.ts, diagramdialog.ts, readerstructure.ts | yes | filelen 658 (main 670), reason holds (readerstructure split out) | Note 3 |
| web/src/render/readerstructure.ts | diffrows.ts, terminalspanel.ts, tiles.ts, notespanel.ts | yes | none | Major 1 |
| web/src/style.css | — | n/a (comment) | none | pass |
| web/src/theme.ts | — | n/a (comment) | none | pass |

## Issues

### Critical

### Major
1. **[web-impl]** `web/src/render/readerstructure.ts:6` adds a second general element builder, `node(tag, attrs, ...children)` (with its own `button()` at :17), beside the existing one in `web/src/render/diffrows.ts:9`, `el(tag, className, text)` (with its own `button()` at :3). Both are "create a typed element, set its class, give it content". The `design:` line says `el` "cannot set attributes, so it was not reusable". But `docs/conventions.md` § Design, "Reuse before add", says: "What it finds is reused or generalised, never copied, whatever Decisions says." `el` already has a user outside its feature: `web/src/features/diffviewer.ts:13 import { el } from "../render/diffrows"`. With this change it also has a second capability user, so § Design "A capability with a second user gets its own owner" applies too.
   ```
   $ rg -n "function (el|node|button)\(" web/src
   web/src/render/diffrows.ts:3:export function button(text: string, className = "dv-btn"): HTMLButtonElement {
   web/src/render/diffrows.ts:9:export function el<K extends keyof HTMLElementTagNameMap>(
   web/src/render/readerstructure.ts:6:function node<K extends keyof HTMLElementTagNameMap>(
   web/src/render/readerstructure.ts:17:function button(attrs: Attrs, ...children: Child[]): HTMLButtonElement {
   $ rg -n "from \"\./diffrows\"|from \"\.\./render/diffrows\"" web/src
   web/src/render/diffcomment.ts:1  web/src/render/diffbody.ts:9  web/src/render/diffchrome.ts:3
   web/src/render/diffside.ts:2     web/src/features/diffviewer.ts:13
   ```
   A fix must make this true: one element-construction helper, generalised so it can set attributes, living in a shared owner outside the diff feature (`web/src/dom.ts` already holds the DOM helpers every feature shares), and both the diff modules and `readerstructure.ts` build through it. After the fix, `rg "function (el|node)\("` finds one definition.
   id: web/src/render/readerstructure.ts:node:second element builder | confidence: 82

### Minor
1. **[web-impl]** The markdown owner keeps per-host pass state (`web/src/markdown/render.ts:22`, `passesByHost`). Its generation is the only thing that makes an in-flight pass stop being current, yet two callers replace the host's children without telling it: `web/src/render/notes.ts:31` `renderEmptyNote` (`host.replaceChildren(line)`) and `web/src/render/reader.ts:608` `setReaderBody` (`refs.body.replaceChildren(p)`). The old `renderEmptyNote` cleared its stamp (`delete host.dataset["noteInstance"]`), so a pass still in flight stopped being current. That guard went away with the extraction and nothing replaced it. Concrete interleaving: `renderNoteInto(host, "```mermaid …")` starts pass gen 1 and awaits the lazy engine; the note is cleared, so `renderEmptyNote(host)` runs; the gen-1 pass resumes with `isCurrent()` still true and writes its figure into the detached `pre`. A later theme flip then runs `rerenderMarkdownDiagrams` on a host whose content the owner never rendered. Nothing visible breaks today (the writes land in detached nodes, and the `design:` line names the gap). The shape is still the one kb:lesson/extracted-reducer-must-own-every-write records: the extracted owner has to own every write to the state it tracks. A fix must make this true: clearing a host (note emptied, reader placeholder) goes through the markdown owner or tells it, so no earlier pass stays current for that host.
   id: web/src/markdown/render.ts:passesByHost:host cleared behind owner | confidence: 70
2. **[web-impl]** The pop-out link shape now has two homes. `web/src/popout/link.ts:6-12` builds `/doc.html?session=…&path=…` and `/note.html?session=…`, but each page's parse stays in a feature: `web/src/features/reader.ts:90` `parseStandaloneQuery` (reads `params.get("path")`) and `web/src/features/noteswindows.ts:20` `parseNoteQuery`. Both composition roots import their parse from a feature (`doc.ts:14`, `note.ts:3`). The new round-trip test shows the split: `web/src/popout/link.test.ts:2-3` has to import both parsers from `../features/…` to check its own builders. This breaks `docs/conventions.md` § Design, "One owner per concept" ("a wire shape … has one home"): the `path` key is written in `popout/link.ts` and read in `features/reader.ts`. A fix must make this true: each pop-out link's builder and its parse (session and path) live in `popout/link.ts`, and `doc.ts`/`note.ts`/the features import them from there.
   id: web/src/popout/link.ts:docPopoutUrl:parse outside link owner | confidence: 80
3. **[web-impl]** `web/src/features/reader.ts` is a touched file over the file-length threshold (`21-size.log`: `WARN web/src/features/reader.ts:1: file is 770 lines (threshold 500) (filelen)`), and Decisions gives no reason. Decisions instead says "No size warning kept on purpose (… nothing new reported for web/src in the output I filtered)", which the gate log contradicts (2 hits, both on touched files). `render/reader.ts`'s hit has a reason that holds (the structure moved out to a sibling). See `docs/conventions.md` § Design, "Size is read, not obeyed". A fix must make this true: Decisions carries a reason for the `features/reader.ts` warning that the code bears out, or the file is restructured. A split that only silences the warning does not count (kb:adr/process-size-linters-warn-never-fail).
   id: web/src/features/reader.ts:filelen:no size reason | confidence: 88
4. **[web-impl]** `web/src/markdown/render.ts:11` re-exports `export type { Frontmatter } from "./frontmatter"`, and nothing imports it. The only `Frontmatter` users are inside `markdown/`: `rg -n "Frontmatter\b" web/src --glob '*.ts'` outside `markdown/{frontmatter,frontmatternode,markdown}.ts` finds only this line. That leaves an unused surface on the folder's one entry, which `web/src/markdown/CLAUDE.md` says is the only module callers import. A fix must make this true: `render.ts` exports only what a caller uses.
   id: web/src/markdown/render.ts:Frontmatter:unused re-export | confidence: 90

### Notes
1. **[note]** For doc-reconcile: kb:diagram/web-components does not draw `markdown/` or `popout/`, and its `reader/` box still says "Markdown render … the ?session= parse". `doc-delta.md` already stages both.
2. **[note]** At the diagram's directory granularity, `popout/` creates a two-way edge with `features/`. `features/reader.ts` and `features/noteswindows.ts` import `popout/link.ts`, while `popout/start.ts:2-4` imports `features/connection`, `features/theme` and `features/updaterestart`. The diagram states "The graph is acyclic". The `design:` line says the folder shape is the plan's choice, so I raise no finding. If doc-reconcile cannot draw it acyclic, the shape is the orchestrator's to settle.
3. **[note]** `web/src/render/reader.ts:109` keeps `ReaderBody` as a one-member interface (`kind: "placeholder"`). The `design:` line gives the reason as keeping the six `setReaderBody` call sites in `features/reader.ts` unchanged. A reader will look for the other kinds.
4. **[note]** The gates' size run skipped TypeScript dupl (`21-size.log`: "jscpd missing — TypeScript dupl skipped"), so no test-body duplication was measured on this branch's moved or added Vitest files.
5. **[note]** For review-browser: `markdown/diagrams.ts:53` gives every host's figure a `.diagram-enlarge` button, but only the reader wires the dialog (`render/reader.ts:219`). The note's diagrams carry an enlarge control with nothing behind it. This predates the branch and the plan's `markdown/CLAUDE.md` keeps the dialog the reader's.
