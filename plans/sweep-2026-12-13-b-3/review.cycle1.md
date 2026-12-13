# Review: sweep-2026-12-13-b-3

**Plan**: sweep-2026-12-13-b-3
**Verdict**: needs-changes
**Cycle**: 1
**Gates**: 0 failed
**Parts**: code, browser, maintainability
**Part verdicts**: code needs-changes, browser approved, maintainability needs-changes

_Merged by orch-state.py merge-review; the verdict is computed from the parts and the gate run, never edited by hand._

## Correctness review

# Correctness review: sweep-2026-12-13-b-3

**Plan**: sweep-2026-12-13-b-3
**Part verdict**: needs-changes
**Cycle**: 1
**Pack**: kb: pack 35281 words (budget 30000)

## Requirements

| Req | Implemented | Tested | Status |
|-----|-------------|--------|--------|
| REQ-1 | Yes — `web/src/markdown/render.ts` `renderMarkdownInto` / `rerenderMarkdownDiagrams`; a per-host `WeakMap` holds generation + chain; instance ids and theme are read inside the owner; the reader's `diagramPass` and notes' `stampPass`/`data-note-instance` are gone | W2, W3 green (empty logs); R2 green | pass |
| REQ-2 | Yes — seven `git mv`s to `markdown/` under the plan's names; `render/diagramdialog.ts` and `reader/zoom.ts` stay | W9 (3 files, 69 tests), R2 | pass |
| REQ-3 | Yes — same sequence (split, parse+sanitize, outline ids, frontmatter prepended after the walk, `replaceChildren`, diagram pass); reader keeps `refindAfterDiagrams` after both passes and its `seq === fetchSeq` guard via `opts.isCurrent` | R2 (149), R1 (23), scoped E2E (83) | pass |
| REQ-4 | Yes — `render/notes.ts:renderNoteInto` runs `openLinksElsewhere(host)` after the owner renders; reader adds nothing; `markdown/` has no link option (no `target`/`_blank` outside comments) | R1 step "a link in the rendered note opens in a new tab" | pass |
| REQ-5 | Yes — `render/readerstructure.ts:buildReaderRoot` (sibling, as REQ-5 permits), `createElement`/`createElementNS`/`setAttribute`/text only; `buildReader(callbacks)` takes no template; both HTML templates deleted | W5 green; R2 | pass |
| REQ-6 | Yes — `popout/start.ts:bootPopout(app, handlers)`, `popout/link.ts` (`parseSessionParam`, `docPopoutUrl`, `notePopoutUrl`, same strings as before); `doc.ts` still boots only `if (reader)` | W1 (2 files, 18 tests), W6, W7 green | pass (edge case 1 untested — Major 1) |
| REQ-7 | Yes — `web/src/theme.ts:45` names `index.html`/`doc.html`/`note.html` | W8 green | pass |

## Build & Tests

E2E tests: pass (83, scoped to 10 files) · Daemon tests (race): skipped (no `.go` change; runs at Final Validation) · Web tests: pass (3637 in 126 files) · Render tests: pass (680) · Daemon build: pass · Web build: pass · Lint: pass (golangci 0 issues, web-lint, render-lint, e2e-lint clean) — all read from $GATES_LOG_DIR (`gates-sweep-2026-12-13-b-3-c1.out`: 37 lines, 0 failed, 3 warn-only)

## Acceptance Checks

| ID | Command | Result |
|----|---------|--------|
| R1 | `make web-build && cd web && npm run -s render:lint && npx playwright test -c playwright.render.config.ts render/notes.spec.ts` | pass (render-lint clean, 23 passed) |
| R2 | `make web-build && cd web && npx playwright test … render/reader.spec.ts render/reader-find.spec.ts render/reader-scratch.spec.ts render/notes-window.spec.ts render/notes-places.spec.ts render/theme.spec.ts` | pass (149 passed) |
| W1 | `cd web && npx vitest run src/popout src/features/noteswindows.test.ts` | pass (2 files, 18 tests) |
| W2 | `! rg -l 'from "marked"\|from "dompurify"' web/src -g '!web/src/markdown/**'` | pass |
| W3 | `! rg -n '\b(renderMarkdown\|buildFrontmatterNode\|renderDiagrams\|rerenderDiagrams\|mintDiagramInstance)\(' …` | pass |
| W4 | `make web-lint` | pass (deduped to the gates' web-lint line) |
| W5 | `! rg -n 'reader-template\|class="reader"' web/index.html web/doc.html web/src` | pass |
| W6 | `! rg -n '\.html\?session=' web/src -g '!web/src/popout/**' -g '!*.test.ts'` | pass |
| W7 | `! rg -n 'new WsClient\(\|createConnectionState\(\|setInterval\(\|initTheme\(\|initUpdateRestart\(' web/src/doc.ts web/src/note.ts` | pass |
| W8 | `rg -q 'note\.html' web/src/theme.ts` | pass |
| W9 | `cd web && npx vitest run src/markdown` | pass (3 files, 69 tests) |
| DOC | doc upkeep + Doc Delta vs what shipped | pass — sweep batch, so the `TODO.md` tick is the loop's on `main`; no `deviation:` lines, so no ADR owed; the one `doc-delta:` line says "none beyond the plan's"; the six ADR `files:` lists and the reader/connection `web:` globs follow the moves (`make check-kb` green, 0 problems). The Doc Delta's diagram claims hold against the tree; its "`render/reader.ts` builds the reader's structure itself" is already corrected in `doc-delta.md` to "through `render/readerstructure.ts`" |

## Reviewer-Verified Criteria

| ID | Criterion | Result | Evidence |
|----|-----------|--------|----------|
| RV1 | `buildReader`'s tree matches the deleted template node for node | pass | `git show main:web/index.html` 636-690 read against `render/readerstructure.ts`: section.reader → docbar (badge "plan", fname, path, chg > i[aria-hidden] + span.chgtext, a.ib target/rel "pop out ↗", button.arr data-role/aria-label/aria-expanded "›"), div.reader-notice role=status hidden, article.md tabindex=-1, div.find (button.fbtn.find-open hidden + SVG viewBox/width/height/fill/stroke/stroke-width/stroke-linecap/aria-hidden, circle cx/cy/r, path d; find-bar hidden with input type/class/data-role/aria-label/autocomplete/spellcheck, find-count role=status, ↑ ↓ ×), nav.rnav (claude-sum with car/lbl/chips>plan-chip "no plan"+tmp-chip, plan-slot, scratch-rows, sep, files-toggle > span.dir, input.filter placeholder "filter files…", tree, sep, outline-toggle "outline", outline), dialog.modal.diagram-modal (stage data-zoom="1.00" tabindex=0 > canvas; toolbar + − fit Close). Every element, attribute, text and order matches. Only inter-element whitespace text nodes are gone (see Notes) |
| RV2 | No comment, guide or stylesheet note under `web/src` names a moved module by its old folder | pass | `rg 'reader/(markdown\|frontmatter\|slug\|mermaid\|query)\|render/(frontmatter\|diagrams\|mermaid)\b\|query\.ts'` over `web/src` finds nothing; `style.css:1630` and `diagramdialog.ts` follow the move. One guide sentence still names `slug.ts` from `reader/CLAUDE.md` (Notes) |
| RV3 | `markdown/render.ts` is the only module of the folder `features/`/`render/` import a function from; no link option, no note/reader name | pass | `rg 'from "(\.\./)+markdown/'` → `features/reader.ts:27` and `render/notes.ts:2`, both `../markdown/render`; `features/reader.ts` imports `type OutlineEntry` through the entry; no `reader`/`note`/`target` identifier in `markdown/*.ts` outside comments |
| RV4 | `popout/`'s pure module imports nothing from `features/`, `render/` or the entries | pass | `web/src/popout/link.ts` has no `import` line |
| RV5 | `doc.ts` and `note.ts` remain composition roots that only wire | pass | `doc.ts`: parse, `createApp`, `mountStandaloneReader`, `if (reader) bootPopout(app, popoutWsHandlers)`; `note.ts`: `createApp`, `mountNotePage`, `bootPopout(app, noteWindowWsHandlers)` |
| RV6 | No kept test or render assertion checks that something is gone | pass | new `popout/link.test.ts` asserts round-trips and the parse table; the R1 step asserts href/target/rel present; moved Vitest files changed only their header comments |

## Hard-Rule Checklist

| # | Rule | Result |
|---|------|--------|
| 1 | Adapter boundary | pass — web-only diff, no Claude-Code-format field names |
| 2 | No terminal-output state parsing | pass — not touched |
| 3 | Non-blocking hook handler | pass — no daemon change |
| 4 | tmux `-L muster`; sizing | pass — not touched |
| 5 | No payload logging | pass — not touched |
| 6 | Empty-gauge honesty | pass — no gauge path touched |
| 7 | Identity on tmux target | pass — not touched |
| 8 | No settings trespass | pass — not touched |
| 9 | No real `claude` in tests | pass — no test launches a binary |

Web checks: no `innerHTML` in `markdown/`, `popout/`, `render/readerstructure.ts` or `render/notes.ts`; no new dependency; no second WebSocket client (one `new WsClient` per page, now in `popout/start.ts`); no colour, font or spacing literal added.

## Issues

### Critical

None.

### Major

1. **[render-tests]** Plan Edge Case 1 is not tested anywhere, although the plan claims R2 ("`reader.spec.ts`'s pop-out tests") covers it. No render or E2E test opens `doc.html` with no `?session=` or a malformed one. `rg -e UNKNOWN_SESSION_TEXT -e '"unknown session"' web/` finds only `src/reader/notice.ts`, `src/features/reader.ts` and `src/render/reader.ts`, and every `doc.html` URL in `web/render`/`web/e2e` carries `session=${…}`. This diff rewrote the `doc.ts` boot guard that this edge case depends on (`if (reader) bootPopout(app, popoutWsHandlers)`), so nothing would catch a regression in it. A fix must add a positive render assertion: `doc.html` loaded with a missing or malformed `?session=` shows the "unknown session" notice. To respect the developer's no-absence-tests ruling, it should not assert that a socket did not start. Put it in `web/render/reader.spec.ts` next to the pop-out test at :708 (as a row or step if one fits).
   id: web/render/reader.spec.ts:pop-out unknown session:edge case 1 untested | confidence: 90

### Minor

None.

### Notes

1. **[note]** The scoped E2E gate did not run `e2e/reader-search.spec.ts` or `e2e/update.spec.ts`, which the plan's Proof names as e8 guards. They drive the reader on the pop-out page, and `update.spec.ts:1199` covers the pop-out reloading after an update restart, which now goes through `bootPopout`'s `initUpdateRestart`. The scope NOTE lists 10 files without them. The full sweep at Final Validation runs them, so this blocks nothing. It only means the plan's guard claim was not met in this cycle.
2. **[note]** The built reader tree has no whitespace text nodes between elements, where the template did. Every container whose children were separated by whitespace is a flex box (`.docbar`, `.docbar .chg`, `.rnav .claude-sum`, `.find-bar`, `.modal-foot`; see `style.css:1363,1403,1879,1715,3888`), so the gaps never rendered. R2 and the scoped E2E are green. Whether the result matches on screen is `review-browser`'s call.
3. **[note]** For doc-reconcile: `web/src/reader/CLAUDE.md:14` reads "`zoom.ts` and `find.ts` join `slug.ts`'s old shape as exemplars". That describes history, and it names a module that is no longer in this folder.
4. **[note]** `note.ts` now mounts the note page before `initTheme`/`initUpdateRestart`. Before, it mounted after them. REQ-6 specifies this order. If `initTheme` emits `themeChanged` synchronously, `notespage.ts:76`'s listener calls `rerenderMarkdownDiagrams` on a host that has never rendered, and that returns a resolved promise, so nothing visible changes.
5. **[note]** Behaviour change inside the edge-case window the plan leaves untested (edge cases 3 and 4): a notes theme pass now waits for the pass in flight. Before, it re-stamped the host, which cancelled the initial pass. After `renderEmptyNote`, an in-flight pass writes only through `replaceWith`/`after` on detached `pre` nodes, and those are no-ops, so the screen does not change. Both are as REQ-1 intends.

## Browser review

# Browser review: sweep-2026-12-13-b-3

**Plan**: sweep-2026-12-13-b-3
**Part verdict**: approved
**Cycle**: 1
**Pack**: kb: pack 10506 words (budget 30000)
**Rig**: `make web-build build` at 8985115d (`bin/musterd`, dashboard from `internal/webui/assets`); per-test scratch daemons from `web/e2e/helpers/fixtures.ts` (data dir `$TMPDIR/muster e2e-1ae44237-*` with a space in the path, tmux socket `-S <data dir>/tmux.sock`, the shared E2E stub `claude`); headless Chromium through two throwaway `web/e2e/zz-rb-*.spec.ts` files under the gate lock, both deleted. The fixture's teardown removed every data dir and socket, and `git status --porcelain` shows nothing of mine.

## Method

This is a refactor that should change nothing on screen, so the oracle is **main's own dashboard against the same daemon**. I built `git archive main web` with `vite build` into a scratch directory. The "main" run serves that bundle by Playwright `context.route` overlay (`/`, `*.html`, `/assets/*`; the API and `/ws` are the real daemon) and the "branch" run serves this branch's bundle. Each run takes the same journey. The overlay needs `--disable-features=LocalNetworkAccessChecks…`, so both runs launch with it. `scriptSrc` confirms the two bundles differ (`index-fWtS6fl-.js` for main, `index-CuOd3im_.js` for the branch).

At each cell a capture walks the surface's DOM and records each element's tag, sorted attributes, `getBoundingClientRect` rounded to pixels, computed `display`/`visibility`/`opacity`/`color`/`fill`, its text, and for diagrams the SVG node count and first shape fill. I diffed the branch capture against main's.

**Result.** After removing scratch-path names, every element line matches main in every cell, boxes included. Only two kinds of difference remain:

- The template's whitespace-only text nodes are gone (`#ws`), with zero effect on any box.
- notes' `data-note-instance` attribute is gone.

The viewport was 1400×900 for the dashboard and 1100×800 for the pop-out. The gates log at `$GATES_LOG_DIR` has 0 failed lines (`03-web-build`, `33-e2e` 83 passed, `36-R2` 149 passed), so the app I drove is the one that ships.

## Matrix

| Req | Host | State | Claim | Result | Evidence |
|-----|------|-------|-------|--------|----------|
| REQ-5 | focus | no data (empty dir) | reader tree node-for-node as main's template; placed | pass | 61 element lines equal incl. boxes; host `.main` box equal |
| REQ-5 | focus | data | reader tree + docbar/nav/find/dialog as main | pass | 121 lines equal incl. boxes (pop-out link at 1003,101,71,19 in both) |
| REQ-5 | tiles | no data | reader tree as main | pass | 58 lines equal |
| REQ-5 | tiles | data | reader tree as main | pass | 117 lines equal (pop-out link 784,130,71,19 in both) |
| REQ-5 | pop-out | data | reader tree as main | pass | 121 lines equal; body text equal |
| REQ-5 | pop-out | daemon-down | tree + notice as main | pass | 112 lines equal; notice "musterd unreachable — showing last render", d=block v=visible o=1, box 0,29,1100,22 |
| REQ-5 | find (focus) | data | find icon visible, operable by pointer | pass | icon d=flex v=visible o=1 box 1115,133,29,25; click, type → "1 of 2" (`node`), "1 of 3" (`heading`), same as main |
| REQ-5 | pop-out | data | filter keeps keyboard focus across a tick | pass | reached by Tab; same `activeElement` after 1.3 s and after typing "rev"; tree filtered as main |
| REQ-1/3 | focus | data | frontmatter table, heading ids, outline, sanitizing, diagram, failure line | pass | ids `alpha-heading,beta-heading,gamma-heading`; outline equal; `<script>`/`onerror` never ran (`__pwned` null); "diagram not rendered: Parse error on line 4:" with the source kept; all equal to main |
| REQ-1/3 | focus | data → theme change | diagram re-rendered in the new theme | pass | first shape fill light `rgb(51, 51, 51)`, dark `rgb(211, 211, 211)`, both equal to main |
| REQ-3 | tiles / pop-out | data | diagram rendered | pass | inside the equal captures above (SVG node counts match) |
| REQ-1/3 | note panel (focus) | data | rendered note as main | pass | 24 lines equal apart from `data-note-instance` |
| REQ-1/3 | note panel | theme change | diagram re-rendered | pass | fill dark→light `rgb(51, 51, 51)` as main |
| REQ-1/3 | note hover tip (rail) | data | tip render as main | pass | 29 lines equal apart from `data-note-instance` |
| REQ-1/3 | note window (`/note.html`) | data | render as main | pass | 24 lines equal; body text equal |
| REQ-1/3 | note window | daemon-down | status shown | pass | `role=status` "musterd unreachable", same as main |
| REQ-4 | reader (focus) | data | link left as rendered | pass | `target`=null, `rel`=null (main same) |
| REQ-4 | note panel / tip / window | data | link opens in new tab | pass | each `_blank`, `noopener noreferrer` (main same) |
| REQ-6 | focus → pop-out | data | doc link string unchanged | pass | `href` = `/doc.html?session=2&path=<encoded abs path>` identical to main after the scratch-dir rename |
| REQ-6 | note panel → window | data | note link string unchanged | pass | `/note.html?session=2`, same as main |
| REQ-6 | pop-out / note window | data | booted: theme, tick, connection, one socket | pass | `data-theme` set; status cleared from connecting; each page opened one `/ws`; the filter's focus survived the 1 s tick |
| REQ-6 / Edge 1 | `/doc.html?session=abc`, `/doc.html` | malformed | unknown-session notice, no socket | pass | "unknown session", 0 sockets, as main |
| REQ-6 | `/note.html?session=abc`, `/note.html` | malformed | as main | pass | "This session has been removed.", 1 socket, identical on main (not in the plan's Edge Cases) |
| REQ-6 | dashboard | daemon-down | banner prominent | pass | `role=alert` "musterd unreachable — …", d=block v=visible o=1, box 0,46,1400,32, equal to main |
| REQ-7 | — | — | comment only | N/A — no visible consequence | |
| REQ-2 | — | — | file moves | N/A — no visible consequence; covered by the REQ-1/3 rows | |
| Edge 2 | focus | file switched mid-pass | old pass never touches the new body | pass | after opening the mermaid file and switching to `TODO.md`, held 4 s: 0 figures, 0 svgs, `fname` TODO.md |
| Edge 3 | note panel | theme change right after a note render | settled diagram in the new theme | pass | after 3 s, one figure with fill `rgb(51, 51, 51)` (light), no duplicate figure |
| Edge 4 | note panel | note cleared after render | empty line, nothing redrawn | pass | after 4 s: "No note yet. Click to write one (markdown).", 0 figures |
| Edge 5 | — | — | path round trip | N/A — W1 logic; the pop-out opened a path holding `/` correctly (row above) | |
| §6/§7 | all hosts | all | honesty / terminal rules | pass | daemon-down surfaced in all three pages; no reader or notes surface touches a terminal |

## Issues

### Critical

None.

### Major

None.

### Minor

None.

### Notes

1. **[note]** Not measured:
   - the note panel opened from a **tile's** note glyph;
   - the tiles strip's note marker tip.

   The panel and tip share one render path (`render/notes.ts`), which I measured in the Focus panel, the rail tip and the note window.
2. **[note]** Edges 2–4 are races with no deterministic window. My runs show the settled result after a racing input, not proof that the race was hit. The plan already marks edges 3 and 4 untested.
3. **[note]** Two attributes changed in the live DOM, and neither is visible:
   - `data-note-instance` is no longer stamped on the note body;
   - the reader tree carries no whitespace text nodes.

   Every element box matched main exactly, so neither changes layout.

## Maintainability review

# Maintainability review: sweep-2026-12-13-b-3

**Plan**: sweep-2026-12-13-b-3
**Part verdict**: needs-changes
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
