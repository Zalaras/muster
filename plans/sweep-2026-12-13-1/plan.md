# Plan: sweep-2026-12-13-1

**Format**: 2
**Status**: completed
**Shape**: refactor
**Work Type**: web
**E2E Scope**: new-specs
**Fixture plan**: none
**Render fixtures**: added-dirs-two, bypass-launch, three-states, focus-header-long, unbound-sessions, shortcuts-rail, empty
**Features**: rail, focus
**Touches**: card-location, groups, actions, surfaces
**Description**: Retire the hand-built fake-page unit tests of the rail cards, focus keeping, the Focus header, the location panel, the hover tip and the Focus main area: delete what a browser test already covers, move the uncovered display claims to render or E2E steps, and unit-test the decisions as plain functions.

## Symptom

### e1 — Rail and focus-header unit tests build fake pages

Part 1 of the four-way split of the TODO entry "Unit tests build fake pages instead of testing logic"
(no GitHub issue). This part's files: `web/src/render/{sessions,focuskeep,mainhead,locationpanel,hovertip,focusview}.test.ts`,
the source modules `render/sessions.ts`, `render/focuskeep.ts`, `render/hovertip.ts` (and
`render/focusview.ts`, see Findings), and the specs `render/{rail,card-location,focus,diff}.spec.ts`,
`e2e/{focus-marker,added-dirs,card-location,effort-header}.spec.ts`.

## Findings

Full research: `plans/sweep-2026-12-13/research/e1.md` (`## Answers` included). Per-test triage
(bucket a delete / b move / c extract / d keep, each with its evidence line):
`plans/_audit/test-audit-2026-12-12/fake-dom-triage/fakedom-a.md` (§ sessions.test.ts, § mainhead.test.ts),
`fakedom-b.md` (§ focuskeep, § hovertip, § locationpanel), `fakedom-c.md` (§ focusview). The test
agents work from those rows; this plan does not copy them.

**Reproduced** (`cd web && sh scripts/unit-lint.sh --census`, main @ 6ab43a22): all six files of this
part are flagged — sessions 64 stand-in lines, focuskeep 13, mainhead 11, locationpanel 3, hovertip 4,
focusview 1. `sessions.test.ts` (1233 lines) carries a hand-written element tree with its own
CSS-selector parser.

**Cause.** The render modules compute their decision inside the function that writes the DOM, so the
only way to unit-test the decision was to fake the DOM. For this part: the last-pinned rule is the
private `lastPinnedSessionId` (`render/sessions.ts:340`); the control-key rule is the private
`controlKeyOf(active: HTMLElement)` (`render/focuskeep.ts`); the hover tip's open/keep/rebuild/close
choice is inline in `show`/`refresh` (`render/hovertip.ts`); the sizenote's hidden/text choice is
inline in `renderSizenote` (`render/focusview.ts`).

**Triage counts for this part.** sessions 38 entries (a 32, b 5, c 1); mainhead 29 (a 20, b 9);
focuskeep 5 (a 1, b 1, c 3); hovertip 10 (a 3, c 7); locationpanel 16 (a 8 incl. 2 a†, b 6, c 1, d 1);
focusview 8 (a 6, b 2).

**Developer's answers (binding).**
1. A test of a state production cannot reach is deleted only after the production code path showing
   it unreachable is cited in the test log; a reachable one is kept as a plain-function unit test or
   moved to render. This decides focusview's NBSP row: the reserving state is reachable (it holds
   between a terminal mounting and its first `refit()`, `render/focusview.ts` doc comment), so it
   becomes a plain unit test of an extracted `renderSizenote` decision (hence `focusview.ts` in
   Affected Files, beyond the research's list).
2. A claim needing daemon state no recorded fixture has (sessions #32 a linked-worktree launch,
   mainhead #16 a repo-less launch with added dirs) becomes a step in an existing E2E test, never a
   new render scenario.
3. (Part 4's.) 4. (Part 2's.)
5. The Proof is a census checks line (red today); the three gaps are green-phase additions, not
   Proofs. Order: web-impl extracts, then web-tests / render-tests / e2e-specs retire and re-home.
6. `unit-lint.sh` is not edited in this part.
7. Element reuse across a data change gets node tags added to existing E2E/render steps, not dropped.

## Requirements

### Must Have

- **REQ-1**: The census no longer lists any of `render/{sessions,focuskeep,mainhead,locationpanel,hovertip,focusview}.test.ts`;
  every surviving unit test of those modules calls a plain function with plain values (no
  stand-in element, document or selector parser). (e1) → W1
- **REQ-2**: The decisions are plain exported functions with table tests: the last pinned id of an
  ordered session list (null/none when nothing is pinned) in `render/sessions.ts`; the control key of a
  dataset (action+id, session-id root, neither, non-numeric id) in `render/focuskeep.ts`; the hover
  tip's next action from the open key and the next model (none / close / keep / rebuild) in
  `render/hovertip.ts`; the sizenote's hidden flag and text from geometry and reserving (the reserving
  null-geometry case is exactly one U+00A0) in `render/focusview.ts`. The DOM writers call them and
  behave as before. (e1) → W2, W3
- **REQ-3**: Every triage row marked **b** for this part's files is asserted in a browser at the level
  its row names (render spec with the named fixture, or a line in the named existing E2E step), or —
  for a row whose state the code cannot reach or that has no observable effect — deleted with the
  code path cited in the test log (answer 1). (e1) → R1, E1
- **REQ-4** (gap 2): after a manual-mode drag in the rail the dragged card still holds keyboard focus
  (`render/rail.spec.ts`, the "dragging a rail card in manual mode reorders the rail…" test, step (ii)). (e1) → R1
- **REQ-5** (gap 3): node reuse is asserted in a browser — steady-tick cases by a tag plus `settleFor`
  in render (`card-location.spec.ts`, `added-dirs-two`: `.rf-name`/`.plus`), change-then-identity
  cases by a node tag in the existing E2E steps (`e2e/effort-header.spec.ts` level change and Dismiss,
  `e2e/card-location.spec.ts` model change, `e2e/added-dirs.spec.ts` +2→+1, `e2e/focus-marker.spec.ts`
  survivor across Remove). (e1) → R1, E1

## Affected Files

### Web (web-impl)

- `web/src/render/sessions.ts` — REQ-2: the last-pinned rule exported as a plain function (`lastPinnedId` per the triage); `reconcileCards` uses it.
- `web/src/render/focuskeep.ts` — REQ-2: `controlKeyOf` exported, taking a dataset record instead of an element.
- `web/src/render/hovertip.ts` — REQ-2: the open/keep/rebuild/close choice extracted (`tipAction` per the triage); `show`/`refresh` switch on it.
- `web/src/render/focusview.ts` — REQ-2: the sizenote's `{hidden, text}` decision extracted; `renderSizenote` writes it.

### Tests (web-tests, render-tests, e2e-specs — not web-impl)

- web-tests: delete the fake-DOM tests of `web/src/render/sessions.test.ts`, `web/src/render/focuskeep.test.ts`, `web/src/render/mainhead.test.ts`, `web/src/render/locationpanel.test.ts`, `web/src/render/hovertip.test.ts`, `web/src/render/focusview.test.ts` per the triage; table tests of the four extracted functions (REQ-1, REQ-2).
- render-tests: `web/render/rail.spec.ts`, `web/render/card-location.spec.ts`, `web/render/focus.spec.ts` rows (REQ-3, REQ-4, REQ-5).
- e2e-specs: lines in existing steps of `web/e2e/focus-marker.spec.ts`, `web/e2e/added-dirs.spec.ts`, `web/e2e/card-location.spec.ts`, `web/e2e/effort-header.spec.ts` (REQ-3, REQ-5).

## Proof

- **e1** — the census checks line W1, red today (the six files listed, see Findings), green once
  web-tests has retired them. No agent writes it; the orchestrator runs it before and after.
  The extracted functions' tables (W2) and the re-homed rows (R1, E1) are green-phase work, not Proofs
  (answer 5).

## Edge Cases

None.

## Acceptance Criteria

### Automated Checks

```checks
W1 cd web && ! (sh scripts/unit-lint.sh --census | grep -E 'WARN  src/render/(sessions|focuskeep|mainhead|locationpanel|hovertip|focusview)\.test\.ts')
W2 cd web && npx vitest run src/render/
W3 make web-lint
R1 make web-build && cd web && npm run -s render:lint && npx playwright test -c playwright.render.config.ts render/rail.spec.ts render/card-location.spec.ts render/focus.spec.ts
E1 make e2e SPECS='e2e/focus-marker.spec.ts e2e/added-dirs.spec.ts e2e/card-location.spec.ts e2e/effort-header.spec.ts'
```

### Reviewer-Verified

- Every deleted test whose triage row is **a** has its cited covering assertion still present at (or near) the cited line; every **a†** / unreachable deletion cites the production code path in the test log.
- The four extractions change no displayed string and no DOM write order; `reconcileCards`, `captureFocusedControl`, the hover tip and `renderSizenote` behave as before.

## Doc Delta

No doc change. No behaviour changes; no module moves directory, so kb:diagram/web-components stays true.

## Out of scope

- The rail-sort select loses focus when a card is dragged in manual mode (render-tests measured
  `Received: inactive`, plans/sweep-2026-12-13-1/render-tests.md). No spec claims it keeps focus; the
  amended REQ-4 dropped that clause, since this refactor batch changes no behaviour. The developer
  may file it if the select should keep focus.
- Parts 2–4 of the split (masthead/update, tiles/settings/launch/notify, the lint and its false positives) — already filed as their own entries.
