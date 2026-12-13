# Review: sweep-2026-12-13-b-3

**Plan**: sweep-2026-12-13-b-3
**Verdict**: approved
**Cycle**: 2
**Gates**: 0 failed
**Parts**: code, maintainability | skipped: browser
**Part verdicts**: code approved, maintainability approved

_Merged by orch-state.py merge-review; the verdict is computed from the parts and the gate run, never edited by hand._

## Correctness review

# Correctness review: sweep-2026-12-13-b-3

**Plan**: sweep-2026-12-13-b-3
**Part verdict**: approved
**Cycle**: 2
**Pack**: kb: pack 35281 words (budget 30000) (cycle 1's pack, not re-run; this delta changes no record)

Delta scope: `git diff 3c3b34b6..HEAD`. The commits are ff08fbec (impl fix wave), 19af732b and 8b021b22 (web-tests), 9b7218cb, 883e34b3 and d3f07beb (render-tests), 48d3a790 (Touches gains `diff`) and 7e183967 (comment pass). §3–§6 cover the files that diff touches: `web/src/{dom,doc,note}.ts`, `markdown/render.ts`, `popout/link{,.test}.ts`, `features/{reader,noteswindows,diffviewer}.ts`, `render/{notes,reader,readerstructure,diffbody,diffchrome,diffcomment,diffrows,diffside}.ts` and `web/render/reader.spec.ts`.

## Requirements

| Req | Implemented | Tested | Status |
|-----|-------------|--------|--------|
| REQ-1 | Yes. Unchanged from cycle 1, plus `markdown/render.ts:58` `replaceHostContent`: it bumps the host's generation before `replaceChildren`, so a pass still in flight gets `isCurrent() === false` and returns early (`diagrams.ts:94,139`). Its chain still resolves, so the reader's `refindAfterDiagrams` is not stranded | W2, W3 (empty logs); R2 150 passed | pass |
| REQ-2 | Yes (unchanged) | W9 (3 files, 69 tests) | pass |
| REQ-3 | Yes. `setReaderBody` now clears through `replaceHostContent` (`render/reader.ts:613`), with the same placeholder node | R2, scoped E2E 108 | pass |
| REQ-4 | Yes (unchanged) | R1 23 passed | pass |
| REQ-5 | Yes. `readerstructure.ts` builds through `dom.ts`'s `el`/`button`. The tree is identical (see RV1) | W5; R2 | pass |
| REQ-6 | Yes. `popout/link.ts` now also owns `StandaloneTarget`, `parseStandaloneQuery` and `parseNoteQuery`. `doc.ts:15` and `note.ts:3` import them from there, with bodies unchanged | W1 (2 files, 18 tests), W6, W7. Edge case 1 is now covered by `render/reader.spec.ts:724` | pass |
| REQ-7 | Yes (unchanged) | W8 | pass |

## Build & Tests

E2E tests: pass (108, scoped to 12 files) · Daemon tests (race): skipped (no `.go` change; the suite runs at Final Validation) · Web tests: pass (`web-test` proven against this tree at 23:29:18; web-tests log: 3637 tests in 126 files) · Render tests: pass (proven at 23:29:18; R1 23, R2 150) · Daemon build: pass · Web build: pass · Lint: pass (golangci 0 issues, web-lint, render-lint, e2e-lint clean). All read from $GATES_LOG_DIR: `gates-sweep-2026-12-13-b-3-c2.out` has 37 lines, 0 failed and 3 warn-only (size, e2e-level census, test-cost). Those warnings belong to review-maintainability.

## Acceptance Checks

| ID | Command | Result |
|----|---------|--------|
| R1 | `make web-build && cd web && npm run -s render:lint && npx playwright test -c playwright.render.config.ts render/notes.spec.ts` | pass (render-lint clean, 23 passed) |
| R2 | `make web-build && cd web && npx playwright test -c playwright.render.config.ts render/reader.spec.ts render/reader-find.spec.ts render/reader-scratch.spec.ts render/notes-window.spec.ts render/notes-places.spec.ts render/theme.spec.ts` | pass (150 passed, one more than cycle 1: the new edge-case-1 test) |
| W1 | `cd web && npx vitest run src/popout src/features/noteswindows.test.ts` | pass (2 files, 18 tests) |
| W2 | `! rg -l 'from "marked"\|from "dompurify"' web/src -g '!web/src/markdown/**'` | pass |
| W3 | `! rg -n '\b(renderMarkdown\|buildFrontmatterNode\|renderDiagrams\|rerenderDiagrams\|mintDiagramInstance)\(' web/src -g '!web/src/markdown/**' -g '!*.test.ts'` | pass |
| W4 | `make web-lint` | pass (deduped to the gates' web-lint line) |
| W5 | `! rg -n 'reader-template\|class="reader"' web/index.html web/doc.html web/src` | pass |
| W6 | `! rg -n '\.html\?session=' web/src -g '!web/src/popout/**' -g '!*.test.ts'` | pass |
| W7 | `! rg -n 'new WsClient\(\|createConnectionState\(\|setInterval\(\|initTheme\(\|initUpdateRestart\(' web/src/doc.ts web/src/note.ts` | pass |
| W8 | `rg -q 'note\.html' web/src/theme.ts` | pass |
| W9 | `cd web && npx vitest run src/markdown` | pass (3 files, 69 tests) |
| DOC | doc upkeep + Doc Delta vs what shipped | pass. This is a sweep batch, so the tick is the loop's. The fix wave adds no `deviation:` or `doc-delta:` line. `kb-check` is green (841 records, 0 problems). The `features` gate is green with `diff` now under **Touches**: the diff modules only changed which builder they call, not their behaviour, so Touches is correct and nothing needs promoting to Features. The Doc Delta's claims still hold (see Notes 1) |

## Reviewer-Verified Criteria

| ID | Criterion | Result | Evidence |
|----|-----------|--------|----------|
| RV1 | `buildReader`'s tree matches the deleted template node for node | pass | The delta only renames `node`→`el` and repoints `button` to `dom.ts`. `el(tag, Attrs, ...children)` sets attributes in the same order and appends the same children. Its one difference, skipping `""`/`undefined` children, never applies here: no call in `readerstructure.ts` passes either. `button`'s `{type:"button", ...attrs}` is unchanged |
| RV2 | No comment, guide or stylesheet note names a moved module by its old folder | pass | Not touched by the delta. The new `popout/link.ts` doc comment names `doc.ts` |
| RV3 | `markdown/render.ts` is the only module of the folder that `features/`/`render/` import a function from; it has no link option and no note/reader name | pass | `render/reader.ts:24` and `render/notes.ts:2-6` import `replaceHostContent` from `../markdown/render`, the entry. The function takes no reader- or note-specific argument |
| RV4 | `popout/`'s pure module imports nothing from `features/`, `render/` or the entries | pass | `web/src/popout/link.ts` still has no `import` line |
| RV5 | `doc.ts` and `note.ts` remain composition roots that only wire | pass | Only their import source changed (`./popout/link`). Bodies are identical |
| RV6 | No kept test or render assertion checks that something is gone | pass | The new `reader.spec.ts:724` asserts that the `role=status` "unknown session" notice is visible, and nothing else. `link.test.ts` changed only its imports |

## Hard-Rule Checklist

| # | Rule | Result |
|---|------|--------|
| 1 | Adapter boundary | pass: web-only delta, no Claude-Code-format field names |
| 2 | No terminal-output state parsing | pass: not touched |
| 3 | Non-blocking hook handler | pass: no daemon change |
| 4 | tmux `-L muster`; sizing | pass: not touched |
| 5 | No payload logging | pass: not touched |
| 6 | Empty-gauge honesty | pass: no gauge path touched |
| 7 | Identity on tmux target | pass: not touched |
| 8 | No settings trespass | pass: not touched |
| 9 | No real `claude` in tests | pass: no test launches a binary |

Web checks on the delta:
- No `innerHTML`: `dom.ts` `el` uses `createElement`/`setAttribute`/`append`.
- No new dependency, no second WebSocket client, no CSS or token change.
- The diff modules' calls were converted one for one. I compared every `button(` call at `3c3b34b6` with HEAD: the 17 calls and `toggle` swapped `(text, class)` to `(class, text)`, and each old default-class call (`Cancel`, `Edit`, `Resolve`, `Reopen`, `Delete`, `Reset`, `Refresh`) now passes `"dv-btn"` explicitly.
- `el(tag, cls, "")` (for example `diffrows.ts:24` for a null line number) still adds no text node, the same as the old `textContent = ""`.

## Delta

| Prior issue (id) | Status | Fix commit | Verified how |
|---|---|---|---|
| web/render/reader.spec.ts:pop-out unknown session:edge case 1 untested `[render-tests]`, "Plan Edge Case 1 is not tested anywhere" | resolved | `9b7218cb`, `d3f07beb` | Diff read. `reader.spec.ts:724` loads `doc.html` with `""`, `?session=`, `?session=not-a-session-id` and `?path=a.md`, and asserts the `role=status` notice reading exactly `unknown session` each time. All four reach `parseStandaloneQuery` → `null` → `mountStandaloneReader`'s `renderUnknownSessionNotice` (`features/reader.ts:744-746`). The assertion is positive only, with no socket-absence check, as the issue required. It sits beside the pop-out test at :708. R2 went from 149 to 150 passed. No other test was touched |

No `counter:`/`refute:` was carried in the prompt.

## Issues

### Critical

None.

### Major

None.

### Minor

None.

### Notes

1. **[note]** For doc-reconcile: after the fix wave, the Doc Delta's phrase "the pure `?session=` link builders and parse that the reader controller and `noteswindows` use" describes users who now call only the builders. The parses (`parseStandaloneQuery`, `parseNoteQuery`) are used by `doc.ts` and `note.ts`. Also, kb:diagram/web-components labels `dom.ts` "Element lookup", but it now also owns element construction (`el`/`button`), which `render/diff*.ts`, `features/diffviewer.ts` and `render/readerstructure.ts` build through.
2. **[note]** The scoped E2E still omits `e2e/reader-search.spec.ts` and `e2e/update.spec.ts`, which the plan's Proof names (cycle 1 Note 1). This cycle's scope has 12 files. The Final Validation full sweep covers both, so this blocks nothing.

## Maintainability review

# Maintainability review: sweep-2026-12-13-b-3

**Plan**: sweep-2026-12-13-b-3
**Part verdict**: approved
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
