# Minor check: sweep-2026-12-13-b-3

Each agent-tagged Minor, the commit that answers it, and how its "what a fix must make true" was
read against the diff.

## Cycle 1 (fixed in the cycle's fix wave; the cycle-2 delta re-review read the same diff)

| Minor | Commit | Satisfied how |
|-------|--------|---------------|
| maintainability Minor 1 `[web-impl]` — `web/src/markdown/render.ts:passesByHost:host cleared behind owner` | ff08fbec | `markdown/render.ts` exports `replaceHostContent(host, ...nodes)`, which bumps the host's generation before replacing its children, so a pass in flight stops being current; `renderEmptyNote` (`render/notes.ts:39`) and `setReaderBody` (`render/reader.ts:613`) are its two callers and no other module clears a markdown host (`rg -n 'replaceHostContent' web/src`). Cycle-2 maintainability Note 3 (the entry is kept, so a theme pass on a cleared host runs over no diagrams) asks for no change. |
| maintainability Minor 2 `[web-impl]` — `web/src/popout/link.ts:docPopoutUrl:parse outside link owner` | ff08fbec, 19af732b | `parseStandaloneQuery`, `parseNoteQuery` and `StandaloneTarget` live in `popout/link.ts` beside the builders; `doc.ts:15` and `note.ts:3` import the parse from there; `popout/link.test.ts` imports only `./link`. |
| maintainability Minor 3 `[web-impl]` — `web/src/features/reader.ts:filelen:no size reason` | ff08fbec | Decisions carries the reason (one controller: `ReaderInstance` and the mount/dispose diff that constructs it share private instance state). The code bears it out: the file holds that pair plus `ReaderDeps`/`ReaderHandle`, and is 752 lines against 799 on `main`. The log's "770 on main" was wrong and is corrected in this commit (the orchestrator's wording fix). |
| maintainability Minor 4 `[web-impl]` — `web/src/markdown/render.ts:Frontmatter:unused re-export` | ff08fbec | The re-export is gone; `render.ts` exports `OutlineEntry` (used by `features/reader.ts`), its two option/result interfaces and three functions, each with a caller outside the folder. |

## Cycle 2 (the Minor wave after approval)

| Minor | Commit | Satisfied how |
|-------|--------|---------------|
| maintainability Minor 1 `[web-impl]` — `web/src/dom.ts:el:extraction left railsections element() copy` | db132d00 | `git diff 7dc145e0..HEAD -- web/src/render/railsections.ts`: the private `element(tag, className?)` is deleted and its 17 call sites call `dom.ts`'s `el`; `rg -n 'function element|createElement' web/src/render/railsections.ts` prints nothing. `el`'s second argument defaults to no attributes, so `el("input")` builds what `element("input")` did. The agent's shape search found no other copy and names the three className-taking helpers it left and why. Wave gate `--wave 1`: 14 lines, 0 failed; rail and groups render specs 101 passed. |
