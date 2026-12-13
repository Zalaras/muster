# Correctness review: sweep-2026-12-13-b-3

**Plan**: sweep-2026-12-13-b-3
**Verdict**: approved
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
