# Plan: sweep-2026-12-13-3

**Format**: 2
**Status**: completed
**Shape**: refactor
**Work Type**: web
**E2E Scope**: new-specs
**Fixture plan**: none
**Render fixtures**: tiles-four, groups-titled, ended-pair, shell-busy
**Features**: tiles, settings, rail, groups, launch, past-sessions, notifications, focus
**Touches**: surfaces, drop, rename
**Description**: Retire the hand-built fake-page unit tests of the tiles, drag reorder, settings dialog, group options and select bar, surface segments, drop guard, anchored panels, effort strip, launch footer, Resume head and notify stack: delete what a browser test already covers, move the uncovered display claims to render or E2E steps, and unit-test the decisions as plain functions.

## Symptom

### e3 — Tiles, settings, launch and notify unit tests build fake pages

Part 3 of the four-way split of the TODO entry "Unit tests build fake pages instead of testing logic"
(no GitHub issue). This part's files: `web/src/render/{tiles,dragreorder,settings,options,selectbar,surfaceseg,dropguard,anchored,effortstrip,launch,launchpast}.test.ts`
and `web/src/features/notify.test.ts`; the source modules `render/{tiles,dragreorder,settings,anchored,effortstrip,launch,launchpast}.ts`,
`sessions/card.ts`, `sessions/effort.ts`, `features/notify.ts`; the specs `render/{tiles,groups,surfaces,notifications}.spec.ts`
and `e2e/{rename,plain-shell}.spec.ts`.

## Findings

Full research: `plans/sweep-2026-12-13/research/e3.md` (`## Answers` included). Per-test triage
(bucket a delete / b move / c extract / d keep / a† delete-with-reason, each with its evidence line):
`plans/_audit/test-audit-2026-12-12/fake-dom-triage/fakedom-a.md` (§ tiles.test.ts, § settings.test.ts),
`fakedom-b.md` (§ dragreorder, § surfaceseg, § dropguard, § anchored, § options, § selectbar),
`fakedom-c.md` (§ effortstrip, § launch, § launchpast, § notify). The test agents work from those rows;
this plan does not copy them.

**Reproduced** (`cd web && sh scripts/unit-lint.sh --census`, this branch after parts 1–2 landed, 19 of
131 files flagged): every render file of this part is flagged — tiles 8 stand-in lines, dragreorder 7,
surfaceseg 7, dropguard 5, anchored 4, settings 4, options 3, selectbar 3, effortstrip 2, launch 2,
launchpast 1 — and `features/notify.test.ts` 3 (its `document`/`window` stubs at :94/:103 and a mocked
builder's `as unknown as HTMLElement` return). notify's one real stand-in is one the census does not
see: fake layout anchors returned through a mocked `requireElement` (notify.test.ts:9-13, 36-50).

**Cause.** The render modules compute their decision inside the function that writes the DOM, so the
only way to unit-test the decision was to fake the DOM: the tile footer words and chrome inside
`renderTileGeometry`/`updateTileChrome` (`render/tiles.ts`); the radio-choice guard copied into three
`change` listeners and the tab wrap inline in a `keydown` listener (`render/settings.ts`); geometry in
`placeAnchored`/`placeAtPoint` (`render/anchored.ts:18,35`); the drag snapshot state inside listeners
(`render/dragreorder.ts`); the strip signature as the private `stripSignature` (`render/effortstrip.ts:4`);
the launch footer and Resume head text inside their renderers (`render/launch.ts`, `render/launchpast.ts`);
the stack top inside `placeStack` (`features/notify.ts:97`).

**Triage counts for this part.** tiles 24 entries (a 18, b 1 E2E, c 5); settings 18 (a 9, b 1, c 6, d 2);
dragreorder 11 (a 7 incl. 2 a†, b 1, c 3); surfaceseg 17 (a 16, b 1); dropguard 5 (a 5 incl. 2 a†);
anchored 9 (c 9); options 4 (a 1, b 3); selectbar 8 (a 6, b 2); effortstrip 5 (a 2, c 3);
launch 11 (a 8, c 3); launchpast 4 (a 1, c 3); notify 22 (a 2, c 3, d 17).

**Developer's answers (binding).**
1. A test of a state production cannot reach is deleted only after the production code path showing
   it unreachable is cited in the test log; a reachable one is kept as a plain-function unit test or
   moved to render. Applies to settings #2-3 (`d`, the open/close guards), dragreorder's two a† rows,
   dropguard's two a† rows and options' "clears the select for no rows".
2. A claim needing daemon state no recorded fixture has becomes a step in an existing E2E test, never
   a new render scenario: surfaceseg's busy → none row (no "shell exited after busy" recording) goes to
   an existing step of `e2e/plain-shell.spec.ts`; tiles #22 (title write skipped while renaming) to
   `e2e/rename.spec.ts`. The options group-name-with-markup row is dropped.
3. The seven false positives are part 4's, fixed in `unit-lint.sh`'s patterns only. notify.test.ts's
   `document`/`window` stubs are browser-API seams of the same kind: this part leaves them for part 4's
   patterns and changes no production seam for them.
5. The Proof is a census checks line (red today); the gaps are green-phase additions, not Proofs.
   Order: web-impl extracts, then web-tests / render-tests / e2e-specs retire and re-home.
6. `unit-lint.sh` is not edited in this part.
7. Element reuse across a data change gets node tags added to existing E2E/render steps, not dropped
   (selectbar's unchanged-count row).

## Requirements

### Must Have

- **REQ-1**: The census no longer lists any of `render/{tiles,dragreorder,settings,options,selectbar,surfaceseg,dropguard,anchored,effortstrip,launch,launchpast}.test.ts`;
  every surviving unit test of those modules calls a plain function with plain values (no stand-in
  element, document or `createElement` stub). `features/notify.test.ts` no longer builds layout
  anchors (no fake `getClientRects`/`getBoundingClientRect` through a mocked `requireElement`). (e3) → W1, W2
- **REQ-2**: The decisions are plain exported functions with table tests: `tileFooter(alive, geometry)`
  and `tileChromeModel(session, ctx)` in `src/sessions/card.ts`; `radioChoice(checked, value, guard)` and
  `adjacentTab(index, key, count)` (render/settings.ts or a pure sibling); `dragStep(state, input)` in
  render/dragreorder.ts (the snapshot-lifecycle reducer: no snapshot outside a `.thead`, consumed once,
  cleared on dragend, a second drop needs a new dragstart); `anchoredPosition(anchor, panel, viewport, options)`
  and `pointPosition` in render/anchored.ts; `effortStripSignature(parts)` in render/effortstrip.ts (*Amended*: decisions/effort-strip-signature-home);
  `launchFooterView(path, branch)` (+ `resumeFooterView`) and `pastHeadText(dirName, count)`; and
  `notifyStackTop(lowestBottom)` in features/notify.ts. The DOM writers call them and behave as before.
  (e3) → W3, W4
- **REQ-3**: Every triage row marked **b** for this part's files is asserted in a browser at the level
  its row names — a focused `.thead` control still focused after `dragTileOnto` (`render/tiles.spec.ts`,
  `tiles-four`); the group select's options replaced on reopen and the select bar's Stop disabled /
  Remove enabled with only ended sessions selected (`ended-pair`) and its unchanged count node kept
  across a tick (`render/groups.spec.ts`); a reopen not rewriting the stored Settings tab
  (`render/notifications.spec.ts`) — or a line in the named existing E2E step (`e2e/plain-shell.spec.ts`
  busy → none, `e2e/rename.spec.ts` tile title not overwritten mid-edit), or — for a row whose state the
  code cannot reach or that has no observable effect — deleted with the code path cited in the test
  log (answer 1). (e3) → R1, E1

## Affected Files

### Web (web-impl)

- `web/src/sessions/card.ts` — REQ-2: `tileFooter`, `tileChromeModel`.
- `web/src/render/tiles.ts` — REQ-2: `renderTileGeometry` / `updateTileChrome` write their results.
- `web/src/render/settings.ts` — REQ-2: `radioChoice` replaces the three listener copies; `adjacentTab` the inline wrap.
- `web/src/render/dragreorder.ts` — REQ-2: `dragStep` reducer; the listeners keep only `closest`/`dataset`/`classList`.
- `web/src/render/anchored.ts` — REQ-2: `anchoredPosition`, `pointPosition`; `placeAnchored`/`placeAtPoint` read rects and write style.
- `web/src/render/effortstrip.ts` — REQ-2: exports `effortStripSignature` (the private `stripSignature`), beside its builder (*Amended*: decisions/effort-strip-signature-home).
- `web/src/render/launch.ts` — REQ-2: `launchFooterView`, `resumeFooterView` (exported here or from a pure `features/launch*.ts` sibling).
- `web/src/render/launchpast.ts` — REQ-2: `pastHeadText`.
- `web/src/features/notify.ts` — REQ-2: `notifyStackTop`; `placeStack` keeps its change cache.

### Tests (web-tests, render-tests, e2e-specs — not web-impl)

- web-tests: delete the fake-DOM tests of `web/src/render/tiles.test.ts`, `web/src/render/dragreorder.test.ts`, `web/src/render/settings.test.ts`, `web/src/render/options.test.ts`, `web/src/render/selectbar.test.ts`, `web/src/render/surfaceseg.test.ts`, `web/src/render/dropguard.test.ts`, `web/src/render/anchored.test.ts`, `web/src/render/effortstrip.test.ts`, `web/src/render/launch.test.ts`, `web/src/render/launchpast.test.ts` per the triage; the anchor tests of `web/src/features/notify.test.ts`; table tests of the extracted functions in `web/src/sessions/card.test.ts`, `web/src/sessions/effort.test.ts` and plain rewrites of the settings, dragreorder, anchored, launch, launchpast and notify tests (REQ-1, REQ-2).
- render-tests: `web/render/tiles.spec.ts`, `web/render/groups.spec.ts`, `web/render/notifications.spec.ts` rows (`web/render/surfaces.spec.ts` only if a surfaceseg row lands there) (REQ-3).
- e2e-specs: lines in existing steps of `web/e2e/plain-shell.spec.ts` and `web/e2e/rename.spec.ts` (REQ-3).

## Proof

- **e3** — the census checks line W1, red today (the eleven render files listed, see Findings), green once
  web-tests has retired them, with W2 (notify builds no layout anchors) red today on `notify.test.ts:9-13`.
  No agent writes them; the orchestrator runs them before and after. The extracted functions' tables
  (W3), the re-homed rows (R1, E1) are green-phase work, not Proofs (answer 5).

## Edge Cases

None.

## Acceptance Criteria

### Automated Checks

```checks
W1 cd web && ! (sh scripts/unit-lint.sh --census | grep -E 'WARN  src/render/(tiles|dragreorder|settings|options|selectbar|surfaceseg|dropguard|anchored|effortstrip|launch|launchpast)\.test\.ts')
W2 cd web && ! grep -nE 'getBoundingClientRect|getClientRects' src/features/notify.test.ts
W3 cd web && npx vitest run src/render/ src/sessions/card.test.ts src/sessions/effort.test.ts src/features/notify.test.ts
W4 make web-lint
R1 make web-build && cd web && npm run -s render:lint && npx playwright test -c playwright.render.config.ts render/tiles.spec.ts render/groups.spec.ts render/notifications.spec.ts render/surfaces.spec.ts
E1 make e2e SPECS='e2e/plain-shell.spec.ts e2e/rename.spec.ts'
```

### Reviewer-Verified

- Every deleted test whose triage row is **a** has its cited covering assertion still present at (or near) the cited line; every **a†** / **d** / unreachable deletion cites the production code path in the test log.
- The extractions change no displayed string, no DOM write order and no drag outcome: `dragStep` reproduces the listeners' snapshot lifecycle exactly; `anchoredPosition` gives the same coordinates `placeAnchored` did.

## Doc Delta

No doc change. No behaviour changes; no module moves directory, so kb:diagram/web-components stays true.

## Out of scope

- Part 4 of the split (the lint, its false positives, and notify.test.ts's `document`/`window` seam stubs, which the census keeps listing until part 4's patterns land) — already filed as its own entry.
