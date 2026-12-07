---
id: process-gate-doc-checks
type: decision
status: accepted
date: 2026-12-07
summary: The pre-review gate fails on a deviation with no ADR, a doc-delta log line with no disposition, and a kb-named diagram neither changed nor waived.
features: []
tags: [pipeline, user-decision]
files: [.claude/skills/orchestrate/scripts/doc-checks.py, .claude/skills/orchestrate/scripts/doc_checks_test.py, .claude/skills/orchestrate/scripts/gates.sh, .claude/skills/orchestrate/doc-upkeep.md, .claude/skills/orchestrate/SKILL.md]
tests: []
refs: [kb:adr/process-doc-reconcile-after-review, kb:adr/knowledge-diagrams-are-mermaid-records, plan:first-pass]
supersedes: []
---
**Context.** The orchestrator's doc upkeep was a prose checklist. Since 2026-11-04 stale diagrams,
deviations left at `ADR: pending` and `doc-delta:` lines never folded into the staged delta were 17
rework items across seven runs; each was found by a reviewer, by `/land`, or by nobody
(`plans/_audit/first-pass-improvements.md`).

**Options.** (A) Reword the checklist again. (B) A reviewer for docs. (C) A script in the gate
that proves each line was dealt with.

**Decision.** C. `doc-checks.py` runs as a fast check in every baseline gate on a plan branch and
fails, saying what to write, on: a `deviation:` log line that cites no existing `kb:adr/` record; a
`doc-delta:` log line ending in neither `→ delta: folded` nor `→ delta: none — <why>`; and a
`kb:diagram/` record that `kb for` names for a changed file and that is neither changed on the
branch nor waived by `kb:diagram/<slug>: unchanged — <why>` in `plans/<plan>/doc-delta.md`. The
staged delta is therefore seeded in the Doc-Upkeep Backstop, before review, not at Step 7.

**Consequences.** The check proves a line was handled, not that it was handled correctly: the
reviewer still reads the delta's claims and doc-reconcile still verifies them against code. A run
pays a waiver line for each diagram it leaves alone.
