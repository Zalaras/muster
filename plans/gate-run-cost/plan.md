# Plan: gate-run-cost

**Status**: completed
**Shape**: chore
**Work Type**: tools
**Features**: none
**Description**: A gate run reuses a suite PASS across docs-only commits and runs its fast checks before its slow suites; a question to the developer holds only the work its answer decides.

## Symptom

The developer, 2026-12-01: the global-terminal prototype "took minutes to spin up but to integrate
properly took 9hrs", and even counting the gate lock that seemed excessive.

## Findings

Measured from the run's session transcript and the gate logs' timestamps (9 h 22 min in all):

- Agents working 225 min, gates running 152 min, waiting for the gate lock 86 min, waiting on the
  developer 98 min. The feature was built in 37 min and fully tested by 2 h 38 min; the two review
  cycles found one Critical and one Major.
- The whole E2E suite ran three times at 18–19 min each. Both cycle gates fell back to scope `all`
  (a shared E2E helper, then `web/package.json`), and Final Validation re-ran it on a tree that
  differed from cycle 2's only in docs: 29 min of gates behind a 22-min lock wait.
- A wave-2 gate is about 15 min and ran three times: once red on a stale file pattern that the
  10-second kb check reported after 12 min of suites, once on a test that timed out under load.
- One question whose documented option changed no code held the run for 84 min.
- The whole suite took 6–7 min until 2026-11-20 and 17–19 min since, at nearly the same test
  count. That is a separate investigation.

## Change

- `gates.sh`: a suite's PASS is keyed on the code alone (ADR `process-gate-suite-passes-keyed-on-code`).
- `gates.sh`: fast checks first, slow suites only when all passed, `--all` to run them anyway
  (ADR `process-gates-fast-checks-before-suites`).
- `orchestrate/SKILL.md`: a question holds only the work its answer decides (ADR
  `process-pending-question-blocks-only-dependent-work`); the gate and Final Validation wording.
- `gates_test.py`, run by `make hooks-test`.

## Out of scope

Still under discussion with the developer: when the one whole-suite run happens and whether a
harness-wide change keeps a cycle gate scoped; the E2E slow-down since 2026-11-20.

## Automated Checks

- `python3 .claude/skills/orchestrate/scripts/gates_test.py`.
- `make check-kb`.
