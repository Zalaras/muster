# Correctness review: sweep-2026-12-13-b-5

**Plan**: sweep-2026-12-13-b-5
**Verdict**: approved
**Cycle**: 1
**Pack**: kb: pack 55305 words (budget 30000)

## Requirements

| Req | Implemented | Tested | Status |
|-----|-------------|--------|--------|
| REQ-1 | Yes: `web/src/connection/words.ts` imports nothing and exports `CONNECTING_WORD`, `RECONNECTING_WORD` and `UNREACHABLE` with the agreed text | Yes: `connection/words.test.ts` "the agreed words" (W1) | pass |
| REQ-2 | Yes: the reader (`reader/notice.ts`, private `LOST_TEXT`), the note window (`features/notesview.ts`, which now imports `../connection/words` and not `./connectionhealth`), the masthead (`features/connectionhealth.ts`, which exports only `describeConnectionHealth`), the banner (`features/connection.ts:16`), the diff load error (`features/diffbutton.ts:82`) and `render/diffcomment.ts` `NOT_SAVED` all build on the owner. `rg` for the three literals under `web/src` (tests excluded) matches only `words.ts` and three code comments | Yes: words.test.ts "every surface's connection text…" table (11 rows), W4 | pass |
| REQ-3 | Yes: each composed string is unchanged character for character (traced against the `main` side of the diff) | Yes: literal pins in `notesview.test.ts`, `reader/notice.test.ts`, `connectionhealth.test.ts`, `diffbutton.test.ts`; R1 render specs; the scoped E2E run (reader, resilience, notes, masthead-update-dot) | pass |
| REQ-4 | Yes: `render/notesglyph.ts` `buildNoteGlyph` (button through `dom.button`, which sets `type="button"`; class `ng`, `aria-label="Note"`, `aria-haspopup="dialog"`, `aria-expanded="false"`; svg and `use` in the SVG namespace with `aria-hidden`/`focusable`/`href="#note-glyph"`) and `noteGlyphClass` (`null` → `ng`, any string → `ng has`) | Yes: `render/notesglyph.test.ts` (3 rows, whitespace-only included, W2); markup pinned by `expectGlyphMarkup` in both hosts of `render/notes.spec.ts` (R1) | pass |
| REQ-5 | Yes: `features/notes.ts:54-55` builds the header glyph once at init and prepends it to `#mainhead .idrow`; `render/tiles.ts:168-169` builds the tile glyph in `buildTile` and puts it after `.sdot`; both glyph buttons left `web/index.html`; `glyphClass` left `TileChromeModel`; both hosts apply `noteGlyphClass` and only mutate `className` | Yes: W5, W6, W7; R1 (`notes.spec.ts`, `tiles-groups.spec.ts`, `notes-places.spec.ts`) | pass |
| REQ-6 | Yes: `sessions/format.ts` `plural(n, singular, pluralForm = singular + "s")` and `countOf` | Yes: `format.test.ts` "plural and countOf" (7 rows: 0/1/2, explicit plural form, runs/run verb pair) (W3) | pass |
| REQ-7 | Yes: diffbutton's private helper is gone and its five calls use `countOf`; `sessionsPhrase`, `backgroundTaskCount` and `sessionsRunOlder` are thin calls on the owner; restartnotice uses `plural(n, "picks", "pick")`; updateview uses `countOf(n, "plain-terminal shell")`. Output is identical for 0, 1 and n | Yes: the caller tests pin singular and plural output (`restartnotice.test.ts:148,156`, `updateview.test.ts:501-527`, `restartplan.test.ts:77-79`, `card.test.ts:1086-1088`, `sections.test.ts:678-745`, `diffbutton.test.ts:30-97`); W8 | pass |

## Build & Tests

E2E tests: pass (257, scoped to 29 files) · Daemon tests (race): not in this gate set (web-only plan; Go build and golangci-lint green) · Web tests: pass (128 files, 3664 tests) · Render tests: pass (681) · Daemon build: pass · Web build: pass · Lint: pass (golangci-lint 0 issues, web-lint clean, render-lint clean, e2e-lint clean). All read from $GATES_LOG_DIR, which has 0 failed lines. `kb check` 0 problems; `render fixtures up to date (144 scenarios)`; `features-scope` clean; contrast 0 failures in all three themes; `comment-checks: clean`. Size: one WARN (`web/src/sessions/card.ts` 520 lines), which is review-maintainability's to read.

## Acceptance Checks

| ID | Command | Result |
|----|---------|--------|
| W1 | `cd web && npx vitest run src/connection src/features/notesview.test.ts src/reader/notice.test.ts src/features/connectionhealth.test.ts src/features/diffbutton.test.ts` | pass (23-W1.log: 5 files, 88 tests) |
| W2 | `cd web && npx vitest run src/render/notesglyph.test.ts src/sessions/card.test.ts` | pass (24-W2.log: 2 files, 174 tests) |
| W3 | `cd web && npx vitest run src/sessions/format.test.ts … src/features/updateview.test.ts` | pass (25-W3.log: 6 files, 445 tests) |
| W4 | `! rg -n '(= \|: \|\? \|return ).(Not saved, )?(musterd unreachable\|(re)?connecting…)' web/src …` | pass (26-W4.log empty) |
| W5 | `! rg -n '"ng has"' web/src -g '!*.test.ts' -g '!**/render/notesglyph.ts'` | pass (27-W5.log empty) |
| W6 | `! rg -n 'class="ng"' web/index.html` | pass (28-W6.log empty) |
| W7 | `! rg -n 'glyphClass' web/src` | pass (29-W7.log empty) |
| W8 | `! rg -n '(=== 1\|!== 1)\s*\?' web/src -g '!*.test.ts' -g '!**/sessions/format.ts'` | pass (30-W8.log empty) |
| W9 | `make web-lint` | pass (deduped to the gates' web-lint line, 07-web-lint.log) |
| R1 | `make web-build && cd web && npm run -s render:lint && npx playwright test -c playwright.render.config.ts render/notes.spec.ts …` | pass (35-R1.log: 84 passed) |
| DOC | doc upkeep + Doc Delta vs what shipped | pass. A sweep batch: the `TODO.md` tick is the loop's on `main`. No `deviation:` or `doc-delta:` lines in the logs, so no ADR is owed. The connection spec's `web:` glob gained `web/src/connection/**`, and `kb check` is green. "No doc change" holds: no visible text changed |

## Reviewer-Verified Criteria

| ID | Criterion | Result | Evidence |
|----|-----------|--------|----------|
| RV1 | `connection/words.ts` imports nothing and holds only the three shared words; each surface's ending stays in its module | pass | The file is three `export const` lines. The endings live in `reader/notice.ts` (`— showing last render`), `features/notesview.ts` (`unsaved, `), `features/connection.ts` (the absence clause), `features/connectionhealth.ts` (the `— reconnecting…` title) and `render/diffcomment.ts` (`Not saved, `) |
| RV2 | The builder creates its svg and `use` in the SVG namespace, and each host's glyph sits where the static button did | pass | `notesglyph.ts` calls `createElementNS(SVG_NS, …)` for both. On `main`, `web/index.html:106` is the first child of `.idrow`, and `notes.ts:55` `prepend`s; `main` `:590` is between `.sdot` and `.nm`, and `tiles.ts:169` uses `.sdot.after(…)`. The `.idrow` is never re-rendered (`mainhead.ts:88` only measures it) |
| RV3 | `web/src/sessions/` imports nothing from `web/src/render/` | pass | `rg 'from "\.\./render' web/src/sessions` finds nothing. The class rule is applied in `render/tiles.ts:113` from `session.note` |
| RV4 | `web/src/style.css` needed no change | pass | `git diff main...HEAD -- web/src/style.css` is empty |
| RV5 | No kept test or render assertion only checks that something is gone | pass | The new tests are `words.test.ts`, `notesglyph.test.ts`, the format table and `expectGlyphMarkup`, and each asserts a presence or a value. The `.mk toHaveCount(0)` lines in `notes.spec.ts` were already there and are not this plan's |

## Hard-Rule Checklist

| # | Rule | Result |
|---|------|--------|
| 1 | Adapter boundary | pass (web-only diff; no Claude Code format knowledge) |
| 2 | Terminal-output state parsing | pass |
| 3 | Blocking hook handler | pass (n/a) |
| 4 | Bare tmux | pass (n/a) |
| 5 | Payload logging | pass (n/a) |
| 6 | Empty-gauge dishonesty | pass (no gauge path touched) |
| 7 | Session identity on `session_id` | pass (n/a) |
| 8 | Settings trespass | pass (n/a) |
| 9 | Real `claude` outside canary/probes | pass (n/a) |

## Issues

### Critical

None.

### Major

None.

### Minor

None.

### Notes

1. **[note]** `features/diffplace.ts:14` `lineLabel` chooses `Lines`/`Line` from whether the span holds a dash. It picks a plural form by content, not by a count, so it is not one of the plan's six count wordings and W8's pattern does not match it. No change requested.
2. **[note]** The `words.test.ts` "contains UNREACHABLE" rows would also pass if a surface wrote the literal again. The ownership itself is held by W4, as the plan intended, so both are needed together.
3. **[note]** The review pack is 55305 words against a 30000 budget (`kb: WARN pack exceeds budget`). This is a pipeline sizing observation only.
