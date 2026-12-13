# Maintainability review: sweep-2026-12-13-b-3

**Plan**: sweep-2026-12-13-b-3
**Verdict**: approved
**Cycle**: 2
**Pack**: kb: pack 18595 words (budget 30000)
**Scope**: delta, `git diff 3c3b34b6..HEAD` (review_commits[1]). 16 non-test files under `web/src`.

## Delta

| Prior issue | Fix commit | Verified how |
|-------------|------------|--------------|
| Major 1: second element builder `node()`/`button()` in `render/readerstructure.ts` beside `el()`/`button()` in `render/diffrows.ts` | ff08fbec | `rg -n "function (el\|node)\(\|function (el\|node)<" web/src` returns only `web/src/dom.ts:61:export function el<K extends keyof HTMLElementTagNameMap>(`. `el(tag, attrs: string \| Attrs, ...children)` and `button(attrs, ...children)` now live in `dom.ts`, the shared DOM-helper module outside the diff feature. `diffrows.ts` no longer defines or exports them. `rg 'from "(\.\./\|\./)render/diffrows"\|from "\./diffrows"' web/src` finds only `diffbody.ts:2`, which imports row builders and no element helper. `readerstructure.ts:1`, `diffbody.ts`, `diffchrome.ts`, `diffcomment.ts`, `diffside.ts`, `diffrows.ts` and `features/diffviewer.ts` all import `el`/`button` from `../dom`. The string form keeps the diff call sites' className shape, and a `design:` line gives the reason. Fixed. |

Prior Minors 1–4 are the orchestrator's to check. Notes 3 and 4 below record what I saw while reading the delta.

## Files

| File | Siblings opened | design: line | Size warnings | Result |
|------|-----------------|--------------|---------------|--------|
| web/src/dom.ts | render/railsections.ts, render/terminalspanel.ts, render/tiles.ts, render/diffrows.ts | yes (fix 1, "one `el` generalised in `dom.ts`") | none | Minor 1 |
| web/src/render/readerstructure.ts | diffrows.ts, dom.ts | yes | none | pass (Major 1 fixed) |
| web/src/render/diffrows.ts | diffbody.ts, diffside.ts | yes | none | pass |
| web/src/render/diffbody.ts | diffrows.ts, diffchrome.ts | yes | none | pass |
| web/src/render/diffchrome.ts | diffbody.ts | yes | none | pass |
| web/src/render/diffcomment.ts | diffside.ts | yes | none | pass |
| web/src/render/diffside.ts | diffbody.ts | yes | none | pass |
| web/src/features/diffviewer.ts | diffbutton.ts, diffcomments.ts | yes | none | pass |
| web/src/markdown/render.ts | render/notes.ts, render/reader.ts, markdown/CLAUDE.md | yes ("pass-state stays private … `replaceHostContent`") | none | Note 3 |
| web/src/render/notes.ts | notespanel.ts, reader.ts | yes | none | pass |
| web/src/render/reader.ts | readerstructure.ts, notes.ts | yes | filelen 659, reason holds (structure moved to `readerstructure.ts`) | pass |
| web/src/popout/link.ts | start.ts, features/reader.ts, features/noteswindows.ts | yes | none | pass |
| web/src/features/reader.ts | readerfind.ts, readerscroll.ts, notes.ts | yes | filelen 752 (main 770), reason given | Note 4 |
| web/src/features/noteswindows.ts | notes.ts, notespage.ts | yes | none | pass |
| web/src/doc.ts | note.ts, main.ts | yes | none | pass (imports only) |
| web/src/note.ts | doc.ts, main.ts | yes | none | pass (imports only) |

## Issues

### Critical

### Major

### Minor
1. **[web-impl]** `web/src/dom.ts:61` turns `el(tag, className | attrs, ...children)` into the shared element builder. One older copy of the same idea was left un-migrated: `web/src/render/railsections.ts:107`, `function element<K extends keyof HTMLElementTagNameMap>(tag: K, className?: string)`, which does `document.createElement(tag)` and then sets `className` if one was given. It is called at `railsections.ts:123,126,129,142,158,161,163,165,166,167`. This breaks `docs/conventions.md` § Design "An extraction moves every copy" (kb:adr/process-extraction-moves-every-copy): the change that creates a shared owner `rg`s for every existing copy and moves each one onto it. The fix's own grep (`function (el|node)\(`) could not find this copy because it matched by name.
   ```
   $ rg -n "function (el|node|button|h|make|create)[A-Za-z]*<K extends keyof HTMLElementTagNameMap" web/src
   web/src/dom.ts:61:export function el<K extends keyof HTMLElementTagNameMap>(
   web/src/render/railsections.ts:107:function element<K extends keyof HTMLElementTagNameMap>(
   web/src/render/readerstructure.ts:5:function hiddenNode<K extends keyof HTMLElementTagNameMap>(   # wraps dom.el, not a copy
   ```
   A fix must make this true: `railsections.ts` builds its elements through `dom.ts`'s `el`, and no private `createElement`-plus-className helper remains. `railsections.ts` is outside this branch's diff, so moving it is the orchestrator's call, here or in a follow-up. This finding does not block.
   id: web/src/dom.ts:el:extraction left railsections element() copy | confidence: 78

### Notes
1. **[note]** For doc-reconcile: `docs/diagrams/web-components.md:65` labels `dom.ts` "Element lookup", and `dom.ts:1-3`'s header comment still describes the module as lookup helpers. It now also builds elements (`el`, `button`, `Attrs`, `Child`).
2. **[note]** For review-work (doc truth): `web/src/markdown/CLAUDE.md` names `render.ts`'s entry as `renderMarkdownInto` and `rerenderMarkdownDiagrams`, and `replaceHostContent` is now a third. Its invariant "The sanitized fragment from `markdown.ts` is the only thing inserted into a host" is no longer literally true either: `replaceHostContent` inserts caller nodes (the empty-note line, the reader placeholder).
3. **[note]** `markdown/render.ts:58` `replaceHostContent` bumps the host's generation but keeps its `passesByHost` entry. A later `rerenderMarkdownDiagrams` on a cleared host (a theme flip while the note is empty or the reader shows its placeholder) still chains a diagram pass with the new generation, over content the owner did not render. It finds no diagrams there, so nothing breaks. Dropping the entry on clear would make the owner's state match the host exactly. This is for the orchestrator's check of prior Minor 1.
4. **[note]** The size reason for `features/reader.ts` (752 lines) is that `ReaderInstance` and the mount/dispose that constructs it share private instance state. The file holds that pair plus `ReaderDeps`/`ReaderHandle`. I did not test whether the reason holds across all 752 lines. This is for the orchestrator's check of prior Minor 3.
5. **[note]** Two helpers named `button` now coexist in `render/`. `dom.ts`'s `button` builds an element. `render/tiles.ts:128`'s private `button(className, root)` is a lookup (`requireElement`). Someone reading `tiles.ts` will expect the builder.
6. **[note]** The gates' size run again skipped TypeScript dupl (`18-size.log`: "jscpd missing — TypeScript dupl skipped").
