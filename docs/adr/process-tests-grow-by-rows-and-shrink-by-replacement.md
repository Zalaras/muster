---
id: process-tests-grow-by-rows-and-shrink-by-replacement
type: decision
status: accepted
date: 2026-12-12
summary: A new test case is a row or step in its neighbour's test, a redundant test is deleted with its replacement named, and tests never wait out real time.
features: []
tags: [testing, pipeline, user-decision]
files: [docs/conventions.md, .claude/agents/daemon-tests.md, .claude/agents/web-tests.md, .claude/agents/render-tests.md, .claude/agents/e2e-specs.md, .claude/agents/review-work.md, .claude/agents/review-maintainability.md]
tests: []
refs: [kb:adr/process-test-levels-journey-property-logic, plans/_audit/test-audit-2026-12-12/audit-summary.md]
---
**Context.** The 2026-12-12 audit measured 163k test lines against 66k of production. Most was real
coverage, but every tier only grew: fix waves added sibling tests instead of table rows (113
near-duplicate Go clusters), shared code was re-tested in every caller (107 web tests of one HTTP
decoder), render tests were copied per host view and drifted, E2E grew from 614 to 903 tests since
the October re-levelling with each claim paying its own daemon and launch, and about 4 minutes per
sweep plus most Go run time was real time waited out. Guidance said which level a test belongs at
but almost nothing about how to write one, and "never delete a test" left no way to retire one.

**Decision.** `docs/conventions.md` § Writing tests holds per-language practice. A new case is a
row or step before it is a test; shared code is tested once where it lives; a test made redundant
is deleted in the same commit with its replacement named in the log (deleting to go green stays
forbidden); clocks are faked (`synctest`, `vi.useFakeTimers`, `page.clock`); Go tests run
`t.Parallel()` by default; E2E tests sharing a setup are one journey with `test.step`. Reviewers
flag a sibling test that should have been a row, and a test at the wrong level.

**Consequences.** Criterion ids may name a row or a step. Existing tests are consolidated in
separate passes, one tier at a time.
