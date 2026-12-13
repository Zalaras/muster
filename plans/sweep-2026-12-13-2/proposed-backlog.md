# Proposed backlog: sweep-2026-12-13-2

## Retro: sweep-2026-12-13-2

56 min wall-clock to review approval (timings: run 06:51–07:47), 2 review cycles (cycle 1 needs-changes:
1 Major, 1 Minor; cycle 2 approved on a delta re-review), 1 fix wave, 1 pre-review web-impl fix, 3 gate
runs (all 0 failed) plus Final Validation (full E2E + `test-race`, 0 failed). Run unattended under
`scripts/sweep.py`; `Skill(retro)` was refused again, so this followed `.claude/skills/retro/SKILL.md` by hand.

1. **A re-homed absence assertion landed on a fixture where it cannot fail.** The triage row for
   "renderSettingsBadge: removes aria-label/data-update" named `r/update.spec.ts` on `empty`
   (fakedom-b.md § update); the plan carried it (Render fixtures: `empty`), render-tests wrote it, and it
   passed with the removal branch deleted — the only shown→cleared transition is in `e2e/update.spec.ts`
   (review.cycle1.md, Major 1; finding 1, cause plan, earliest plan-stop). It cost the whole second review
   cycle and a fix wave. `e2e-specs.md` already says an absence assertion is "true before the feature
   exists" and must be proven red; `render-tests.md` has no such rule, and the triage rows for parts 3–4
   contain more "assert X is absent" targets (the banner `.neutral` removal here was accepted as the same weakness).
   **Summary:** a moved "X is removed" claim needs a test that shows X present first.
   Proposal: lesson `docs/lessons/rehomed-absence-on-a-state-that-never-had-it.md` roles [retro] — "A
   fake-DOM 'removes X' row was re-homed as `not.toHaveX` on a fixture where X never appeared; it could
   not fail and cost a review cycle. A removal claim moves to the step where X was just asserted present."
   No check can tell a vacuous absence from a real one without breaking the product. **Change requested:** no.

2. **The research's home for an extraction made `render/` import `features/`.** `restartImpactText` in
   `features/updateview.ts` (research e2 § Files, carried into the plan) forced `render/update.ts` to
   import from `features/` — an edge kb:diagram/web-components does not draw ("features above render")
   and a type cycle. Caught by me at doc-checks before review; one web-impl round (789caddd). No gate
   fails on that edge today; on `main` no `render/` module imports `features/`, so it is zero-exception.
   **Summary:** fail the web lint when a `render/` module imports from `features/`.
   Proposal (mechanise, product tooling — the developer's to file): a Biome `noRestrictedImports`
   pattern (or a grep in `make web-lint`) rejecting `../features/` under `web/src/render/`. Part 3's
   research proposes `features/launchcrumbs.ts` as a home for `launchFooterView`, which `render/launch.ts`
   would import — the same edge. **Change requested:** yes.

Not proposing: the comment-pass strip left the working tree stripped while a web-impl fix ran, so the
fix committed the stripped comment (restored in ad270b99, judge then dropped it) — one-off, my ordering;
`Skill(retro)` refused in print mode — already proposed by sweep-2026-12-13-1's retro.

Code observation (for the developer to file or drop): review-browser saw the model-week readout keep its
last good "61%" with no stale mark while the daemon is down (review.browser.cycle1.md note 2); not caused
by this batch.

## Decisions (the developer, 2026-12-13)

1. Lesson: re-homed absence claim — filed (widened with sweep-2026-12-13-3 item 3): docs/lessons/rehomed-guard-claim-shown-red-first.md.
2. Fail the web lint when render/ imports features/ — not doing.
3. Model-week readout keeps its last value while the daemon is down — filed: TODO.md § Bugs, "The model-week readout keeps its last value while the daemon is down".
