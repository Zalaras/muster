# Correctness review: sweep-2026-12-13-b-3

**Plan**: sweep-2026-12-13-b-3
**Verdict**: needs-changes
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
