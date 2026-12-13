# Plan: sweep-2026-12-13-2

**Format**: 2
**Status**: completed
**Shape**: refactor
**Work Type**: web
**E2E Scope**: new-specs
**Fixture plan**: none
**Render fixtures**: usage-known, usage-model, unbound-sessions, claude-version-above, dead-session, three-states, empty
**Features**: usage, update
**Touches**: connection, actions, issue, surfaces, settings, shortcuts
**Description**: Retire the hand-built fake-page unit tests of the masthead, the Updates section and restart confirm, the banner, the action-error alert, the context row, the Issue button and the dead-session surface: delete what a browser test already covers, move the uncovered display claims to render or E2E steps, and unit-test the model-week and restart-impact decisions as plain functions.

## Symptom

### e2 — Masthead and update unit tests build fake pages

Part 2 of the four-way split of the TODO entry "Unit tests build fake pages instead of testing logic"
(no GitHub issue). This part's files: `web/src/render/{masthead,update,banner,issue,context,actionerror,dead}.test.ts`,
the source modules `render/masthead.ts` → `sessions/usage.ts` and `render/update.ts` →
`features/updateview.ts`, and the specs `render/{usage,connection,update,actions,notes-places}.spec.ts`,
`e2e/{masthead-indicators,update}.spec.ts`. Carries gap 1 (the Updates section's `aria-busy`).

## Findings

Full research: `plans/sweep-2026-12-13/research/e2.md` (`## Answers` included). Per-test triage
(bucket a delete / b move / c extract / d keep / a† delete-with-reason, each with its evidence line):
`plans/_audit/test-audit-2026-12-12/fake-dom-triage/fakedom-a.md` (§ masthead.test.ts),
`fakedom-b.md` (§ update.test.ts, § dead.test.ts), `fakedom-c.md` (§ actionerror, § banner,
§ context, § issue). The test agents work from those rows; this plan does not copy them.

**Reproduced** (`cd web && sh scripts/unit-lint.sh --census`, main @ 6ab43a22): all seven files of this
part are flagged — masthead 24 stand-in lines, update 19, dead 7, actionerror 1, banner 1, context 1, issue 1.

**Cause.** The render modules compute their decision inside the function that writes the DOM, so the
only way to unit-test the decision was to fake the DOM. For this part: the model-week option list,
placeholder and rebuild decision live inside `renderUsageModelWeek` (`render/masthead.ts`, with the
private `namesEqual`); the restart-impact sentence is built inside `renderRestartImpact` (`render/update.ts`).

**Triage counts for this part.** masthead 37 entries (a 23, b 6 incl. 1 E2E, c 7, d 1); update 23
(a 12 incl. 2 a†, b 5, c 6); dead 10 (a 9 incl. 5 a†, b 1); actionerror 4 (a 3, b 1); banner 5
(a 3, b 2); context 6 (a 6); issue 2 (a 2).

**Developer's answers (binding).**
1. A test of a state production cannot reach is deleted only after the production code path showing
   it unreachable is cited in the test log; a reachable one is kept as a plain-function unit test or
   moved to render. Applies to masthead #4 (`d`, throws without `.sr-only`), update's two a† rows,
   and dead's five a† rows (those duplicate `terminal/notice.test.ts` — cite the duplicate row).
2. A claim needing daemon state no recorded fixture has becomes a step in an existing E2E test, never
   a new render scenario: the section `aria-busy` pair, the restart confirm's close-on-daemon-down and
   open-twice rows, and the banner's `.neutral` class go to `e2e/update.spec.ts` steps (open-twice may
   instead be deleted under answer 1 if it is a no-op in a real DOM, cited).
3. (Part 4's.)
4. If the Updates section's `aria-busy` browser check fails, it is fixed in this batch as a small bug
   (web-impl, `render/update.ts`).
5. The Proof is a census checks line (red today); the gaps are green-phase additions, not Proofs.
   Order: web-impl extracts, then web-tests / render-tests / e2e-specs retire and re-home.
6. `unit-lint.sh` is not edited in this part.
7. Element reuse across a data change gets node tags added to existing E2E/render steps, not dropped
   (masthead #2, #3, #8, #33).

## Requirements

### Must Have

- **REQ-1**: The census no longer lists any of `render/{masthead,update,banner,issue,context,actionerror,dead}.test.ts`;
  every surviving unit test of those modules calls a plain function with plain values (no stand-in
  element, document or `createElement` stub). (e2) → W1
- **REQ-2**: The decisions are plain exported functions with table tests: in `src/sessions/usage.ts`,
  the model-week options from `modelScoped` (null / undefined / [] / list with or without the pref) and
  the selected name — option names, whether a disabled placeholder is prepended, whether any windows
  exist, the selected bucket (`modelWeekOptions` per the triage); whether the select must be rebuilt
  from the previous and next `{names, placeholderNeeded}` (`selectNeedsRebuild`); the stale flag and
  title from the fetch error (`modelWeekStale`, may fold into `modelWeekOptions`); in
  `src/features/updateview.ts`, the restart-confirm body text from a restart impact
  (`restartImpactText`: empty, one shell, plural comma-joined, global shell alone as "Terminal",
  Terminal first and counted, null title → "untitled"). The DOM writers call them and behave as
  before. (e2) → W2, W3
- **REQ-3**: Every triage row marked **b** for this part's files is asserted in a browser at the level
  its row names (render spec with the named fixture, or a line in the named existing E2E step), or —
  for a row whose state the code cannot reach or that has no observable effect — deleted with the
  code path cited in the test log (answer 1). (e2) → R1, E1
- **REQ-4** (gap 1): while an update apply is in flight the Settings dialog's Updates section carries
  `aria-busy="true"`, and it no longer does once the apply finishes (`e2e/update.spec.ts`, the
  "clicking Update swaps the on-disk binary…" step, after the `Downloading` assertion and after
  `release()`). (e2) → E1
- **REQ-5** (gap 3): node reuse in the masthead is asserted in a browser — no live-region rewrite
  across a repeat render (`render/usage.spec.ts`, `usage-known`, MutationObserver across `settleFor`),
  a single `.num` node and no `.bar` across ticks for `unbound-sessions`, one bar/num/resets each after
  the tick in the `usage-model` select-reuse test, and pending→down rewriting only the word
  (`e2e/masthead-indicators.spec.ts`). (e2) → R1, E1

## Affected Files

### Web (web-impl)

- `web/src/sessions/usage.ts` — REQ-2: `modelWeekOptions`, `selectNeedsRebuild`, `modelWeekStale` (the latter may fold into the first).
- `web/src/render/masthead.ts` — REQ-2: `renderUsageModelWeek` calls the extracted functions; `namesEqual` moves with `selectNeedsRebuild`.
- `web/src/features/updateview.ts` — REQ-2: `restartImpactText`.
- `web/src/render/update.ts` — REQ-2: `renderRestartImpact` writes `restartImpactText(impact)`; REQ-4 only if the E2E `aria-busy` check is red (answer 4).

### Tests (web-tests, render-tests, e2e-specs — not web-impl)

- web-tests: delete the fake-DOM tests of `web/src/render/masthead.test.ts`, `web/src/render/update.test.ts`, `web/src/render/banner.test.ts`, `web/src/render/issue.test.ts`, `web/src/render/context.test.ts`, `web/src/render/actionerror.test.ts`, `web/src/render/dead.test.ts` per the triage; table tests of the extracted functions in `web/src/sessions/usage.test.ts` and `web/src/features/updateview.test.ts` (REQ-1, REQ-2).
- render-tests: `web/render/usage.spec.ts`, `web/render/connection.spec.ts`, `web/render/update.spec.ts`, `web/render/actions.spec.ts` rows (REQ-3, REQ-5).
- e2e-specs: lines in existing steps of `web/e2e/masthead-indicators.spec.ts` and `web/e2e/update.spec.ts` (REQ-3, REQ-4, REQ-5).

## Proof

- **e2** — the census checks line W1, red today (the seven files listed, see Findings), green once
  web-tests has retired them. No agent writes it; the orchestrator runs it before and after.
  The extracted functions' tables (W2), the re-homed rows (R1, E1) and the `aria-busy` step (E1) are
  green-phase work, not Proofs (answer 5).

## Edge Cases

None.

## Acceptance Criteria

### Automated Checks

```checks
W1 cd web && ! (sh scripts/unit-lint.sh --census | grep -E 'WARN  src/render/(masthead|update|banner|issue|context|actionerror|dead)\.test\.ts')
W2 cd web && npx vitest run src/render/ src/sessions/usage.test.ts src/features/updateview.test.ts
W3 make web-lint
R1 make web-build && cd web && npm run -s render:lint && npx playwright test -c playwright.render.config.ts render/usage.spec.ts render/connection.spec.ts render/update.spec.ts render/actions.spec.ts
E1 make e2e SPECS='e2e/masthead-indicators.spec.ts e2e/update.spec.ts'
```

### Reviewer-Verified

- Every deleted test whose triage row is **a** has its cited covering assertion still present at (or near) the cited line; every **a†** / **d** / unreachable deletion cites the production code path (or the duplicate unit test) in the test log.
- The extractions change no displayed string and no DOM write order; `renderUsageModelWeek` rebuilds the select in exactly the cases it did before, and the restart confirm's body text is unchanged.

## Doc Delta

No doc change. No behaviour changes; no module moves directory, so kb:diagram/web-components stays true.

## Out of scope

- Parts 3–4 of the split (tiles/settings/launch/notify, the lint and its false positives) — already filed as their own entries.
