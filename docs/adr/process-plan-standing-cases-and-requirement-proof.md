---
id: process-plan-standing-cases-and-requirement-proof
type: decision
status: accepted
date: 2026-12-07
summary: A plan answers a fixed list of standing cases per surface in a table and ends each requirement with its criteria; plan-lint fails a gap. A two-plan trial.
features: []
tags: [pipeline, revisit, user-decision]
files: [.claude/skills/plan-work/standing-cases.tsv, .claude/skills/plan-work/scripts/plan-proof.py, .claude/skills/plan-work/scripts/plan_proof_test.py, .claude/skills/plan-work/SKILL.md, .claude/skills/orchestrate/scripts/plan-lint.sh]
tests: []
refs: [kb:adr/process-plan-fixes-boundaries-not-shape, kb:adr/process-retro-sink-rule, kb:adr/process-prototype-first-track, plan:first-pass]
supersedes: []
---
**Context.** A plan stated requirements and states in prose. Since 2026-11-04 a state the plan was
silent on was settled mid-run in seven runs, by debate, question or amendment, about two hours
each in claude-tmp-files and grouped-tile-view; a requirement clause no criterion covered recurred
in four. A gap in prose is invisible. The developer rejected a plan-critic agent.

**Options.** (A) More sentences in the skill. (B) A critic. (C) Structure a lint can read.

**Decision.** C, as a trial. `standing-cases.tsv` lists the cases every surface must answer (no
data yet, daemon down, nothing to show, all ended, emptied, an overlay, the smallest host, other
hosts) and the daemon's (hook loss, `/clear`, restart, nulls, pane death). `plan-proof.py` prints
them as the `## Standing Cases` table for the surfaces under `### Views`; each row says what
happens and names its criterion, or `n/a — <why>`. Each `REQ-n` ends `→ <criterion ids>`. plan-lint
fails a gap in a `**Format**: 2` plan. The plan keeps the decision; how to build and how to prove
it stay the agents'; what cannot be decided unseen is `/proto`'s. A small-track plan is held to
the requirement arrows only.

**Consequences.** A planner lesson about a case plans keep missing lands as a row of the file, not
a sentence. The table only helps if it is filled truthfully, and the evidence is six items in
three runs: after two UI plans have run with it, keep it if it surfaced a decision before the
run, otherwise remove it.
