# Plan: sweep-2026-12-13-b-4

**Format**: 2
**Status**: completed
**Shape**: fix
**Work Type**: web
**E2E Scope**: none
**Fixture plan**: none
**Render fixtures**: groups-summary, notes
**Features**: rail, groups, notes, shortcuts
**Touches**: launch, focus, usage
**Description**: Every hover tip comes from one owner (`web/src/render/hovertip.ts`), so the group popover, the note marker tip and the location panel follow their anchor and close when it is gone, as the rail timer tip already does; every chord the dashboard shows is derived from the shortcuts binding table instead of being typed by hand.

## Symptom

### e6 — The rail timer tip behaves unlike other hover tips

- [ ] **The rail timer tip behaves unlike other hover tips** — the rail card's timer tip keeps
  its own show, close and refresh rules, which already differ from the shared hover tip's. Expected:
  every hover tip, the timer tip included, comes from one owner and behaves the same. From the isolation audit (`plans/_audit/isolation-2026-12/report.md`). Filed 2026-12-13.

No GitHub issue.

### e18 — Shortcut labels are typed by hand

- [ ] **Shortcut labels are typed by hand** — buttons, tooltips and the page show chords such as ⌥⌘G, ⌥⌘N and ⌘↑ as hand-typed text, apart from the shortcuts table that binds them. Expected: every shown chord comes from the shortcuts table, so changing a binding changes its label. From the isolation audit (`plans/_audit/isolation-2026-12/report.md`). Filed 2026-12-13.

No GitHub issue.

## Findings

Full research, `## Answers` included: `plans/sweep-2026-12-13-b/research/e6.md` and
`plans/sweep-2026-12-13-b/research/e18.md`. The agents read those files for the per-line detail;
what binds is below. Every ownership check of the checks block was run on today's tree before this
plan was written and is red there (W2–W6); the matching lines are quoted in the research files (a
plan may not spell a pattern its own checks ban).

### e6

**Reproduced** (this plan, today's tree): W2 fails (`web/src/render/cardtip.ts` exists); W3 prints
6 lines in `web/src/render/cardtip.ts`, `web/src/render/sessions.ts` (`:12`, `:48`) and
`web/src/features/rail.ts` (`:11`, `:64`); W4's listing names two modules, the owner and
`web/src/render/cardtip.ts`.

**Cause.** b4c1e28a built `web/src/render/cardtip.ts` for the timer; 0e547a30 later extracted
`web/src/render/hovertip.ts` and moved the note, group and location tips onto it, leaving the card
tip as its own copy. The two differ three ways: the owner places its panel once, at mount
(`hovertip.ts:39`), and its `refresh` only rebuilds on a changed model (`:49-59`), while the copy
re-places on every refresh and closes when its anchor has left the layout (`cardtip.ts:47-56`); the
owner closes on its **anchor's** leave and press (`hovertip.ts:66-68`), the copy on the **card's**,
with the timer's own leave only cancelling a pending open (`cardtip.ts:59-66`); and the copy
ignores a re-enter of the timer its open panel already anchors (`cardtip.ts:60`). The group
popover has no refresh at all: `web/src/render/grouppopover.ts:97` returns `attach` and `close`
only, and the rail's render pass refreshes the card tip and the note tip but not it
(`web/src/features/rail.ts:214-215`), so an open popover keeps the members and the place it opened
with.

**What did not hold.** The research's red assertion — the note-marker tip follows its marker when
a card above changes height under a still pointer — rests on the marker staying under the pointer.
It need not: the marker is a few pixels tall, the close region of that tip is the marker itself
(Q1), and Chrome re-evaluates hover after a layout change
(`plans/cache-hover/review.code.cycle1.md` Note 3, "Chrome's next boundary update"), so a slide
may close the tip before and after the change alike. The certain red is the group popover, which
can be opened by keyboard focus with no pointer involved and is never refreshed today; the
note-marker step is measured by render-tests and kept only if it is red (see Proof).

**Developer's answers (2026-12-13)**: go with the recommendations. Q1 — the owner takes an
optional close region; the timer tip passes its card, every other tip defaults to its anchor.
Q2 — yes, the group popover exposes and calls refresh in this batch (route fix).

### e18

**Reproduced** (this plan, today's tree): W5 prints 2 lines, `web/src/features/groupscopy.ts:30`
and `web/src/render/crumbs.ts:47`; W6's search prints 3 lines, `web/index.html:103`, `:162` and
`:181`. `rg -n 'chordLabel|data-chord' web/src web/index.html` prints nothing.

**Cause.** `web/src/shortcuts.ts:41` keeps the binding table private and exports only
`matchShortcut`: nothing turns a binding into text, so each of the five places that show a chord
typed its own — the rail ⋯ menu's New group hint (`groupscopy.ts:30`, used at
`web/src/features/groups.ts:378`), the launch breadcrumb's kbd (`crumbs.ts:47`) and three in the
static page (the Focus and Tiles empty lines and the launch dialog heading's kbd).

**What did not hold.** The research names the groups render spec as a guard of the menu hint's
text; no render spec reads it, nor the breadcrumb kbd's text
(`rg -n 'hint|\.kbd' web/render` finds only the launch heading's). Both get a pin (see Proof).
The terminal's ⌘-click link hint (a mouse modifier) and the shell pane's own clear chord are not
rows of the binding table and stay as they are.

**Developer's answer (2026-12-13)**: go, with the recommendations. No question was open.

## Requirements

### Must Have

- **REQ-1**: Hover tips have one owner, `web/src/render/hovertip.ts`. `web/src/render/cardtip.ts`
  is deleted, the rail timer's tip is built on the owner, and no other module under `web/src`
  listens for a pointer entering an element to open a tip. (e6) → W2, W3, W4
- **REQ-2**: The owner's refresh is the union of the two: while a tip is open, each refresh closes
  it when its model reads null or its anchor has left the layout (no client rects), and otherwise
  places the panel against the anchor's current box — rebuilding the panel only when the model
  changed. (e6) → R1
- **REQ-3**: The owner takes an optional close region when a tip is attached. With none, leaving
  or pressing the anchor closes the tip, as today. With one, leaving or pressing the **region**
  closes it, leaving the anchor only cancels a pending open, and the pointer re-entering an anchor
  whose tip is already open leaves it open. (e6) → R2
- **REQ-4**: The rail timer tip behaves as today, now through the owner with its card as the close
  region: it opens 350 ms after the pointer enters the timer, shows the timer's accessible
  description, re-read on every refresh, in a `.cardtip` panel with `role="tooltip"`, follows the
  timer as the card moves, and closes when the pointer leaves or presses the card or the timer is
  gone. (e6) → R2
- **REQ-5**: The group popover is refreshed in the rail's render pass with the other tips: while
  open — by hover or by keyboard focus on the caret — it shows its section's current members and
  states, sits against its header's current box, and closes when its header is gone. (e6) → R1
- **REQ-6**: The note marker tip and the location panel (Focus header and tile) get REQ-2 through
  the owner with no rule of their own: they follow their anchor and close when it is gone. Their
  close region stays their anchor. (e6) → R1, R2
- **REQ-7**: `web/src/shortcuts.ts` exports a pure `chordLabel` that derives the text shown for an
  action's chord from that action's row of the binding table: the modifiers in macOS order
  (⌃ ⌥ ⇧ ⌘) and then the key's glyph — a letter or digit key its character, the up arrow `↑`,
  backslash `\`. (e18) → W1
- **REQ-8**: Every chord the dashboard shows comes from `chordLabel`: the rail ⋯ menu's New group
  hint, the launch breadcrumb's kbd, the launch dialog heading's kbd and the chord in the Focus and
  Tiles empty lines. No module under `web/src` other than `shortcuts.ts`, and no markup in
  `web/index.html`, spells a chord as shown text. What the dashboard shows is unchanged, character
  for character. (e18) → W5, W6, R1, R2
- **REQ-9**: The three chords in `web/index.html` become empty spans that name their action
  (`data-chord` holding the action's type), filled once at start by the shortcuts controller
  (`web/src/features/shortcuts.ts`) through a render helper — one filler for the page, not one per
  feature controller. The heading's span keeps `class="kbd"` and `aria-hidden="true"`. The
  breadcrumb builder is handed its kbd text by the launch controller. (e18) → R2, W6

## Affected Files

### Web (web-impl)

- `web/src/render/hovertip.ts` — REQ-2, REQ-3: the refresh union and the optional close region.
- `web/src/render/cardtip.ts` — REQ-1: deleted.
- `web/src/render/sessions.ts` — REQ-1, REQ-4: the card's timer attaches through the owner with
  its card as the region (`:12`, `:48`, `:280`); the `.cardtip` panel builder and the
  accessible-description model live with it or in a thin sibling render module, as the note
  marker's does in `web/src/render/notes.ts`.
- `web/src/features/rail.ts` — REQ-1, REQ-5: the timer tip is created through the owner (`:11`,
  `:64`); the render pass refreshes the group popover beside the two it refreshes today (`:214`).
- `web/src/render/grouppopover.ts` — REQ-5: exposes the owner's refresh.
- `web/src/render/CLAUDE.md` — REQ-1: the **Owns** line stops naming `cardtip.ts` (prose only; the
  kb trailer is generated).
- `web/src/shortcuts.ts` — REQ-7: the label derivation, beside the table it reads.
- `web/src/features/shortcuts.ts` — REQ-9: fills the page's marked chord spans at start.
- `web/src/features/groupscopy.ts` — REQ-8: the hand-typed New group chord constant (`:30`) goes.
- `web/src/features/groups.ts` — REQ-8: the rail menu's hint (`:378`) comes from the owner.
- `web/src/render/crumbs.ts` — REQ-8, REQ-9: the kbd text (`:47`) becomes a parameter.
- `web/src/features/launch.ts` — REQ-9: hands the breadcrumb its label (`:374`).
- `web/index.html` — REQ-9: the chords at `:103`, `:162` and `:181` become marked spans.

No sanctioned test-file breakage: web-tests removes the one test import of the constant
(`web/src/features/groupscopy.test.ts`) before the implementation starts.

### Tests (web-tests, render-tests — not web-impl)

- `web/render/groups.spec.ts` — render-tests, before the implementation: the R1 proof and the
  menu-hint pin.
- `web/render/notes.spec.ts` — render-tests, before the implementation: the measured note-marker
  step, kept only if red.
- `web/render/shortcuts.spec.ts` — render-tests, before the implementation: the breadcrumb kbd
  pin, if the harness serves a browse listing.
- `web/render/usage.spec.ts` — render-tests, before the implementation: the re-enter pin.
- `web/src/shortcuts.test.ts`, `web/src/features/groupscopy.test.ts` — web-tests, before the
  implementation: the W1 proof and the replaced test.

### Records (orchestrator, after the implementation, before the gates)

- `docs/features/rail/spec.md` frontmatter `web:` — `web/src/render/cardtip*.ts` goes with the
  file (check-kb refuses a glob that matches nothing); a new render module for the timer tip, if
  web-impl adds one, gets its glob there. Then `make gen-kb`.

## Proof

- **e6, behaviour, red today and green after** — written by **render-tests** in
  `web/render/groups.spec.ts`, as steps of the test that already opens the popover by keyboard
  focus on a header's caret ("keyboard focus reaching a header's caret shows the same popover"),
  where no pointer is involved: with the popover open, (a) a later frame that changes one member's
  state shows that member under its new state in the open popover — red today, the popover keeps
  the rows it opened with; (b) a later frame that changes the height of the rail above the header
  leaves the popover's top within the placement offset of the header's new box — red today, the
  panel stays at the old y; (c) a later frame without that group removes the popover — measured:
  kept if red today, and if it is already green it stays as a step of the same test and the log
  says so. (a) and (b) follow from the code as it stands (no refresh exists to call); either
  passing today is `blocked`. (R1)
- **e6, behaviour, measured** — **render-tests**, `web/render/notes.spec.ts`, a step of the
  marker-hover test ("hovering the long note's marker for 350 ms opens a tooltip…"): with the tip
  open, a later frame that moves the card leaves the tip against the marker's new box. Measure it
  first. If the slide takes the marker out from under the pointer and the tip closes, that is the
  anchor close rule (Q1), true before and after — the step is then not written and the log quotes
  the measurement. This is not a `blocked`. (R1)
- **e6, pin, green today and after** — **render-tests**, `web/render/usage.spec.ts`, added to
  "pressing on the card closes the open cache panel…" before its press: with the panel open the
  pointer moves off the timer to another point of the same card and back onto the timer, and the
  panel is visible at once and still visible 100 ms later — never closed and reopened after the
  delay. It pins REQ-3's re-enter clause, which no test holds and which the owner's default enter
  rule would break. Green today by design; red today is `blocked`. (R2)
- **e6, the owner tested once** — REQ-2 is the owner's behaviour and is proven through one user,
  the group popover; the note marker tip and the location panel reach the same code and get no
  copy of those steps (`docs/conventions.md` § Writing tests, one behaviour tested once).
- **e6, ownership, red today and green after** — W2, W3, W4, run by the orchestrator.
- **e6, guards, unchanged** — the timer tip: `web/render/usage.spec.ts` ("a pointer that leaves a
  card timer inside the popover delay opens no panel…", "pressing on the card closes the open cache
  panel…", the group popover's timers) and the scoped E2E gate over `web/e2e/cache-warmth.spec.ts`
  (stays open and counts down while a card above changes height, and across reconnects); the other
  tips: `web/render/groups.spec.ts` (hover, leave, press, focus), `web/render/notes.spec.ts`,
  `web/render/card-location.spec.ts`, `web/render/tiles-groups.spec.ts`. (R1, R2)
- **e18, logic, red today and green after** — written by **web-tests** in
  `web/src/shortcuts.test.ts`: one `it.each` table, "chordLabel derives every shown chord from the
  binding table" — `new-group` → `⌥⌘G`, `new-session` → `⌥⌘N`, `launch-parent-dir` → `⌘↑`,
  `toggle-view` → `⌘\`, `focus-neediest` → `⌥⌘0`. Red today: `chordLabel` is not exported, so the
  file fails to compile or the call throws. It replaces "the rail menu shows the ⌥⌘G chord" in
  `web/src/features/groupscopy.test.ts`, which web-tests deletes with its import in the same
  commit and names in its log. (W1)
- **e18, pins, green today and after** — **render-tests**, each an added assertion in a test that
  already shows the control, never a test of its own: the rail ⋯ menu's New group item shows `⌥⌘G`
  (`web/render/groups.spec.ts`, the test that opens the rail menu and reads its items); the launch
  breadcrumb's kbd reads `⌘↑` (`web/render/shortcuts.spec.ts`, the launch dialog heading test),
  written only if the render harness serves the browse listing that draws the breadcrumb —
  otherwise W1's row and the Reviewer-Verified line cover it and the log says so. Pins are green
  today by design; a red pin is `blocked`. (R1, R2)
- **e18, ownership, red today and green after** — W5, W6. Guards, unchanged:
  `web/render/shortcuts.spec.ts` ("the Focus and Tiles empty placeholders name the new Opt+Cmd+N
  chord", "the launch dialog heading names ⌥⌘N via its kbd chip…"). (R2)

## Edge Cases

1. The pointer leaves the timer inside the 350 ms delay but stays on the card: no panel opens → R2
2. A press on the card closes the timer tip and it stays closed with the pointer still on the
   timer → R2
3. A tip's anchor is removed by a later frame while the tip is open: the tip closes → R1
4. The group popover was opened by keyboard focus, not hover: a refresh keeps it open and places
   it; blur still closes it → R1
5. The rail scrolls under a still pointer: the timer tip follows on the next render pass, as today
   → untested: no deterministic oracle for a scroll between render passes (cache-hover's edge
   case 3, unchanged)
6. A marked span in the page names an action with no single chord (the nine digit chords share one
   action): not used — the three spans name `new-session` → untested: static markup of this
   repository, and R2 pins all three shown texts
7. The empty placeholder is visible before the bundle has run: its chord span is empty until the
   shortcuts controller fills it → untested: one frame at most, before any session data arrives;
   review-browser reads the settled text

## Acceptance Criteria

### Automated Checks

```checks
R1 make web-build && cd web && npm run -s render:lint && npx playwright test -c playwright.render.config.ts render/groups.spec.ts render/notes.spec.ts
R2 make web-build && cd web && npx playwright test -c playwright.render.config.ts render/usage.spec.ts render/card-location.spec.ts render/tiles-groups.spec.ts render/shortcuts.spec.ts
W1 cd web && npx vitest run src/shortcuts.test.ts src/features/groupscopy.test.ts
W2 test ! -e web/src/render/cardtip.ts
W3 ! rg -n 'createCardTip|CardTip\b' web/src
W4 [ "$(rg -l 'mouseenter' web/src --glob '!*.test.ts')" = "web/src/render/hovertip.ts" ]
W5 ! rg -n '= "[^"]*[⌘⌥⇧⌃]|hint: "[^"]*[⌘⌥⇧⌃]' web/src -g '!*.test.ts' -g '!**/src/shortcuts.ts'
W6 [ -z "$(rg -n '[⌘⌥⇧⌃]' web/index.html)" ]
W7 make web-lint
```

### Reviewer-Verified

- The timer tip's panel is the same element as before (`.cardtip`, `role="tooltip"`, text only),
  and `web/src/style.css` needed no change for it.
- The owner has no timer-, note- or group-specific name or branch in it: the close region is a
  parameter, and each user's model and panel builder stay with that user.
- The breadcrumb's kbd text is the label of `launch-parent-dir`, passed in by the launch
  controller; `web/src/render/crumbs.ts` imports nothing from `web/src/shortcuts.ts`.
- The page's chord spans are filled in one place, and the dashboard's composition root stays
  registration-only (kb:adr/process-composition-roots-registration-only).
- No kept test or render assertion only checks that something is gone (the developer's standing
  ruling).

## Doc Delta

**groups** — becomes true: While open, the header popover follows its header as the rail re-renders, shows its members' current states and closes when its header is gone.

**shortcuts** — becomes true: Every chord the dashboard shows — the rail menu's New group hint, the launch dialog's heading and breadcrumb, the two empty-view lines — is derived from the binding table.

No sentence of the rail, notes or focus specs changes: the rail spec's timer-panel sentence
(opens after 350 ms, follows the card, closes when the pointer leaves or presses the card) stays
true word for word; the notes spec already says the marker's tip follows the cache timer's hover
rules; the focus spec's location panel sentence (rebuilt when its content changes, closed when
there is no session) stays true. doc-reconcile checks `docs/diagrams/web-components.md` against
the tree for the deleted module.

## Out of scope

- The restart panel's own copy of the click popover is a separate audit finding; click panels
  are not hover tips.
- The terminal's ⌘-click link hint and the shell pane's clear chord are not rows of the binding
  table and keep their own text.
- A pure refresh-decision helper beside `tipAction`, with a unit test, is the implementer's choice
  and not required.
