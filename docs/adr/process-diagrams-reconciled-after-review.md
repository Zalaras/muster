---
id: process-diagrams-reconciled-after-review
type: decision
status: accepted
date: 2026-12-07
summary: doc-reconcile, not the orchestrator, brings the diagram records of changed files up to date after review; the gate holds the branch to it at Final Validation.
features: []
tags: [pipeline, user-decision]
files: [.claude/agents/doc-reconcile.md, .claude/skills/orchestrate/SKILL.md, .claude/skills/orchestrate/doc-upkeep.md, .claude/skills/orchestrate/scripts/gates.sh, .claude/skills/fix-batch/SKILL.md, docs/diagrams/pipeline-execution-order.md]
tests: []
refs: [kb:adr/process-doc-reconcile-after-review, kb:adr/knowledge-diagrams-are-mermaid-records, kb:adr/process-gate-doc-checks, plan:first-pass]
supersedes: []
---
**Context.** kb:adr/process-doc-reconcile-after-review moved the feature specs and the protocol
document after review because the orchestrator's backstop "ran while the testers ran, against a
tree the fix waves then changed". Diagram records stayed with the backstop, and no record says why.
Stale diagrams were eight rework items across seven runs since 2026-11-04, the largest single
script-catchable class, and one forced grouped-tile-view's third cycle to `needs-changes`.

**Options.** (A) Keep diagrams in the backstop, with the gate check. (B) Move them to
doc-reconcile, which already reads the code after review. (C) Move every record, ADRs included.

**Decision.** B, with the developer. doc-reconcile runs `doc-checks.py`, reads each named
`kb:diagram/` record against the changed files as they now are, edits it or records
`kb:diagram/<slug>: unchanged — <why>` in the staged delta, and commits the diagrams. The gate's
diagram check runs at Final Validation only. A small-track batch spawns doc-reconcile when a
diagram depicts a changed file, even with no doc claim. C was rejected: the correctness reviewer
judges a deviation by its ADR and blocks on a missing one, so those stay before review.

**Consequences.** The reason recorded for the specs now covers the diagrams: they are read once,
against the tree that lands. kb:adr/knowledge-diagrams-are-mermaid-records still holds — a diagram
is updated in the run that changes what it depicts — only the hand that does it changes.
