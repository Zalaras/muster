---
id: process-plan-impact-report-computed
type: decision
status: accepted
date: 2026-12-07
summary: A script computes the tests and documents that reference what a plan changes, replacing the hand-written list of broken tests; plan-lint fails a stale one.
features: []
tags: [pipeline, testing, user-decision]
files: [.claude/skills/plan-work/scripts/plan-impact.py, .claude/skills/plan-work/scripts/plan_impact_test.py, .claude/skills/plan-work/SKILL.md, .claude/skills/orchestrate/scripts/plan-lint.sh, .claude/skills/fix-batch/SKILL.md]
tests: []
refs: [kb:adr/process-plan-fixes-boundaries-not-shape, kb:lesson/wire-shape-change-owns-its-fixtures, plan:first-pass]
supersedes: []
---
**Context.** A plan listed "Existing tests this breaks" by hand. No agent or script read the
list, and it was incomplete in five runs since 2026-11-04: notifications' two cycle-1 Criticals
were E2E specs named nowhere. plan-lint had answered twice with a note naming one spec each.

**Options.** (A) More notes, one per incident. (B) A second model reading the plan. (C) Compute
the candidates from the tree and give each tester its own list.

**Decision.** C. `plan-impact.py` reads the plan's existing Affected Files, the routes and the
message types of its Protocol Contract, and writes `plans/<plan>/impact.md`: per owning tester,
the files that are named after a changed Go file, import a changed web module, quote a changed
route or message type, or (render and E2E) use a changed file's name; then the feature specs and
diagrams `kb for` names for the changed files. A reference shared by more than twelve of an
owner's files is summarised, not listed. The planner reads it before settling requirements and
each tester reads its section. A plan carries `**Format**: 2`; for such a plan plan-lint fails a
missing report or one built from other inputs, and an older plan gets a note. The hand-written
list and the two per-spec notes are removed.

**Consequences.** The report is candidates, not a verdict, and it cannot see a test that pins a
whole object without naming it; the web lint's wire-shape rule covers that. A small-track batch
writes one too.
