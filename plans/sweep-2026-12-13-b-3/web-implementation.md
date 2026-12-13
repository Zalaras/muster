# Web Implementation: sweep-2026-12-13-b-3

**Plan**: sweep-2026-12-13-b-3
**Mode**: initial
**Pack**: kb: pack 31910 words (budget 30000), over budget

## Changes

| File | Action | What and Why |
|------|--------|--------------|
| `web/src/markdown/{markdown,frontmatter,slug,mermaid}.ts` | git mv from `reader/` | REQ-2 |
| `web/src/markdown/{frontmatternode,diagrams,mermaidengine}.ts` | git mv from `render/{frontmatter,diagrams,mermaid}.ts` | REQ-2 |
| `web/src/markdown/render.ts` | created | the one entry: `renderMarkdownInto`, `rerenderMarkdownDiagrams`, per-host pass bookkeeping (REQ-1) |
| `web/src/markdown/CLAUDE.md` | created | guide; the two `markdown.ts` invariants moved here |
| `web/src/render/notes.ts` | edited | calls the owner; new-tab step applied to the host after render (REQ-4) |
| `web/src/features/reader.ts` | edited | owner calls, no `diagramPass`, no template, link builder (REQ-1, 5, 6) |
| `web/src/render/reader.ts`, `render/readerstructure.ts` | edited, created | `buildReader(callbacks)`; the element tree is built in the sibling (REQ-5); `setReaderBody` is placeholder only |
| `web/index.html`, `web/doc.html` | edited | reader template deleted |
| `web/src/popout/link.ts` (git mv of `reader/query.ts`) | edited | `parseSessionParam`, `docPopoutUrl`, `notePopoutUrl` (pure) |
| `web/src/popout/start.ts` | created | `bootPopout(app, handlers)` |
| `web/src/doc.ts`, `web/src/note.ts`, `web/src/features/noteswindows.ts` | edited | mount then `bootPopout`; opener uses the builder (REQ-6) |
| `web/src/theme.ts`, `style.css`, `render/diagramdialog.ts`, `reader/CLAUDE.md`, `render/CLAUDE.md` | comments/guides | REQ-2, REQ-7 |

## Decisions

- design: `markdown/render.ts` keeps a `WeakMap<host, {generation, chain}>`: a new render bumps the generation (supersedes the older pass); a theme pass chains behind the host's pass in flight and captures the current generation, so it does not cancel the initial pass (the reader's prior rule, now both hosts'). Instance ids are minted per pass inside the owner. Precedent: the reader's `diagramPass` chain and notes' `stampPass`, both removed.
- design: no owner API to clear a host (`renderEmptyNote` just replaces children); an in-flight pass then writes into detached nodes. Edge cases 3 and 4 are untested per the plan. A theme pass on a never-rendered host resolves immediately.
- design: `render/readerstructure.ts` is a sibling of `render/reader.ts` (670 lines already). It has a local `node()` helper taking attributes; `render/diffrows.ts`'s `el(tag, className, text)` cannot set attributes, so it was not reusable (`rg "export function el\b"` found only that).
- design: `popout/` is `link.ts` (pure) and `start.ts` (controllers), as the plan chose; `link.ts` imports nothing. `ReaderBody` is now a one-kind interface rather than removed, to keep `setReaderBody` call sites unchanged.
- `note.ts` now mounts before `initTheme` (REQ-6 order, plan-specified); `doc.ts` unchanged in order.
- Sanctioned deviation of behaviour: none observed. R1 and the seven R2 specs: 172 passed.
- No size warning kept on purpose (`make size-warn` run; nothing new reported for web/src in the output I filtered).
- doc-delta: none beyond the plan's.

## Handoff

**Build status**: `npx tsc --noEmit` and `npm run build` fail on sanctioned test files only: `web/src/reader/frontmatter.test.ts`, `reader/slug.test.ts`, `reader/mermaid.test.ts` (move to `web/src/markdown/`, imports follow), `reader/query.test.ts` (`parseSessionParam` table moves beside `popout/link.ts`), `features/noteswindows.test.ts` (`noteWindowUrl` is gone; use `notePopoutUrl`, the round-trip moves to the popout test). `npx vite build` succeeds and the render specs ran against it.
**E2E smoke**: no spec authored
Checks: W2, W3, W5, W6, W7, W8 exit 0; `make web-lint` clean; R1 and R2 `172 passed (53.9s)` (notes, reader, reader-find, reader-scratch, notes-window, notes-places, theme). W1 and W9 wait on web-tests. `make check-kb` not run (generated trailers and spec globs are the orchestrator's).

## Fix Attempt 1 (review cycle 1)

**Failures addressed**: Major 1 (second element builder), Minor 1 (host cleared behind the markdown owner), Minor 2 (pop-out parse outside its link owner), Minor 3 (no size reason), Minor 4 (unused re-export).

**Changes made**:
- `web/src/dom.ts`: now owns `el(tag, attrs | className, ...children)` and `button(attrs | className, ...children)` (undefined and "" children skipped, so `el(tag, cls, undefined)` and an empty text still add no node, as the old `textContent` did). `diffrows.ts` lost its `el`/`button`; `diffbody/chrome/comment/side.ts`, `features/diffviewer.ts` and `readerstructure.ts` build through dom.ts (diff `button(text, class)` calls became `button(class, text)`). `rg "function (el|node)\(" web/src` finds only `dom.ts`'s `el`. Consumers of the old `diffrows` `el`/`button`, all repointed: diffbody, diffchrome, diffcomment, diffside, diffviewer.
- `web/src/markdown/render.ts`: new `replaceHostContent(host, ...nodes)` bumps the host's generation then replaces children; `render/notes.ts` `renderEmptyNote` and `render/reader.ts` `setReaderBody` use it. Unused `Frontmatter` re-export removed.
- `web/src/popout/link.ts`: now owns `StandaloneTarget`, `parseStandaloneQuery`, `parseNoteQuery` beside the builders; `features/reader.ts`, `features/noteswindows.ts`, `doc.ts`, `note.ts` import from it.

**Decisions**:
- design: one `el` generalised in `dom.ts` (where the shared DOM helpers live) rather than a second builder; `string` second arg keeps the 74 diff call sites unchanged.
- design: pass-state stays private to `markdown/render.ts`; clearing goes through its `replaceHostContent` rather than exporting the generation.
- Size, `web/src/features/reader.ts` (752 lines; 799 on main, 770 after this branch's first commit — the change shrinks it): the file is the one reader controller — `ReaderInstance` (fetch, per-session memory, subscriptions) plus the mount/dispose diff that constructs it; they share private instance state, so a split would only scatter that state. Kept on purpose; `render/reader.ts` (659) kept because its structure already moved to `readerstructure.ts`.

## Handoff (fix 1)

**Build status**: `npx tsc --noEmit` and `npm run build` fail on a sanctioned test file only: `web/src/popout/link.test.ts` imports `parseNoteQuery` from `../features/noteswindows` and `parseStandaloneQuery` from `../features/reader`; both now come from `./link`. `npx vite build` itself exits 0.
**Checks**: R1 and R2 (plus diff render specs) run against a fresh vite build: `228 passed (1.1m)`; `render-lint: clean`; Vitest: 3 failed, all in `link.test.ts` (same import cause).

## Fix Attempt 2 (review cycle 2)

**Failures addressed**: Maintainability Minor 1, `railsections.ts` private `element()` left un-migrated onto `dom.el`.
**Changes made**: `web/src/render/railsections.ts` deleted `element()`, imports `el` from `../dom`, and all 17 call sites use `el(tag, className)`. `writeHeaderTimer`'s local `el` renamed `timerEl` to avoid shadowing. Shape search (`createElement(<tag param>)`, functions taking a className): the only other hit is `diffrows.ts:16`, a bare `<ins>`/`<del>` with no className, not the same helper. `tiles.ts button()` queries an existing node; `terminalspanel.ts iconButton()` builds a glyph span child; `diffchrome.ts toggle()` wraps `dom.button`. None is a copy, all left.
**Checks**: `npx tsc --noEmit` exit 0; `make web-lint` clean; `make web-build` exit 0; rail + groups render specs `101 passed (25.2s)`.
**Decisions**:
design: one owner for the element builder: `dom.el` now serves `railsections.ts` too; precedent grep `createElement\((tag|name|kind|t|type)\)` found only dom.ts and diffrows.ts (not a copy).
