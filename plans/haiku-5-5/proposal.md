# Proposal: one pinned test model, bumped in one place

Status: approved and built on plan/haiku-5-5, 2026-12-08. The knock-on below went to the
developer and was decided as run U (kb:adr/canary-no-effort-run-launches-the-no-effort-sample).

## Problem

`claude-haiku-4-5-20251001` is written out in 134 files. Every place that launches a real
`claude`, every fixture and every doc copies the literal id, and its display name and
context window (200000) are copied alongside it. No ADR chose this: the literal arrived with
the harness in a1facd79 and spread by copying. A model bump becomes a 134-file sweep that
has to be sorted by hand.

## Design

1. **One source file.** `internal/claudecode/testmodel.json`:
   `{"id": "claude-haiku-5-5", "displayName": "Haiku 5.5", "contextWindow": 1000000}`.
   It lives in `internal/claudecode` because a model id is Claude-Code-format knowledge
   (hard rule: that knowledge stays in this package).
2. **Every reader takes it from that file.**
   - Go: the file is embedded and exposed as `claudecode.TestModel` (ID, DisplayName,
     ContextWindow). The canary, `claudecodetest` defaults, the unit tests,
     `tools/plugin-eval` and the render-fixture scenarios use it.
   - TypeScript: `web/e2e`, `web/render` and `web/src` tests import the JSON. One helper
     re-exports it as `TEST_MODEL`.
   - Shell: `make test-model` prints the id. `newprobe.sh` writes it into the probe's
     settings and exports `PROBE_MODEL` in `env.sh`.
3. **Docs name the role, not the id.** The CLAUDE.md hard rule, `interface-probe`, `fix` and
   `review-work` say "the pinned test model (`make test-model`)". Example commands use
   `--model "$PROBE_MODEL"` or `--model "$(make -s test-model)"`.
4. **A lint keeps it that way.** A step in `make check` fails when a literal
   `claude-(haiku|sonnet|opus)-<digit>` id appears outside:
   - the source file
   - the history paths (`plans/`, `spikes/`, `docs/history/`, `docs/facts/`, `docs/adr/`)
   - the generated render fixtures
   - an allowlist for the handful of tests that need a specific real id. One example is
     `tools/runs` pricing of a Haiku 4.5 transcript.
5. **Measured shapes get their own named samples.** Some tests need a model's *shape*, not
   the cheap model:
   - "a model that posts no effort key" (kb:fact/effort-levels-per-model)
   - "an id long enough to test header clipping"

   These become named constants that say what they are for (`NO_EFFORT_MODEL`, a synthetic
   long id). They stop borrowing the test model. If Haiku 5.5 posts effort, the no-effort
   sample has to stay a model measured without effort. It is labelled as that, not as the
   pinned model.
6. **Bump procedure** (a runbook, `docs/runbooks/bump-test-model.md`):
   1. Edit the JSON.
   2. Regenerate the render fixtures.
   3. `MUSTER_CANARY_FORCE=1 make canary`. If it is red, follow the red ritual.
   4. `make check`.
   5. Record what the canary measured as facts.

   One edit, one regenerate, one canary.
7. **ADR**: `process-test-model-pinned-in-one-file` (proposed on this branch). It records
   the decision. A model bump then needs no new decision.

## This change (moving to Haiku 5.5)

Build steps 1–7 with the JSON set to Haiku 5.5. Then:
- move every non-history hit to the source
- regenerate the render fixtures
- run the canary forced
- run the hand-back probe
- run `make check`, `make gen-kb && make check-kb`
- commit locally, no push

History records keep the id they were measured on.

## Knock-on to check

- Canary run T launches `sonnet` because "Haiku has no effort"
  (kb:adr/canary-effort-run-launches-sonnet-and-sends-no-prompt). If the canary shows Haiku
  5.5 posts effort, run T could move to the test model. That needs its own superseding ADR,
  not part of this change unless you want it.
- Tests that assert `200000` for a reason unrelated to the model (context-percentage maths)
  keep their own numbers. Only values paired with the model id read from the source.
