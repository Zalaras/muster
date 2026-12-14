# Web Implementation: sweep-2026-12-13-b-5

**Plan**: sweep-2026-12-13-b-5
**Mode**: initial (then Fix Attempt 1)
**Verdict**: complete
**Pack**: kb: pack 47482 words (budget 30000)

## Summary

Three ownership refactors, no visible change: one owner for the connection words, one for the note glyph (markup and class rule), one for count plurals. The red tests (`connection/words.test.ts`, `render/notesglyph.test.ts`, the "plural and countOf" table) are green.

## Changes

| File | Action | What and Why |
|------|--------|--------------|
| `web/src/connection/words.ts` | created | REQ-1: CONNECTING_WORD, RECONNECTING_WORD, UNREACHABLE; imports nothing |
| `web/src/reader/notice.ts` | edited | REQ-2: connecting word and unreachable phrase from the owner; its exported text became the private `LOST_TEXT` (phrase plus its own ending) |
| `web/src/features/notesview.ts` | edited | REQ-2: own unreachable constant and the import from `connectionhealth` removed; builds on the owner |
| `web/src/features/connectionhealth.ts` | edited | REQ-2: exports no word; the connecting, reconnecting words and down title from the owner |
| `web/src/features/connection.ts` | edited | REQ-2: daemon-down banner text uses `UNREACHABLE` |
| `web/src/features/diffbutton.ts` | edited | REQ-2: load error uses `UNREACHABLE`; REQ-7: private `plural` deleted, five calls use `countOf` |
| `web/src/render/diffcomment.ts` | edited | REQ-2: `NOT_SAVED` built on `UNREACHABLE` |
| `web/src/render/notesglyph.ts` | created | REQ-4: `noteGlyphClass`, `buildNoteGlyph` |
| `web/src/features/notes.ts` | edited | REQ-5: header glyph built once, prepended to `#mainhead .idrow`; class from `noteGlyphClass` |
| `web/src/render/tiles.ts` | edited | REQ-5: tile glyph from `buildNoteGlyph`, placed after `.sdot` in `buildTile`; class from `noteGlyphClass(session.note)` |
| `web/src/sessions/card.ts` | edited | REQ-5: `glyphClass` left the chrome model; REQ-7: `backgroundTaskCount` on `countOf` |
| `web/index.html` | edited | REQ-5: both glyph buttons removed |
| `web/src/sessions/format.ts` | edited | REQ-6: `plural`, `countOf` |
| `web/src/sessions/sections.ts`, `features/restartplan.ts`, `features/restartnotice.ts`, `features/updateview.ts` | edited | REQ-7: sessions phrase, live-sessions-run (noun and verb), pick/picks, shells line on the owner |
| `web/src/render/CLAUDE.md`, `web/src/sessions/CLAUDE.md` | edited | Owns lines name the glyph module and count wording (render's trimmed in Fix Attempt 1 to meet its word budget) |

## Decisions

- design: `connection/words.ts` is a leaf constants module with no imports, so `reader/`, `render/` and `features/` import it downward. Reuse grep: `rg -n 'CONNECTING_WORD|UNREACHABLE_TEXT|UNSAVED_TEXT' web/src` found the old owner in `features/connectionhealth.ts`, imported sideways by `features/notesview.ts`; both copies removed. Folder placement was the developer's answer (Q2).
- design: `render/notesglyph.ts` takes the shape of `render/surfaceseg.ts` (the existing control hosted by Focus header and tiles): built once per host, only mutated afterwards, never rebuilt in the render tick. Reuse grep: `rg -n 'glyphClass|"ng|class="ng"|#note-glyph' web/src web/index.html` found the two class rules and two static glyph buttons, both replaced, plus `web/index.html:573`, the rail card's `.mk` marker icon, which stays: the marker is a non-interactive, hidden-when-no-note peek element, not the glyph button, and the plan's `## Out of scope` keeps it (and its `render/notes.ts` presence rule, `applyNoteMarker`) as its own rule. The class rule is applied by `render/tiles.ts` and `features/notes.ts`, so `sessions/` imports nothing from `render/`. The svg and `use` are created in the SVG namespace (same constant pattern as `render/readerstructure.ts`).
- design: `plural(n, singular, pluralForm = singular + "s")` returns the word; `countOf` prefixes the count. Verbs pass the explicit form (`plural(n, "runs", "run")`). Reuse grep: `rg -n '(=== 1|!== 1)\s*\?' web/src` found six sites, all moved. Named phrases with their own callers (`sessionsPhrase`, `backgroundTaskCount`, `sessionsRunOlder`) stay as thin calls.
- design: the reader's exported `UNREACHABLE_TEXT` became the module-private `LOST_TEXT`, since nothing outside imports it after the tests pin literals; the reader's ending ("showing last render") stays in that module.
- Local rename in `render/tiles.ts` (`noteClass`) so W7's `glyphClass` ban holds.
- `groupscopy.ts` header comment left as is: it does not name any owner this change moved. No `deviation:`, no `Measured:`.
- Size warnings: `web/src/sessions/card.ts` (520) already warned before; this change shortened it. No new warning from files I added.
- doc-delta: none. `docs/diagrams/web-components.md` needs doc-reconcile's check for the new `web/src/connection/` folder (the plan already says so).
- Not mine, orchestrator: `docs/features/connection/spec.md` `web:` glob must gain `web/src/connection/**`, then `make gen-kb`; until then `make check-kb` reports `web/src/connection/words.ts` and `words.test.ts` as owned by no feature.

## Checks run (all in the foreground, from this worktree)

- W1 `npx vitest run src/connection src/features/notesview.test.ts src/reader/notice.test.ts src/features/connectionhealth.test.ts src/features/diffbutton.test.ts`: `Test Files 5 passed (5) / Tests 88 passed (88)`
- W2 `npx vitest run src/render/notesglyph.test.ts src/sessions/card.test.ts`: `Test Files 2 passed (2) / Tests 174 passed (174)`
- W3 the six format/sections/groupscopy/restart/update test files: `Test Files 6 passed (6) / Tests 445 passed (445)`
- W4, W5, W6, W8: each `rg` printed nothing (exit 1, which the plan's leading `!` turns into a pass). W7 first matched `render/tiles.ts:113-114`, fixed by the rename, then printed nothing.
- W9 `make web-lint`: `Checked 548 files ... No fixes applied. unit-lint: clean`
- R1: I ran it once before the first hand-back, not again after the CLAUDE.md trim (the coordinator is running it now): `make web-build` exit 0, `render-lint: clean`, `84 passed (27.1s)`. It did not hit exit 75.
- `npx tsc --noEmit` and `npm run build`: exit 0. `make size-warn`: warnings only, none new from my files. `make check-kb`: fails on the connection glob above, which is the orchestrator's edit.
- Not run: none of W1–W9 and R1 was skipped.

## Handoff

**Build status**: `npx tsc --noEmit` and `npm run build` exit 0
**E2E smoke**: no spec authored
Test files needing changes: None. Spec locator mismatches: None.

## Fix Attempt 1

**Failures addressed**: `web/src/render/CLAUDE.md` over its 400-word budget (407).
**Changes made**: shortened the notes entry (`notesglyph.ts` listed beside its siblings) and one sentence in the same file; no code change.
**Decisions**: none new.

## Fix Attempt 2 (review cycle 1)

**Failures addressed**: maintainability Minor 1 (`notesglyph.ts:buildNoteGlyph:rail-marker-icon-copy-left`): the rail marker's icon markup stays in `web/index.html:573` while the glyph owner builds the same svg, and the `design:` line said "all replaced" without saying why.
**Changes made**: option (b). The plan's `## Out of scope` says the rail's note marker (`.mk`, `render/notes.ts`) is a different element from the glyph and keeps its own rule, so option (a) would contradict it. I corrected the `design:` line for `notesglyph.ts` in place in `## Decisions` to name `index.html:573` and give that reason. Log only; no code, no template change.
**Checks**: none re-run, since no code changed (the previous results stand).
**Decisions**: none new; no `deviation:` (the plan binds this choice).
