---
id: process-decisions-reach-agents-by-file
type: decision
status: accepted
date: 2026-12-07
summary: A mid-run decision reaches workers through its decision.md, which they read and name in their log; the hand-back hook refuses a log that leaves one out.
features: []
tags: [pipeline, user-decision]
files: [.claude/skills/orchestrate/scripts/decision-check.py, .claude/skills/orchestrate/scripts/decision_check_test.py, .claude/skills/orchestrate/scripts/subagent-stop-hook.sh, .claude/skills/orchestrate/worker-rules.md, .claude/skills/orchestrate/SKILL.md, .claude/skills/decide/SKILL.md]
tests: []
refs: [kb:lesson/decision-made-inside-a-fix-wave, kb:adr/process-boundaries-enforced-by-hooks, plan:first-pass]
supersedes: []
---
**Context.** A decision settled mid-run is recorded in
`plans/<plan>/decisions/<slug>/decision.md`, and the orchestrator was told to quote its outcome
verbatim in each fix-wave prompt. In notifications it paraphrased one to the testers; the tests
were written to the paraphrase and review cycles 2 and 3 went on finding and undoing it. The
developer wants the orchestrator's judgement kept, so the fix cannot be a script that writes its
prompts.

**Options.** (A) Reword "verbatim". (B) A script composes every spawn prompt. (C) The agents read
the file themselves and a hook checks that they did.

**Decision.** C. Each worker reads every `decision.md` of its plan before it starts and names each
slug in its log as `**Decisions read**:`; the Outcome and the Dissent to honour bind it over the
plan text they amend. `decision-check.py`, run by the SubagentStop hook for the six worker roles,
blocks once on a decision in force that the role's log does not name. The orchestrator's prompt
names the file and says nothing of what it decided.

**Consequences.** What the orchestrator writes can no longer be the only carrier of a decision.
The check proves the slug is in the log, not that the work honours it; the reviewer still judges
that. A decision with no `**Outcome**:` line, an aborted debate, is not in force.
