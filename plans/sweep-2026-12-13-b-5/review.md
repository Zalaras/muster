# Review: sweep-2026-12-13-b-5

**Plan**: sweep-2026-12-13-b-5
**Verdict**: approved
**Cycle**: 1
**Gates**: 0 failed
**Parts**: code, browser, maintainability
**Part verdicts**: code approved, browser approved, maintainability approved

_Merged by orch-state.py merge-review; the verdict is computed from the parts and the gate run, never edited by hand._

## Correctness review

# Correctness review: sweep-2026-12-13-b-5

**Plan**: sweep-2026-12-13-b-5
**Part verdict**: approved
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

## Browser review

# Browser review: sweep-2026-12-13-b-5

**Plan**: sweep-2026-12-13-b-5
**Part verdict**: approved
**Cycle**: 1
**Pack**: kb: pack 14943 words (budget 30000)
**Rig**: `make web-build build` at 99b2ba62 (tree dirty only in `orchestration-state.json`); each test got a fresh `bin/musterd` from `web/e2e/helpers/fixtures.ts` (`daemon` fixture: a scratch data dir with a space in its path, a private `-S` tmux socket inside it, the shared E2E stub `claude`; `stubClaudeVersion: 2.1.318` for the restart cells). Headless Chromium at 1400×900, through a throwaway `web/e2e/zz-browser-review.spec.ts` under the gate lock, run in the foreground and deleted afterwards. The gates log (`gates-sweep-2026-12-13-b-5-c1`) has no red line: web-build, render-test (681 passed), e2e (257 passed) and R1 (84 passed) are all green.

Daemon-down means `daemon.kill()` (SIGTERM) with the pages left open. "Oracle" means `/api/state` or the diff summary endpoint, read in the same test.

## Matrix

| Req | Host | State | Claim | Result | Evidence |
|-----|------|-------|-------|--------|----------|
| REQ-5 / EC-6 | focus | no data | glyph built at start inside the hidden header | pass | `#mainhead` hidden, computed `display:none`; exactly 1 `.ng`, the first child of `.idrow`, `getClientRects().length` 0 (not drawn); 0 `.ng` left in any `<template>` |
| REQ-5 | tiles | no data | no tile, no glyph | pass | 0 `article.tile`, 0 `.ng` |
| REQ-4/5 | focus | data | placed: first in `.idrow`, before the title | pass | index 0, next sibling `H2.name`; box 314,64–327,77 inside `.idrow` 314,55–1152,85 and inside `#mainhead` (300,46, 1100×49); 1 glyph in `#mainhead` after 3 focus changes |
| REQ-4 | focus | data | markup: `type=button`, `aria-label=Note`, `aria-haspopup=dialog`, `aria-expanded=false`, svg `aria-hidden`/`focusable=false`, `use href=#note-glyph`, SVG namespace | pass | every attribute read as specified; svg and use `namespaceURI` = `http://www.w3.org/2000/svg`; svg box 13×13 (drawn); screenshot shows the glyph left of the title |
| REQ-4/5 | focus | data | class follows the note (correct value) | pass | A (oracle note "note of A") is `ng has`, opacity 1, colour rgb(232,230,225); B and C (oracle null) are `ng`, opacity 0.55, colour rgb(166,171,188) |
| REQ-5 | focus | data | mutated, never rebuilt | pass | marked the node, then PUT a note on the focused B: class went to `ng has`, the marker was still on the node 1.2 s later, count 1 |
| REQ-5 | focus | data | keeps focus | pass | Shift+Tab from the rename button lands on `.ng`/"Note"; 1.2 s later `activeElement` is the same marked node |
| REQ-5 | focus | data | operable by keys | pass | Enter on the focused glyph: the Note dialog opens for rv-b at opacity 1 and `aria-expanded` goes to `true`; Escape sets it back to `false` |
| REQ-4/5 | tiles | data | placed between `.sdot` and `.nm` | pass | each of 3 tiles: index 1 in `.tl1`, previous sibling `.sdot`, next `SPAN.nm`; e.g. tile 1's box 29,88–42,101 sits inside `.tl1` 13,86–688,104 |
| REQ-4/5 | tiles | data | markup and SVG namespace | pass | the same attribute set as the focus glyph; svg box 13×13 |
| REQ-4/5 | tiles | data | class follows the note | pass | tile 1 `ng has`, opacity 1; tiles 2 and 3 `ng`, opacity 0.55 (the `.thead .ng` rule), matching the oracle |
| REQ-5 | tiles | data | mutated, never rebuilt | pass | marked all 3 glyphs, PUT a note on B, waited 1.2 s: all 3 still carry the marker, and B reads `ng has`, opacity 1 |
| REQ-5 | tiles | data | operable by pointer | pass | a real click on B's tile glyph opens the Note dialog for rv-b with `aria-expanded=true` |
| REQ-5 | tiles | data | keeps focus | pass | B's glyph focused, then 1.2 s later it is still `document.activeElement` |
| REQ-4/5 | pop-out (doc.html, note.html) | any | glyph | N/A — neither window hosts the glyph (plan §REQ-5 names two hosts) | |
| EC-3 | focus, tiles | data | a whitespace-only note shows as a note | N/A — not reachable end to end: the daemon stores a whitespace-only PUT as null (`internal/session/note.go:34`; oracle read `null` after PUT `"   "`), so the browser never receives one. Held by the W2 unit row | |
| REQ-2/3, EC-4 | masthead | no hello | connecting word | pass | WebSocket held by `routeWebSocket`: `#connection-status` reads "connecting…", title "Connecting to musterd…", `data-health=pending`, display block |
| REQ-2/3, EC-4 | note window | no hello | connecting word | pass | its `role=status` reads "connecting…" |
| REQ-2/3, EC-4 | reader pop-out | no hello | connecting word | pass | `.reader-notice` reads "connecting…", display block |
| REQ-2/3 | masthead | daemon-down | reconnecting word and down title | pass | text "reconnecting…", title "musterd unreachable — reconnecting…", `data-health=down` |
| REQ-2/3 | banner | daemon-down | text, prominent | pass | "musterd unreachable — hook output in open panes is Muster's absence, not session failure." Not hidden; display block, opacity 1; box 0,46, 1400×32 across the full width |
| REQ-2/3 | reader in focus | daemon-down | phrase plus its own ending | pass | "musterd unreachable — showing last render", display block |
| REQ-2/3 | reader pop-out | daemon-down | phrase plus its own ending | pass | "musterd unreachable — showing last render", display block |
| REQ-2/3 | reader in tiles | daemon-down | phrase plus its own ending | not measured | see Note 1 |
| REQ-2/3 | note window | daemon-down | bare phrase | pass | "musterd unreachable" |
| REQ-2/3, EC-5 | note window | daemon-down | edit, then the unsaved text | pass | "unsaved, musterd unreachable" |
| REQ-2/3, EC-5 | note panel in focus | daemon-down | edit, then the unsaved text | pass | "unsaved, musterd unreachable" |
| REQ-2/3 | note window | data | healthy status empty | pass | status "" |
| REQ-2/3 | diff viewer (focus) | network failure | load error | pass | body fetch aborted: "Couldn't read the diff: musterd unreachable", display block; gone again after unroute and Refresh |
| REQ-2/3 | diff viewer (focus) | network failure | comment not saved | pass | comments request aborted: "Not saved, musterd unreachable" |
| REQ-7, EC-1 | focus | data | diff button file count | pass | "5 files +4 −5 · View diff ›" and "1 file +8 −0 · View diff ›"; oracle `uncommitted.files` is 5 and 1 |
| REQ-7 | tiles | data | diff button file count | pass | the same two strings in the tile heads |
| REQ-7 | diff viewer (focus) | data | toolbar summary | pass | "1 file · +8 −0 · against HEAD (6241ab1)" and "5 files · +4 −5 · against HEAD (bcea33b)" |
| REQ-7 | rail | data | sessions phrase in the group popover | pass | Solo "1 session", Pair "2 sessions" |
| REQ-7 | rail | data | sessions phrase in the delete-group dialog | pass | "…its 1 session." / "…its 2 sessions." |
| REQ-7, EC-2 | masthead restart panel | data | live session(s) run(s) / pick(s) | pass | 1 behind: "1 live session runs an older version and picks it up only when restarted."; 2 behind: "2 live sessions run an older version and pick it up only when restarted." |
| REQ-7 | restart dialog | data | background task count | pass | row "rv-r2 idle · 1 background task" |
| REQ-7 | update restart confirm | data | shells line | not measured | see Note 2 |
| REQ-7 | diff `whatChanged` bar | data | "N new files / N files changed" | not measured | see Note 3 |

## Issues

### Critical

None.

### Major

None.

### Minor

None.

### Notes

1. **[note]** The reader-in-tiles × daemon-down cell was not measured. With the daemon down, a real click on the masthead's Tiles button did not switch the view (`aria-pressed` stayed `false`, button enabled), so no tile reader was on screen. The view switch has nothing to do with this diff. Outside the delta: that behaviour is the views feature's own. The reader's text comes from one `deriveNotice` for every host, and it was measured in focus and in the pop-out.
2. **[note]** The update dialog's "N plain-terminal shell(s) will close" line was not driven, because it needs the fake-releases rig. `update.spec.ts` was in this cycle's scoped E2E (green, `33-e2e.log`), and it pins "1 plain-terminal shell will close: …" plus the zero-shell sentence. W3 pins the string.
3. **[note]** The diff's changed-bar wording (`whatChanged`) was not driven. It uses the same `countOf` as the counts measured above, and `diff.spec.ts` (green in the gate) plus the W1 rows hold it.
4. **[note]** After Escape closes the note panel opened from the Focus header glyph, focus goes to "Terminal input", not back to the glyph. This diff does not touch it (the notes controller's close path is unchanged). It is recorded only because the glyph is the surface under review.

## Maintainability review

# Maintainability review: sweep-2026-12-13-b-5

**Plan**: sweep-2026-12-13-b-5
**Part verdict**: approved
**Cycle**: 1
**Pack**: kb: pack 27439 words (budget 30000)
**Scope**: 18 files from `git diff main...HEAD -- cmd internal web/src ':!*_test.go' ':!*.test.ts'` (16 TypeScript, 2 CLAUDE.md); `web/index.html` read alongside because the glyph move edits it

## Files

| File | Siblings opened | design: line | Size warnings | Result |
|------|-----------------|--------------|---------------|--------|
| web/src/connection/words.ts (new) | confirm/dialog.ts, popout/link.ts (small capability folders), render/banner.ts | yes (leaf constants, folder per Q2) | none | pass |
| web/src/features/connection.ts | connectionhealth.ts, updaterestart.ts, render/banner.ts | n/a (edit) | none | pass |
| web/src/features/connectionhealth.ts | connection.ts, connectionrestore.ts | n/a (edit) | none | pass |
| web/src/features/diffbutton.ts | diff.ts, diffviewer.ts, diffplace.ts | yes (plural line) | none | pass |
| web/src/features/notes.ts | focus.ts (surface segment placed with `.prepend` on `#mainhead .acts`), notesview.ts | yes | none | pass |
| web/src/features/notesview.ts | notes.ts, notesedit.ts | yes | none | pass |
| web/src/features/restartnotice.ts | restartplan.ts, restart.ts | yes (plural line) | none | pass |
| web/src/features/restartplan.ts | restartnotice.ts | yes (plural line) | none | pass |
| web/src/features/updateview.ts | updaterestart.ts | yes (plural line) | none | pass |
| web/src/reader/notice.ts | find.ts, freshness.ts, paths.ts | yes (`LOST_TEXT`) | none | pass |
| web/src/render/CLAUDE.md | — | n/a | word budget, fixed in Fix Attempt 1 | pass |
| web/src/render/diffcomment.ts | diffchrome.ts, diffrows.ts | n/a (edit) | none | pass |
| web/src/render/notesglyph.ts (new) | surfaceseg.ts, notes.ts, readerstructure.ts (SVG_NS), tiles.ts | yes | none | Minor 1 |
| web/src/render/tiles.ts | surfaceseg.ts, sessions.ts, notes.ts | yes | none | pass |
| web/src/sessions/CLAUDE.md | — | n/a | none | pass |
| web/src/sessions/card.ts | format.ts, sections.ts | yes | filelen 520 (pre-existing, shortened here), reason holds | pass, note |
| web/src/sessions/format.ts | card.ts, cache.ts, usage.ts, context.ts | yes | none | pass |
| web/src/sessions/sections.ts | card.ts, format.ts | yes | none | pass |

Reuse checks run (each pasted result summarised where it is used below):

- `rg -n 'musterd unreachable|connecting…|reconnecting…' web/src web/index.html -g '!*.test.ts'` →
  only `src/connection/words.ts:1-3` plus two comments (`reader/notice.ts:16`, `features/reader.ts:578`). Every copy moved.
- `rg -n '(===|!==|==|>|<) ?1\b' web/src -g '!*.test.ts'` → only `sessions/format.ts:116` (the new
  owner) and three non-wording comparisons (`protocol/terminals.ts:28,40`, `features/launchcrumbs.ts:14`). Every
  one-vs-many branch moved; the old private `plural` in `diffbutton.ts` is gone.
- `rg -n '"ng\b|\.ng\b|note-glyph|ng has' web/src web/index.html -g '!*.test.ts'` → the owner
  (`render/notesglyph.ts:6,14`), the click guard (`features/notes.ts:189`), the symbol
  (`index.html:32`) and the rail marker's icon (`index.html:573`) — see Minor 1.

## Issues

### Critical

None.

### Major

None.

### Minor

1. **[web-impl]** The new note-glyph owner leaves the rail card's copy of the same icon markup in
   the template. `web/src/render/notesglyph.ts:10-15` builds
   `<svg aria-hidden="true" focusable="false"><use href="#note-glyph"/></svg>`, and
   `web/index.html:573` still hand-writes the same element inside the rail card's `.mk` marker
   (`<span class="mk" …><svg aria-hidden="true" focusable="false"><use href="#note-glyph"/></svg>…`).
   The rail marker's presence rule (`render/notes.ts:46` `applyNoteMarker`, `marker.hidden = note === null`)
   also lives in a different render module from the new glyph's class rule (`render/notesglyph.ts:5`).
   The `design:` line's own grep includes `#note-glyph`, so it found `index.html:573`, but the line
   says "all replaced" and gives no reason for leaving this copy. Cites `docs/conventions.md`
   § Design, "An extraction moves every copy". A fix must make one of these true: (a) the rail
   marker's icon comes from the same owner (for example, an icon builder that `buildNoteGlyph`
   also uses); or (b) the `design:` line says why the rail marker is a separate control (a
   non-interactive peek marker, not the glyph button) whose icon stays in the template.
   id: web/src/render/notesglyph.ts:buildNoteGlyph:rail-marker-icon-copy-left | confidence: 60

### Notes

1. **[note]** `noteGlyphClass` now lives in `render/` and is called with raw `session.note`
   (`render/tiles.ts:113`). The old rule was `glyphClass` in the pure `tileChromeModel`
   (`sessions/card.ts`), next to the tile's own `className` rule (`sessions/card.ts:285`). This
   change is acceptable because the sibling `render/notes.ts:46` `applyNoteMarker` already
   derives the rail marker from raw `note` in `render/`, and the `design:` line explains the
   placement. The stated reason ("so `sessions/` imports nothing from `render/`") is weaker than
   it reads, though: a pure rule in `sessions/` would have needed no such import, because
   `render/` → `sessions/` is the normal direction (`render/mainhead.ts:3`, `render/dead.ts:17`).
2. **[note]** `plural`/`countOf` go into `sessions/format.ts`, which kb assigns to the `rail`
   feature. New users are `features/diffbutton.ts` (diff) and `features/restartplan.ts`,
   `restartnotice.ts` and `updateview.ts` (update). Outside the delta: `format.ts` was already the
   shared formatter home. `features/issue.ts:17`, `reader/freshness.ts:5`,
   `features/notifycopy.ts:3` and `render/launchpast.ts:10` import it, and the web-components
   diagram describes `sessions/` as holding "formatters". So no extraction is asked for here. If
   the run ever moves shared formatters out of the rail-owned folder, these two functions move
   with them.
3. **[note]** Outside the delta: connection wording now has two homes. One is the new
   `web/src/connection/words.ts`. The other is `render/banner.ts:16` `DAEMON_ABSENCE_CLAUSE`
   (the banner's daemon-down clause, used by `features/connection.ts:16` and
   `features/updaterestart.ts:47`). The banner clause is already single-owned and nothing
   disagrees, so this is only a candidate for the run to propose moving beside the other words.
4. **[note]** Diagram for doc-reconcile: the new `web/src/connection/` folder is a module that
   `kb:diagram/web-components` does not draw. Its incoming edges from `reader/`, `render/` and
   `features/` are also undrawn. The implementer flagged this in Decisions.
5. **[note]** Size: `web/src/sessions/card.ts` 520 lines (filelen). The file was already over
   500 before this change, and the change shortened it (`glyphClass` removed, `backgroundTaskCount`
   on `countOf`). The reason given in Decisions holds. The gates' TypeScript `dupl` pass did not
   run (`21-size.log`: "jscpd missing — TypeScript dupl skipped"), so duplication was checked
   only by the greps above.
