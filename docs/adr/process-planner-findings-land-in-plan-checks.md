---
id: process-planner-findings-land-in-plan-checks
type: decision
status: accepted
date: 2026-12-07
summary: A retro finding about a plan lands as a standing-case row or a plan-proof, plan-lint or plan-impact rule; never a plan-work sentence or a planner lesson.
features: []
tags: [pipeline, user-decision]
files: [.claude/skills/retro/SKILL.md, .claude/skills/plan-work/SKILL.md, .claude/skills/plan-work/standing-cases.tsv]
tests: []
refs: [kb:adr/process-retro-sink-rule, kb:adr/process-plan-standing-cases-and-requirement-proof, kb:adr/process-plan-impact-report-computed, plan:first-pass]
supersedes: []
---
**Context.** kb:adr/process-retro-sink-rule sends a finding to a check, a fact or an episode, and
lets prose in after a probe. For the planner that last door stayed open: `plan-work` roughly
doubled to 4,473 words across 48 commits, 17 of them retro-driven, with 24 lessons addressed to
the planner, and the defects recurred — a requirement clause with no proof was written up after
sweep-2026-11-03-2 and met again 17 days later. The developer: if it cannot be locked in, there is
no point in changing the prose again.

**Options.** (A) Keep the probe-gated sentence for plan shape. (B) Close it: a plan finding lands
in one of the plan's checks or is kept only as an episode.

**Decision.** B. A finding that a plan was silent on a case becomes a row of
`standing-cases.tsv`; a structural gap becomes a rule of `plan-proof.py` or `plan-lint.sh`; a test
or document the impact report missed becomes a matching rule of `plan-impact.py`; each with a
case in its test. Nothing is added to `plan-work/SKILL.md` and no lesson takes `roles: [planner]`.
The template's sentences that restated §4 and §9 are cut to pointers.

**Consequences.** `plan-work` is 4,628 words after this work: three new enforced rules each kept
the one sentence the planner reads before acting, and the de-duplication took out about ninety.
The planner lessons a check now covers are listed in `plans/_audit/first-pass-improvements.md` as
candidates to move to `roles: [retro]`; moving one is the developer's pick.
