# Review: sweep-2026-12-13-2

**Plan**: sweep-2026-12-13-2
**Verdict**: approved
**Cycle**: 2
**Gates**: 0 failed
**Parts**: code | skipped: browser, maintainability
**Part verdicts**: code approved

_Merged by orch-state.py merge-review; the verdict is computed from the parts and the gate run, never edited by hand._

## Correctness review

# Correctness review: sweep-2026-12-13-2

**Plan**: sweep-2026-12-13-2
**Part verdict**: approved
**Cycle**: 2
**Pack**: kb: pack 52510 words (budget 30000)

Delta re-review over `git diff c082b5e1..HEAD`: commits `4c410c68` (e2e assertion) and `d5487868` (two render titles). The diff touches `web/e2e/update.spec.ts`, `web/render/actions.spec.ts`, `web/render/connection.spec.ts`, `plans/…/test-specs.md` and `plans/…/render-tests.md`. It touches no `web/src` file and no daemon file.

## Requirements

| Req | Implemented | Tested | Status |
|-----|-------------|--------|--------|
| REQ-1 | Yes. Unchanged since cycle 1: the seven fake-DOM files are deleted | W1 (24-W1.log, empty) | pass |
| REQ-2 | Yes. Unchanged since cycle 1: the extracted helpers are in `sessions/usage.ts` and `features/updateview.ts` | W2 (25-W2.log, 374 passed) | pass |
| REQ-3 | Yes. The badge-removal home now fails if the removal branch is gone (Delta, correctness Major 1) | R1, E1; `e2e/update.spec.ts:158-160` | pass |
| REQ-4 | Already true in production (cycle 1) | E1, `e2e/update.spec.ts` aria-busy steps | pass |
| REQ-5 | n/a (tests only) | Unchanged since cycle 1 | pass |

## Build & Tests

E2E tests: pass (151, scoped to 22 files, run against `d5487868`) · Daemon tests (race): not touched by this plan; build (01) and golangci-lint (02, 0 issues) clean · Web tests: pass (3725) · Daemon build: pass · Web build: pass · Lint: pass (web-lint/unit-lint clean, render-lint clean, e2e-lint clean, contrast 0 failures, kb check 0 problems, comment-checks clean). Render suite 674 passed; render fixtures up to date (144 scenarios). All read from $GATES_LOG_DIR (`gates-sweep-2026-12-13-2-c2`), which has 0 failed lines.

## Acceptance Checks

| ID | Command | Result |
|----|---------|--------|
| W1 | `cd web && ! (sh scripts/unit-lint.sh --census \| grep -E 'WARN  src/render/(masthead\|update\|banner\|issue\|context\|actionerror\|dead)\.test\.ts')` | pass (24-W1.log, no output) |
| W2 | `cd web && npx vitest run src/render/ src/sessions/usage.test.ts src/features/updateview.test.ts` | pass (25-W2.log, 374 passed) |
| W3 | `make web-lint` | pass (07-web-lint.log, `unit-lint: clean`) |
| R1 | `make web-build && … render:lint && npx playwright test -c playwright.render.config.ts render/{usage,connection,update,actions}.spec.ts` | pass (30-R1.log, 42 passed) |
| E1 | `make e2e SPECS='e2e/masthead-indicators.spec.ts e2e/update.spec.ts'` | pass (31-E1.log, 23 passed) |
| DOC | doc upkeep + Doc Delta vs what shipped | pass. Nothing changed since cycle 1: no `deviation:` or `doc-delta:` line in any log, and "no doc change" still holds because the delta is test-only |

## Reviewer-Verified Criteria

| ID | Criterion | Result | Evidence |
|----|-----------|--------|----------|
| RV1 | Each deleted **a** row's covering assertion is still present; each **a†**/**d**/unreachable deletion cites a production path or duplicate test | pass | Unchanged since cycle 1. The **b** row "renderSettingsBadge: removes aria-label/data-update, hides dot" now has a falsifiable home at `e2e/update.spec.ts:158-160` |
| RV2 | The extractions change no displayed string or DOM write order | pass | Unchanged since cycle 1. The delta touches no `web/src` file |

## Hard-Rule Checklist

| # | Rule | Result |
|---|------|--------|
| 1 | Adapter boundary | pass (test-only delta) |
| 2 | Terminal-output state parsing | pass |
| 3 | Blocking hook handler | pass (n/a) |
| 4 | Bare tmux / resize-pane | pass (n/a) |
| 5 | Payload logging | pass |
| 6 | Empty-gauge dishonesty | pass |
| 7 | Identity on `session_id` | pass (n/a) |
| 8 | Settings trespass | pass |
| 9 | Real `claude` outside canary/probes | pass |

## Delta (delta re-review only)

| Prior issue (id) | Status | Fix commit | Verified how |
|---|---|---|---|
| correctness Major 1 `[e2e-specs]` web/render/update.spec.ts:a dev build shows the not-checked readout:badge removal never exercised | resolved | `4c410c68` | Read the diff. `e2e/update.spec.ts:159-160` now asserts `settingsButton` has no `aria-label` and no `data-update`. This runs right after the uncheck hides the dot. The step before (`:134-138`) asserts `aria-label="Settings, update available"` and `data-update="available"` on the same daemon, so the attributes go from set to cleared. If `renderSettingsBadge`'s `else` branch (`web/src/render/update.ts:83-84`) stopped removing them, these lines would fail. `settingsButton` was already imported (`:14`). Nothing else changed. E1 and the scoped e2e line ran green on `d5487868` |

The orchestrator owns prior Minors. For the record, correctness Minor 1 (the actions.spec title) is retitled in `d5487868`, and the title is now true of the body.

## Issues

### Critical

None.

### Major

None.

### Minor

None.

### Notes

1. **[note]** The fix's red proof (break `renderSettingsBadge`, watch the step fail) was not run, because the e2e-specs agent may not edit `web/src`. test-specs.md says this openly. Set-then-cleared on the same element is enough to show the assertion can fail.
2. **[note]** `d5487868` also retitles `web/render/connection.spec.ts`'s first test so it names the alarm banner (cycle 1 correctness Note 4). The new title is true of the body.
