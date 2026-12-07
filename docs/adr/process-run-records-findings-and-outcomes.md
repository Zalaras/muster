---
id: process-run-records-findings-and-outcomes
type: decision
status: accepted
date: 2026-12-07
summary: Each run keeps a ledger of its review findings, which the retro classifies by cause and earliest catch point, so the pipeline is judged from its own records.
features: []
tags: [pipeline, user-decision]
files: [.claude/skills/orchestrate/scripts/orch-state.py, .claude/skills/orchestrate/scripts/orch_state_test.py, .claude/skills/retro/SKILL.md, .claude/skills/orchestrate/SKILL.md, tools/runs/stats.go]
tests: []
refs: [kb:adr/process-review-split-three-reviewers-computed-verdict, kb:adr/process-retro-sink-rule, plan:first-pass]
supersedes: []
---
**Context.** The pipeline recorded tokens, rough cost and step times. Asking why runs took three
review cycles meant reading the review files and transcripts of eighteen runs with about 600,000
tokens of Sonnet, and some early-November transcripts were already gone. Three questions had no
record: what each finding was caused by, where the time went, and whether a landed feature needed
fixing afterwards — the only measure that shows a cheaper run was not a worse one.

**Options.** (A) Investigate again when the question comes up. (B) Record the answers as each run
makes them.

**Decision.** B. `merge-review` writes `plans/<plan>/findings.jsonl`: one row per Critical, Major
and Minor of each cycle with its reviewer, severity, tags, confidence and what the merge did with
it (routed, struck, below threshold, a doc issue, the orchestrator's). `/retro` adds two fields a
script cannot judge: the cause (plan, spec, impl, test, review, pipeline) and the earliest point
it could have been caught (plan stop, agent exit, gate, review, emergent). The ledger is committed
with the review and rides the squash. The runs page reads it beside each run's time split, the
fixes that followed its landing and the derived rates.

**Consequences.** How much reaches review that an earlier stage should have stopped is a count,
per run and over time. The two retro fields are a model's judgement, as the 2026-12-06 review's
were. The changes of plan `first-pass` are judged from these records after the next five feature
runs: about one review cycle less, with no more fixes after landing.
