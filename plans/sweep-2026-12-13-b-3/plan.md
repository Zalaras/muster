# Plan: sweep-2026-12-13-b-3

**Format**: 2
**Status**: completed
**Shape**: refactor
**Work Type**: web
**E2E Scope**: none
**Fixture plan**: none
**Render fixtures**: notes
**Features**: reader, notes
**Touches**: connection, theme, diff, groups
**Description**: Markdown rendering gets one owner (`web/src/markdown/`) that the docs reader and the session note both call; the reader's structure is built once in TypeScript instead of being written out in two pages; the two pop-out pages start through one owner (`web/src/popout/`) that also builds and parses their `?session=` links. Nothing the dashboard shows changes.

## Symptom

### e5 — Notes and the docs reader render markdown separately

- [ ] **Notes and the docs reader render markdown separately** — a session note and a file in the
  docs reader each put their own markdown rendering together (body, frontmatter table, diagrams), so
  a change to how markdown renders has to be made twice, and the two already differ: a link in a
  note opens a new tab, a link in the reader does not. Expected: one markdown owner that both call,
  so the same markdown renders the same in both, with any difference (such as link targets) an
  explicit option of that owner (`docs/conventions.md` § Design, a second user gets its own owner).
  Filed 2026-12-13.

No GitHub issue.

### e8 — The docs reader's layout exists twice

- [ ] **The docs reader's layout exists twice** — the reader's page structure is written out in both
  the dashboard page and the pop-out docs page, so every reader layout change has to be made twice.
  Expected: one owner builds the reader's structure for both. From the isolation audit (`plans/_audit/isolation-2026-12/report.md`). Filed 2026-12-13.

No GitHub issue.

### e15 — Pop-out pages each repeat the dashboard's startup

- [ ] **Pop-out pages each repeat the dashboard's startup** — the docs and note pop-out pages each repeat the same startup steps (theme, update restart, clock, connection, socket), and their `?session=` links are built in two places. Expected: one pop-out owner that starts a page and builds its link, which both pages and their openers use. From the isolation audit (`plans/_audit/isolation-2026-12/report.md`). Filed 2026-12-13.

No GitHub issue.

## Findings

Full research, `## Answers` included: `plans/sweep-2026-12-13-b/research/e5.md`,
`plans/sweep-2026-12-13-b/research/e8.md`, `plans/sweep-2026-12-13-b/research/e15.md`. The agents
read those files for the per-line detail; what binds is below. Every ownership check of the checks
block was run on today's tree before this plan was written and is red there (W2–W7); the hit
counts are given per entry and the matching lines are quoted in the research files (a plan may not
spell a pattern its own checks ban).

### e5

**Reproduced** (this plan, today's tree): W3 prints 16 lines — the five pieces' three definitions
and their calls in two places, `web/src/features/reader.ts:365-376,488-492` with
`web/src/render/reader.ts:622`, and `web/src/render/notes.ts:34-59`; W2 prints the two modules that
import the parser and the sanitizer, one in the reader's folder and one in the shared render folder
(`research/e5.md` § Reproduced quotes the lines).

**Cause.** `render/notes.ts:39-47` (`renderNoteInto`) was added by session-notes (83b3c756) as the
second user of the reader's markdown pieces and borrowed them in place instead of extracting an
owner, so the sequence — parse and sanitize, prepend the frontmatter node, insert, start the diagram
pass — exists once there and once split across `features/reader.ts:365-379` and
`render/reader.ts:615-625` (`setReaderBody`). Each also keeps its own pass bookkeeping: the reader a
`diagramPass` chain and a fetch-sequence guard, notes a `data-note-instance` stamp.

**What did not hold.** The TODO entry expects link targets to become "an explicit option of that
owner". The developer ruled otherwise (below): how a link opens is not rendering, so it is not an
option of the owner.

**Developer's answers (2026-12-13)**: Q1 — "How it opens is not the renderer functionality so
leave it." Reader links keep their current behaviour; notes keeps its own new-tab step, outside the
owner. Q2 — "Diagram is specific to rendering in markdown so yes": the diagram pass and the mermaid
engine move into the markdown owner; the enlarge dialog (`render/diagramdialog.ts`) and its zoom
arithmetic (`reader/zoom.ts`) stay in the reader. No test or render assertion that checks something
is gone; existing tests are the guards; a plan-time `! rg` line in the checks block may stay.

### e8

**Reproduced** (research): `diff <(sed -n 636,690p web/index.html) <(sed -n 27,81p web/doc.html)`
prints nothing — two identical 55-line copies of the reader's `<template>`; every reader change
since the feature landed (four commits) edited both. Today's tree: W5 prints 9 lines — the two
templates (`web/index.html:636`, `web/doc.html:27`), the lookup by id at
`web/src/features/reader.ts:673` and four comment or error-text mentions in
`web/src/render/reader.ts`.

**Cause.** `web/src/render/reader.ts:176` `buildReader` takes the template as a
parameter instead of owning the structure, so each Vite page must ship its own copy.

**What did not hold.** The research's red Proof — a render assertion that neither page carries a
reader template — was refused by the developer (below). The entry has no new test.

**Developer's answers (2026-12-13)**: Q1 — built in TypeScript in the reader's render module
(`createElement` and attributes, as `render/notespanel.ts` builds the note panel); no build-time
HTML include. Q2 — no absence test: "I don't want tests that see if something is gone that's just
a waste." The existing reader specs, in all three hosts, are the guards.

### e15

**Reproduced** (this plan, today's tree): W7 prints 10 lines — the same five start steps (theme,
update-restart, the one-second tick, the connection state, the socket client) at
`web/src/doc.ts:28-35` and `web/src/note.ts:12-20`; W6 prints the two link builders,
`web/src/features/reader.ts:608` and `web/src/features/noteswindows.ts:21`; W8 finds no mention of
the note page in `web/src/theme.ts` (`research/e15.md` § Reproduced quotes the lines).

**Cause.** b5c45d34 (popped-out-note-enhance) added `note.ts` by copying `doc.ts`; each opener
builds its own link. The parse side is already shared, but from the reader's folder:
`parseSessionParam` in the reader's `query.ts`, imported by `features/noteswindows.ts` — one feature
importing another's folder. `web/src/theme.ts:45` names two of the three HTML files that carry the
theme-hint script.

**What did not hold.** The research recommends one file, `web/src/popout.ts`, for both the page
start and the link builder, and leaves placement to the implementer. One file does not fit: the
start imports three controllers (`features/theme`, `features/updaterestart`,
`features/connection`), and the link builder is imported by `features/reader.ts` and
`features/noteswindows.ts` — so two feature modules, one of them pure and unit-tested with no DOM,
would import a root module that imports controllers. No feature module does that today
(`rg -n '^import .* from "\.\./(wsapp|main|doc|note)"' web/src/features web/src/render
web/src/reader web/src/sessions` finds one test file and no production module). The owner is
therefore a capability folder, `web/src/popout/`, with the page start and the pure link half as two
modules (`docs/conventions.md` § Design: pure and DOM halves side by side), and the `?session=`
parse moves into its pure half beside the builders — the research's own named alternative ("so
build and parse share one module").

**Developer's answer (2026-12-13)**: go, with the recommendations (one pop-out owner).

## Requirements

### Must Have

- **REQ-1**: Markdown rendering has one owner, the capability folder `web/src/markdown/`, with one
  entry module, `markdown/render.ts`, that the reader and notes both call and nothing else reaches
  past. Its `renderMarkdownInto(host, text, opts?)` does the whole sequence — split the frontmatter
  off, parse and sanitize the body, assign heading ids from the outline walk, prepend the
  frontmatter node after that walk, insert into `host` with `replaceChildren`, start the diagram
  pass with a fresh instance id and the current theme — and returns the outline and the pass's
  promise. Its `rerenderMarkdownDiagrams(host, opts?)` is the theme pass over `host`'s rendered
  diagrams and returns its promise. `opts.isCurrent` is the caller's extra "still wanted" test (the
  reader's: not disposed and the same file open). Pass bookkeeping is the owner's: instance ids
  are minted inside it, a newer pass on a host supersedes an older one, and a theme pass waits for
  the pass in flight on that host; neither caller keeps an instance counter, a host stamp or a
  pass chain of its own. No module outside the folder imports `marked` or `dompurify`, or calls
  the pieces (`renderMarkdown`, `buildFrontmatterNode`, `renderDiagrams`, `rerenderDiagrams`,
  `mintDiagramInstance`). (e5) → W2, W3
- **REQ-2**: Every piece moves into the owner, its pure and DOM halves side by side: from the
  reader's folder `markdown.ts`, `frontmatter.ts`, `slug.ts` and `mermaid.ts`; from the render
  folder `frontmatter.ts`, `diagrams.ts` and `mermaid.ts` (Affected Files gives each its new name).
  The diagram enlarge dialog (`render/diagramdialog.ts`) and `reader/zoom.ts` stay the reader's.
  (e5) → W9, R2
- **REQ-3**: What both hosts render is unchanged: the same frontmatter table or raw fallback,
  heading ids and outline, sanitizing, diagrams, diagram failure line and theme re-render as today,
  in the reader (Focus, tile, pop-out page) and in a note (panel, hover tip, note window). The
  reader's find still re-runs after a diagram pass settles, and a reader pass for a file no longer
  open still never touches the body. (e5) → R2, W9
- **REQ-4**: How a link opens is the caller's, not the owner's. A link in a rendered note still
  opens in a new tab (`target="_blank"`, `rel` with `noopener`), set by notes after the owner has
  rendered; a link in the reader is left as rendered, as today. The owner has no link option.
  (e5) → R1
- **REQ-5**: The reader's structure has one owner: `web/src/render/reader.ts` (or a sibling
  render module it calls, if the size warning asks for one) builds the reader's element tree in
  TypeScript with `createElement`/`createElementNS`, attributes and `textContent` — no `innerHTML`
  — and `buildReader` takes no template. Neither `web/index.html` nor `web/doc.html` carries the
  reader's markup. The tree is what the template held: the same elements in the same order with
  the same classes, `data-role`s, roles, ARIA attributes, initial `hidden` states, text and the
  find button's icon. (e8) → W5, R2
- **REQ-6**: The pop-out pages have one owner, the capability folder `web/src/popout/`. Its start
  module exports `bootPopout`, which takes the app and the page's handler set (`popoutWsHandlers`
  or `noteWindowWsHandlers`, which stay in `wsapp.ts`), registers theme and update-restart, starts
  the one-second render tick with a first render, builds the connection state and starts the one
  socket client. `doc.ts` and `note.ts` each mount their page and then call it; `doc.ts` still
  starts nothing when the session id did not parse. Its pure link module builds both links — the
  doc page's (`/doc.html`, then `?session=<id>&path=<encoded path>`) and the note page's
  (`/note.html`, then `?session=<id>`), the same strings as today — and holds the `?session=`
  parse (`parseSessionParam`, moved from the reader's `query.ts`). The reader's pop-out link and
  the note window opener use the builders; `parseStandaloneQuery` and `parseNoteQuery` use the
  parse. No other module under `web/src` spells one of those links, and neither entry constructs
  a socket client, a connection state or a tick itself. (e15) → W1, W6, W7
- **REQ-7**: The comment at `web/src/theme.ts:45` names all three pages that carry the theme-hint
  script (`index.html`, `doc.html`, `note.html`). The three inline scripts stay as they are — that
  duplication is deliberate. (e15) → W8

## Affected Files

### Web (web-impl)

New: `web/src/markdown/` — `render.ts` (the entry), `markdown.ts`, `frontmatter.ts`,
`frontmatternode.ts`, `slug.ts`, `mermaid.ts`, `diagrams.ts`, `mermaidengine.ts`, `CLAUDE.md`;
`web/src/popout/` — the start module and the pure link module (names the implementer's, matching
the siblings). Moves are `git mv`, so history follows.

- `web/src/reader/markdown.ts` — REQ-2: moves to `markdown/markdown.ts`.
- `web/src/reader/frontmatter.ts` — REQ-2: moves to `markdown/frontmatter.ts`.
- `web/src/reader/slug.ts` — REQ-2: moves to `markdown/slug.ts`.
- `web/src/reader/mermaid.ts` — REQ-2: moves to `markdown/mermaid.ts`.
- `web/src/render/frontmatter.ts` — REQ-2: moves to `markdown/frontmatternode.ts`.
- `web/src/render/diagrams.ts` — REQ-1, REQ-2: moves to `markdown/diagrams.ts`; instance minting
  and the current-theme read become the owner's own.
- `web/src/render/mermaid.ts` — REQ-2: moves to `markdown/mermaidengine.ts`.
- `web/src/render/notes.ts` — REQ-1, REQ-4: `renderNoteInto` and `rerenderNoteDiagrams` call the
  owner; `stampPass` and the four markdown imports go; the new-tab step stays here, applied to the
  host after the owner has rendered.
- `web/src/features/reader.ts` — REQ-1, REQ-3: the body render and the theme pass call the owner
  and keep its outline and promises (`:365-379`, `:479-495`); the `diagramPass` chain goes. REQ-5:
  the template lookup (`:673`) and the `template` threaded through `ReaderInstance`
  (`:165`, `:179`, `:683`) go. REQ-6: `popOutHref` (`:608`) comes from the link builder;
  `parseStandaloneQuery` (`:92`) takes the parse from `popout/`.
- `web/src/render/reader.ts` — REQ-1: `setReaderBody` keeps only the placeholder (its fragment
  branch, the `ReaderBody` fragment kind and the `buildFrontmatterNode` import go). REQ-5:
  `buildReader` builds the tree and drops the `template` parameter; the header comment and the
  three later mentions of the template (`:36`, `:173`, `:179`) follow.
- `web/src/render/diagramdialog.ts` — REQ-2: stays; only a comment naming the moved file follows.
- `web/index.html` — REQ-5: the reader template (`:636-690`) is deleted.
- `web/doc.html` — REQ-5: the reader template (`:27-81`) is deleted; the page is its host div and
  script, like `web/note.html`.
- `web/src/doc.ts` — REQ-6: mounts, then starts through `popout/` with `popoutWsHandlers` when a reader mounted.
- `web/src/note.ts` — REQ-6: mounts, then starts through `popout/` with `noteWindowWsHandlers`.
- `web/src/features/noteswindows.ts` — REQ-6: its link builder goes; `createNoteWindows` and
  `parseNoteQuery` use `popout/`.
- `web/src/reader/query.ts` — REQ-6: `parseSessionParam` moves into `popout/`'s pure module; the
  file goes.
- `web/src/theme.ts` — REQ-7: the comment at `:45-46`.
- `web/src/style.css` — REQ-2: the comment at `:1630` naming the mermaid engine's old home follows the move
  (comment only).
- `web/src/reader/CLAUDE.md`, `web/src/render/CLAUDE.md` — REQ-2, REQ-6: their **Owns** lines stop
  naming the moved modules; the reader guide's two invariants about `markdown.ts` (not
  Vitest-importable; the sanitized fragment is the only thing inserted) move to
  `web/src/markdown/CLAUDE.md` with the files they describe. The kb trailers are generated — never
  hand-edited.

Sanctioned test-file breakage (web-impl's Handoff names each; web-tests repairs them):
`web/src/reader/frontmatter.test.ts`, `web/src/reader/slug.test.ts`,
`web/src/reader/mermaid.test.ts`, `web/src/reader/query.test.ts`,
`web/src/features/noteswindows.test.ts`.

### Tests (web-tests, render-tests — not web-impl)

- `web/render/notes.spec.ts` — render-tests, before the implementation: the R1 pin (see Proof).
- `web/src/reader/frontmatter.test.ts`, `web/src/reader/slug.test.ts`,
  `web/src/reader/mermaid.test.ts` — web-tests, after green: move beside their modules in
  `web/src/markdown/`, unchanged in what they assert.
- `web/src/reader/query.test.ts`, `web/src/features/noteswindows.test.ts` — web-tests, after
  green: the `parseSessionParam` table and the link round-trip move to a test beside `popout/`'s
  pure module (see Proof, W1); what stays in each file is what still tests that file's own module.

### Records (orchestrator, after the implementation, before the gates)

- `docs/features/reader/spec.md` frontmatter `web:` — `web/src/markdown/**` replaces the three
  `web/src/render/` globs of the moved modules.
- `docs/features/connection/spec.md` frontmatter `web:` — gains `web/src/popout/**` (shared entry
  plumbing, like the socket client and `web/src/main.ts`).
- `files:` lists (path metadata only, no decision text) of
  `docs/adr/reader-diagram-failure-keeps-source-with-reason.md`,
  `docs/adr/reader-diagram-svg-crosses-dompurify.md`,
  `docs/adr/reader-diagrams-mermaid-12-bundled-lazily.md`,
  `docs/adr/reader-diagram-theme-maps-to-builtin-themes.md`,
  `docs/adr/reader-frontmatter-flat-table-raw-fallback.md`,
  `docs/adr/reader-diagram-enlarge-is-a-zoomable-modal.md` (it lists the two HTML pages for the
  dialog's markup, which now lives in `web/src/render/reader.ts`). Then `make gen-kb`.

## Proof

Three refactors: no display changes, so no display assertion can be red today, and the developer
refused tests that only check something is gone. Each entry's red-today proof is its ownership
check lines, run by the orchestrator before (quoted in Findings) and after; no agent writes them.

- **e5, ownership, red today and green after** — W2, W3.
- **e5, pin, green today and after** — written by **render-tests** before the implementation, in
  `web/render/notes.spec.ts`, as a step or row of the test that already renders arbitrary note
  markdown in the note view (the R9 test "a note with malformed frontmatter and a broken mermaid
  fence renders the reader's fallbacks…" or its nearest neighbour): a note whose text holds
  `[x](https://example.com)` shows a link with `target="_blank"` and a `rel` containing `noopener`.
  It pins the notes spec's sentence "A click on a link in the rendered note opens it in a new tab",
  which no test holds today and which this move rewires (the step moves from the fragment to the
  host). Green on today's tree by design — a pin, not a diagnosis; a red run today is `blocked`.
  (R1)
- **e5, guards, unchanged** — `web/render/reader.spec.ts` (sanitizer cases, frontmatter, diagrams,
  the pop-out page), `web/render/reader-find.spec.ts`, `web/render/reader-scratch.spec.ts`,
  `web/render/notes.spec.ts`, `web/render/notes-window.spec.ts`, `web/render/notes-places.spec.ts`,
  `web/render/theme.spec.ts` (R2); the moved Vitest files (W9); the scoped E2E gate over the reader
  and notes specs (`reader.spec.ts`, `reader-mermaid.spec.ts`, `notes*.spec.ts`).
- **e8, ownership, red today and green after** — W5. Guards: R2 and the scoped E2E gate
  (`reader.spec.ts`, `reader-search.spec.ts`, `update.spec.ts`, `resilience.spec.ts` drive the
  reader in Focus, tiles and the pop-out page).
- **e15, ownership, red today and green after** — W6, W7; W8 (positive, red today).
- **e15, logic** — written by **web-tests** after green, in a test beside `popout/`'s pure module:
  one `it.each` table that both links round-trip through their page's parse
  (`parseStandaloneQuery` gives `{ sessionId, path }` back for a doc link whose path needs
  encoding; `parseNoteQuery` gives the id back for a note link), replacing the note-only round-trip
  at `web/src/features/noteswindows.test.ts:60-63`; and the `parseSessionParam` table moved from
  `web/src/reader/query.test.ts`, unchanged. It cannot be written first: the builders do not exist
  to import, and the doc link is an inline template today. (W1)

## Edge Cases

1. The pop-out docs page opened with no or a malformed `?session=`: the unknown-session notice
   shows and no socket, tick or theme controller starts, as today → R2 (`reader.spec.ts`'s
   pop-out tests)
2. A file is opened in the reader while the previous file's diagrams are still rendering: the old
   pass never touches the new body → R2 (existing reader diagram tests) and the scoped E2E gate
   (`reader-mermaid.spec.ts`)
3. The theme changes while a note's diagrams are still rendering: the theme pass waits for the
   pass in flight on that host, the reader's rule, now the owner's for both → untested: the window
   is the lazy mermaid import's, with no deterministic oracle at the render level; the settled
   theme re-render is covered for both hosts by `theme.spec.ts` and the notes specs
4. A note is cleared while its diagrams are still rendering: the empty-note line shows and the
   in-flight pass changes nothing on screen → untested: same timing window; the empty note is
   covered by the notes specs
5. A doc link whose path holds `/`, spaces or `&`: the path survives the round trip → W1

## Acceptance Criteria

### Automated Checks

```checks
R1 make web-build && cd web && npm run -s render:lint && npx playwright test -c playwright.render.config.ts render/notes.spec.ts
R2 make web-build && cd web && npx playwright test -c playwright.render.config.ts render/reader.spec.ts render/reader-find.spec.ts render/reader-scratch.spec.ts render/notes-window.spec.ts render/notes-places.spec.ts render/theme.spec.ts
W1 cd web && npx vitest run src/popout src/features/noteswindows.test.ts
W2 ! rg -l 'from "marked"|from "dompurify"' web/src -g '!web/src/markdown/**'
W3 ! rg -n '\b(renderMarkdown|buildFrontmatterNode|renderDiagrams|rerenderDiagrams|mintDiagramInstance)\(' web/src -g '!web/src/markdown/**' -g '!*.test.ts'
W4 make web-lint
W5 ! rg -n 'reader-template|class="reader"' web/index.html web/doc.html web/src
W6 ! rg -n '\.html\?session=' web/src -g '!web/src/popout/**' -g '!*.test.ts'
W7 ! rg -n 'new WsClient\(|createConnectionState\(|setInterval\(|initTheme\(|initUpdateRestart\(' web/src/doc.ts web/src/note.ts
W8 rg -q 'note\.html' web/src/theme.ts
W9 cd web && npx vitest run src/markdown
```

### Reviewer-Verified

- The element tree `buildReader` builds matches the deleted template node for node: order, tag,
  classes, `data-role`, `role`, ARIA attributes, `type`, `tabindex`, initial `hidden`, placeholder
  and text, and the find icon's SVG attributes (`git show main:web/index.html` lines 636-690 is the
  reference).
- No comment, guide or stylesheet note under `web/src` still names a moved module by its old
  folder.
- `web/src/markdown/render.ts` is the only module of the folder that `features/` and `render/`
  import a function from (a type import of `OutlineEntry` or `Frontmatter` through the entry is
  fine); the owner has no link-target option and no note- or reader-specific name in it.
- `web/src/popout/`'s pure module imports nothing from `features/`, `render/` or the entries, so
  `features/reader.ts` and `features/noteswindows.ts` reach no controller through it.
- `doc.ts` and `note.ts` remain composition roots that only wire
  (kb:adr/process-composition-roots-registration-only).
- No kept test or render assertion checks that something is gone (the developer's ruling).

## Doc Delta

No feature spec sentence changes: nothing either feature shows or does is different, and the notes
spec's link sentence and the reader spec's silence on link targets both stay true.

**diagram** (`docs/diagrams/web-components.md`, kb:diagram/web-components) — becomes true: a
`markdown/` folder is the markdown owner (parse and sanitize, frontmatter, heading ids and outline,
the diagram pass and the lazily loaded mermaid engine), entered through `markdown/render.ts` by
the reader controller and by notes' render module; a `popout/` folder is the pop-out pages' owner
(the page start that `doc.ts` and `note.ts` call, and the pure `?session=` link builders and parse
that the reader controller and `noteswindows` use); `render/reader.ts` builds the reader's
structure itself, and `index.html`/`doc.html` carry no reader markup. Stops being true: `reader/`
holding markdown rendering, frontmatter, slugging and the mermaid helpers, and the `?session=`
parse; `render/` holding the diagram pass, the mermaid engine and the frontmatter node builder;
notes' render module importing the reader's folder; `doc.ts` and `note.ts` each registering theme,
update-restart, the tick, the connection state and the socket themselves.

**guides** (`web/src/reader/CLAUDE.md`, `web/src/render/CLAUDE.md`, new
`web/src/markdown/CLAUDE.md`) — edited by web-impl with the move (Affected Files); doc-reconcile
checks them against the tree.

## Out of scope

- The theme-hint inline script in `web/index.html`, `web/doc.html` and `web/note.html` stays three
  copies: it must run before any bundle loads, and each copy says so.
- `docs/conventions.md:143` and `docs/adr/process-second-user-extracts-owner.md` keep
  `render/notes.ts` → `reader/markdown` as their worked example: it is the history the rule was
  written from.
- Whether a link in the docs reader should open in a new tab: the developer left it as it is.
- Test-side link literals (`web/render/helpers/reader.ts`, the E2E helpers) stay independent
  oracles of the link's shape.
