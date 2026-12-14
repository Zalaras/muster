# Plan: sweep-2026-12-13-b-5

**Format**: 2
**Status**: completed
**Shape**: refactor
**Work Type**: web
**E2E Scope**: none
**Fixture plan**: none
**Render fixtures**: notes, notes-tiles
**Features**: connection, notes, rail
**Touches**: reader, diff, tiles, groups, actions, update
**Description**: The connection words every surface shares get one owner (`web/src/connection/words.ts`), the note glyph's markup and class rule get one owner (`web/src/render/notesglyph.ts`), and every count's plural wording comes from one helper in `web/src/sessions/format.ts`. Nothing the dashboard shows changes.

## Symptom

### e7 — "musterd unreachable" reads differently in the reader and note window

- [ ] **"musterd unreachable" reads differently in the reader and note window** — the docs reader
  and the note window show different unreachable texts, and the "connecting…" word is defined in
  more than one place. Expected: connection wording comes from one owner, so every surface says the
  same thing. From the isolation audit (`plans/_audit/isolation-2026-12/report.md`). Filed 2026-12-13.

No GitHub issue.

### e16 — The note glyph's look is decided in two places

- [ ] **The note glyph's look is decided in two places** — the rail and the tiles each decide the note glyph's class from whether a session has a note, and its markup is in the page twice. Expected: one owner for the glyph that both use. From the isolation audit (`plans/_audit/isolation-2026-12/report.md`). Filed 2026-12-13.

No GitHub issue.

### e17 — Plurals are written six ways

- [ ] **Plurals are written six ways** — six places pluralise a count with their own wording rule. Expected: one plural helper every count uses. From the isolation audit (`plans/_audit/isolation-2026-12/report.md`). Filed 2026-12-13.

No GitHub issue.

## Findings

Full research, `## Answers` included, is in `plans/sweep-2026-12-13-b/research/e7.md`,
`plans/sweep-2026-12-13-b/research/e16.md` and `plans/sweep-2026-12-13-b/research/e17.md`. The
agents read those files for the per-line detail; what binds is below. Every ownership check of the
checks block (W4–W8) was run on today's tree before this plan was written and is red there; the
matching lines are quoted in the research files (a plan may not spell a pattern its own checks
ban).

### e7

**Reproduced** (this plan, today's tree): W4 prints 10 lines in six modules —
`web/src/reader/notice.ts:6,29`, `web/src/features/notesview.ts:5`,
`web/src/features/connectionhealth.ts:4,18,23,24`, `web/src/features/connection.ts:15`,
`web/src/features/diffbutton.ts:84` and `web/src/render/diffcomment.ts:3`.

**Cause.** No module owns the words. The reader and the note window each export an unreachable
text of their own, with different values (`reader/notice.ts:6`, `features/notesview.ts:5`); the
reader writes the connecting word out (`reader/notice.ts:29`) while the note window borrows it
from the connection feature's module (`features/notesview.ts:3`), one feature importing another's;
the reconnecting word is written twice in `features/connectionhealth.ts`; and the banner, the
masthead title, the diff load error and the diff comment failure each spell the unreachable phrase
again.

**What did not hold.** The entry's title: the two texts differ only in the reader's ending, which
says the last render stays on screen. Every surface agrees on the base phrase, so no wording has
drifted; what is missing is the owner.

**Developer's answers (2026-12-13)**: go with the recommendations. Q1 — share the base words (the
connecting word, the reconnecting word, the unreachable phrase) and keep each surface's own
ending; no visible text changes. Q2 — the owner sits at `web/src/connection/`. Q3 — yes, the diff's
two copies and the banner's move too.

### e16

**Reproduced** (this plan, today's tree): W5 prints 2 lines (`web/src/sessions/card.ts:288`,
`web/src/features/notes.ts:179`); W6 prints 2 (`web/index.html:106`, `:590`, byte-identical
buttons); W7 prints 5 — the tile chrome model's glyph class field (`sessions/card.ts:274,288`),
its one reader (`web/src/render/tiles.ts:112`) and its test rows
(`web/src/sessions/card.test.ts:1146-1147`).

**Cause.** The glyph is one control hosted twice — the Focus header and every tile — and each host
got its own copy of both halves: the class rule (`features/notes.ts:179` for the header,
`sessions/card.ts:288` for the tile) and the markup (the static button in `#mainhead .idrow` and
the one in the tile template).

**What did not hold.** The entry names the rail as one of the two deciders. The rail shows a
different element, the note marker (`.mk`, `web/src/render/notes.ts`), which is not this glyph;
the two deciders are the Focus header and the tile. The research names the owner
`render/noteglyph.ts`; the notes feature's render modules are `notes.ts` and `notespanel.ts` and
its registry glob is `web/src/render/notes*.ts`, so the owner is `web/src/render/notesglyph.ts` —
the same placement, under its siblings' name (`docs/conventions.md` § Design, match the siblings).
The research's Proof builds the button under a DOM in Vitest; Vitest here runs logic only, with no
DOM (`web/vitest.config.ts`, `docs/conventions.md` § Writing tests), so the markup is held by a
render pin and the class rule by the unit test (see Proof).

**Developer's answer (2026-12-13)**: go, with the recommendations (the owner in `render/`, beside
`render/surfaceseg.ts`, the existing control hosted by the Focus header and the tiles).

### e17

**Reproduced** (this plan, today's tree): W8 prints 6 lines — `web/src/features/diffbutton.ts:7`,
`web/src/sessions/sections.ts:276`, `web/src/sessions/card.ts:455`,
`web/src/features/restartplan.ts:52`, `web/src/features/restartnotice.ts:69` and
`web/src/features/updateview.ts:144`.

**Cause.** No shared owner for count wording: each feature wrote its own rule — a suffix append, a
whole-word swap, a whole-phrase swap and a verb-suffix append.

**What did not hold.** Nothing. Two verb agreements run the other way from nouns (the singular
takes the `s`: runs/run, picks/pick), so the helper takes an explicit plural form.

**Developer's answer (2026-12-13)**: go, with the recommendations (`web/src/sessions/format.ts`).

## Requirements

### Must Have

- **REQ-1**: The connection words have one owner, `web/src/connection/words.ts`: a module that
  imports nothing and exports the three base words — `CONNECTING_WORD` (`connecting…`),
  `RECONNECTING_WORD` (`reconnecting…`) and `UNREACHABLE` (`musterd unreachable`). (e7) → W1
- **REQ-2**: Every surface builds its text on the owner and keeps its own ending, and no other
  module under `web/src` spells one of the three words as a literal: the reader's status line (the
  phrase and its "showing last render" ending; the connecting word), the note window's status (the
  phrase alone; the connecting word; the unsaved text), the masthead health readout (the connecting
  word; the reconnecting word in both its down and updating states; the down title), the
  daemon-down banner, the diff's load error and the diff's not-saved text. The note window's
  module imports nothing from the connection feature's modules, and `features/connectionhealth.ts`
  exports no word of its own. (e7) → W1, W4
- **REQ-3**: No visible text changes, character for character, on any of those surfaces. (e7) →
  W1, R1
- **REQ-4**: The note glyph has one owner, `web/src/render/notesglyph.ts`. It builds the glyph
  button — the element both hosts carry today: a `type="button"` button with class `ng`,
  `aria-label="Note"`, `aria-haspopup="dialog"`, `aria-expanded="false"`, holding an
  `aria-hidden="true"`, `focusable="false"` svg whose `use` references `#note-glyph` — and it holds
  the class rule as a pure exported `noteGlyphClass`: `ng` for no note (`null`), `ng has` for any
  note, whitespace-only text included (a note is kept verbatim). (e16) → W2, W5, R1
- **REQ-5**: Both hosts use the owner and nothing else decides the glyph. The Focus header's glyph
  is built by the owner once at start and placed first in `#mainhead .idrow`, where the static
  button is today; each tile's glyph is built by the owner when the tile is built and sits where
  the template's button is today, between `.sdot` and `.nm`. `web/index.html` holds no glyph
  button, the tile chrome model in `sessions/card.ts` has no glyph class field, and the notes
  controller and the tile renderer both apply the owner's rule. Each glyph is built once per host
  and only mutated afterwards, never rebuilt in the render tick. (e16) → W5, W6, W7, R1
- **REQ-6**: Count wording has one owner, `web/src/sessions/format.ts`, which exports `plural` —
  given a count, a singular form and an optional plural form (the singular plus `s` when omitted),
  it returns the singular for a count of 1 and the plural otherwise, nouns and verbs alike — and
  `countOf`, the count, a space and that word (`1 file`, `0 files`, `3 files`). (e17) → W3
- **REQ-7**: Each of the six count wordings is built on that owner: the diff's file counts (its
  private helper is deleted), the sessions phrase, the background-task count, the live-sessions-run
  phrase (noun and verb), the restart panel's pick/picks and the update dialog's shells line. A
  named phrase with callers of its own (`sessionsPhrase`, `backgroundTaskCount`,
  `sessionsRunOlder`) may stay as a thin call on the owner. Every rendered string is identical.
  (e17) → W3, W8

## Affected Files

### Web (web-impl)

- `web/src/connection/words.ts` — REQ-1: new, the owner.
- `web/src/reader/notice.ts` — REQ-2: the status line's two texts (`:6`, `:29`).
- `web/src/features/notesview.ts` — REQ-2: its own unreachable constant and its import of the
  connection feature's module go (`:3`, `:5`).
- `web/src/features/connectionhealth.ts` — REQ-2: the masthead's words and down title (`:4`, `:18`,
  `:23`, `:24`).
- `web/src/features/connection.ts` — REQ-2: the daemon-down banner text (`:15`).
- `web/src/features/diffbutton.ts` — REQ-2: the load error (`:84`); REQ-7: the private count helper
  (`:6`) and its five calls.
- `web/src/render/diffcomment.ts` — REQ-2: the not-saved text (`:3`).
- `web/src/render/notesglyph.ts` — REQ-4: new, the owner.
- `web/src/features/notes.ts` — REQ-5: builds and places the Focus header's glyph (`:53`), applies
  the owner's rule (`:179`).
- `web/src/sessions/card.ts` — REQ-5: the glyph class field leaves the tile chrome model (`:274`,
  `:288`); REQ-7: the background-task count (`:455`).
- `web/src/render/tiles.ts` — REQ-5: the tile's glyph comes from the owner (`:166`) and the owner's
  rule is applied from the session's note (`:112`).
- `web/index.html` — REQ-5: both glyph buttons go (`:106`, `:590`).
- `web/src/sessions/format.ts` — REQ-6: the two helpers.
- `web/src/sessions/sections.ts` — REQ-7: the sessions phrase (`:276`).
- `web/src/features/restartplan.ts` — REQ-7: the live-sessions-run phrase (`:52`).
- `web/src/features/restartnotice.ts` — REQ-7: pick/picks (`:69`).
- `web/src/features/updateview.ts` — REQ-7: the shells line (`:144`).
- `web/src/features/groupscopy.ts` — REQ-7: its header comment names the plural owner (`:5-6`);
  reworded only if that stops being true.
- `web/src/render/CLAUDE.md`, `web/src/sessions/CLAUDE.md` — the **Owns** lines name the glyph
  module and the count wording (prose only; the kb trailer is generated).

No sanctioned test-file breakage: web-tests removes every test import of a constant or field this
plan moves before the implementation starts (below).

### Tests (web-tests, render-tests — not web-impl)

- `web/src/connection/words.test.ts` — web-tests, before the implementation: the W1 proof (new).
- `web/src/features/notesview.test.ts`, `web/src/reader/notice.test.ts` — web-tests, before the
  implementation: their rows pin each visible text as a literal and import no wording constant.
- `web/src/render/notesglyph.test.ts` — web-tests, before the implementation: the W2 proof (new).
- `web/src/sessions/card.test.ts` — web-tests, before the implementation: the three note-glyph rows
  (`:1142-1148`) move to the owner's test.
- `web/src/sessions/format.test.ts` — web-tests, before the implementation: the W3 proof.
- `web/render/notes.spec.ts` — render-tests, before the implementation: the glyph pin.

### Records (orchestrator, after the implementation, before the gates)

- `docs/features/connection/spec.md` frontmatter `web:` — gains `web/src/connection/**` (shared
  entry plumbing, like `web/src/popout/**`). Then `make gen-kb`.

## Proof

Three refactors: no display changes, so no display assertion can be red today, and the developer
refuses kept tests that only check something is gone. Each entry's red-today proof is the unit
test of its new owner — red because the owner does not exist — plus its ownership check lines, run
by the orchestrator before (quoted in Findings) and after.

- **e7, logic, red today and green after** — written by **web-tests** in
  `web/src/connection/words.test.ts` (new): one `it.each` table, "the agreed words", pinning the
  three exports to their text (it replaces "uses the agreed words" in
  `web/src/features/notesview.test.ts`, deleted in the same commit); and one `it.each` table,
  "every surface's connection text is built on the owner's words", a row per caller —
  `deriveNotice` for a lost connection, `windowStatus` for a lost connection, `unsavedStatus` for a
  failed save, `describeConnectionHealth`'s down title, `diffErrorText` for a network error and
  `NOT_SAVED` each contain `UNREACHABLE`; `deriveNotice` and `windowStatus` before the first hello
  and the masthead's connecting word each equal `CONNECTING_WORD`; the masthead's word in its down
  and updating states equals `RECONNECTING_WORD`. Red today: the import of the owner does not
  resolve. In the same commit the rows of `web/src/features/notesview.test.ts` and
  `web/src/reader/notice.test.ts` that read a wording constant from the module under test or from
  the connection feature's module pin the visible text as a literal instead (the reader's full
  unreachable text, the note window's three texts), so each surface's exact text is held where it
  lives and the implementation is free to drop those exports; those edited rows stay green today.
  (W1)
- **e7, guards, unchanged** — `web/src/features/connectionhealth.test.ts` and
  `web/src/features/diffbutton.test.ts` (literal pins), `web/render/connection.spec.ts` (the
  banner), `web/render/notes-window.spec.ts`, `web/render/notes-places.spec.ts`,
  `web/render/diff.spec.ts`, and the scoped E2E gate (`reader.spec.ts` pins the reader's full text;
  `resilience.spec.ts`, `notes.spec.ts`, `masthead-indicators.spec.ts`). (W1, R1)
- **e7, ownership, red today and green after** — W4.
- **e16, logic, red today and green after** — written by **web-tests** in
  `web/src/render/notesglyph.test.ts` (new): one `it.each` table over `noteGlyphClass` — no note,
  a note, a blank-looking note kept verbatim — the three rows moved from "note glyph: %s" in
  `web/src/sessions/card.test.ts`, which web-tests deletes in the same commit and names in its
  log. Red today: the import of the owner does not resolve. (W2)
- **e16, pin, green today and after** — written by **render-tests** before the implementation, in
  `web/render/notes.spec.ts`, as added assertions through one shared helper in the two tests that
  already read the glyph in each host (the Focus header glyph's colour test and the tiles loop
  over every live session's glyph), never a test of its own: the glyph announces a dialog popup
  (`aria-haspopup`), starts collapsed (`aria-expanded`), and holds an svg with a non-zero box whose
  `use` references `#note-glyph`. It pins the markup this change moves from the page into a
  builder, which no test holds today (an svg built outside the SVG namespace draws nothing and
  would pass every existing assertion). Green on today's tree by design — a pin, not a diagnosis;
  a red run today is `blocked`. (R1)
- **e16, guards, unchanged** — `web/render/notes.spec.ts` (the glyph's colour and opacity for both
  note states, in the Focus header and the tiles), `web/render/tiles-groups.spec.ts` (the tile
  head's element order and the glyph's two states), `web/render/notes-places.spec.ts` (the glyph
  opens, closes and takes focus back). (R1)
- **e16, ownership, red today and green after** — W5, W6, W7.
- **e17, logic, red today and green after** — written by **web-tests** in
  `web/src/sessions/format.test.ts`: one `it.each` table under a new `describe` for the two
  helpers — `countOf` of 1, 0 and 2 files; `countOf` with an explicit plural form; `plural` of 1
  and of 5 for a verb pair (runs/run) — red today because neither helper is exported. (W3)
- **e17, guards, unchanged** — the caller tests that pin the unchanged output:
  `web/src/sessions/card.test.ts`, `web/src/sessions/sections.test.ts`,
  `web/src/features/groupscopy.test.ts`, `web/src/features/restartnotice.test.ts`,
  `web/src/features/restartplan.test.ts`, `web/src/features/diffbutton.test.ts`,
  `web/src/features/updateview.test.ts`. (W1, W2, W3)
- **e17, ownership, red today and green after** — W8.

## Edge Cases

1. A count of 0 reads as a plural (`0 files`) → W3
2. A verb agrees the other way from a noun: 1 takes `runs` and `picks`, any other count `run` and
   `pick` → W3 (shared with edge case 1)
3. A whitespace-only note is still a note: the glyph reads as holding one → W2
4. Before the first hello the reader and the note window read the connecting word, never the
   unreachable phrase → W1
5. A failed note save while the connection is lost reads the unsaved text, not the bare phrase →
   W1 (shared with edge case 4)
6. The Focus header is hidden at start (no session yet): its glyph is built anyway, inside the
   hidden header → untested: static structure; R1's tests read the glyph once a session shows

## Acceptance Criteria

### Automated Checks

```checks
W1 cd web && npx vitest run src/connection src/features/notesview.test.ts src/reader/notice.test.ts src/features/connectionhealth.test.ts src/features/diffbutton.test.ts
W2 cd web && npx vitest run src/render/notesglyph.test.ts src/sessions/card.test.ts
W3 cd web && npx vitest run src/sessions/format.test.ts src/sessions/sections.test.ts src/features/groupscopy.test.ts src/features/restartnotice.test.ts src/features/restartplan.test.ts src/features/updateview.test.ts
W4 ! rg -n '(= |: |\? |return ).(Not saved, )?(musterd unreachable|(re)?connecting…)' web/src -g '!*.test.ts' -g '!*.md' -g '!**/connection/words.ts'
W5 ! rg -n '"ng has"' web/src -g '!*.test.ts' -g '!**/render/notesglyph.ts'
W6 ! rg -n 'class="ng"' web/index.html
W7 ! rg -n 'glyphClass' web/src
W8 ! rg -n '(=== 1|!== 1)\s*\?' web/src -g '!*.test.ts' -g '!**/sessions/format.ts'
W9 make web-lint
R1 make web-build && cd web && npm run -s render:lint && npx playwright test -c playwright.render.config.ts render/notes.spec.ts render/tiles-groups.spec.ts render/notes-places.spec.ts render/notes-window.spec.ts render/connection.spec.ts
```

### Reviewer-Verified

- `web/src/connection/words.ts` imports nothing and holds only the three shared words; each
  surface's ending stays in that surface's module.
- The glyph builder creates its svg and `use` in the SVG namespace, and each host's glyph sits at
  the same place in its parent as the static button did (`git show main:web/index.html`, lines 106
  and 590, is the reference).
- `web/src/sessions/` imports nothing from `web/src/render/`: the class rule is applied by the
  renderer, not carried through the tile chrome model.
- `web/src/style.css` needed no change.
- No kept test or render assertion only checks that something is gone (the developer's standing
  ruling).

## Doc Delta

No doc change.

No feature spec sentence changes: every text and control reads as before. doc-reconcile checks
`docs/diagrams/web-components.md` against the tree for the new `web/src/connection/` folder.

## Out of scope

- The rail's note marker (`.mk`, `web/src/render/notes.ts`) is a different element from the glyph
  and keeps its own rule.
- The masthead's own titles for its connected, connecting and updating states are one surface's
  text, not shared words, and stay in `web/src/features/connectionhealth.ts`.
- The reader's unknown-session text and the note window's removed-session notice are not
  connection wording.
