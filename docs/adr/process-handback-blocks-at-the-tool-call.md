---
id: process-handback-blocks-at-the-tool-call
type: decision
status: accepted
date: 2026-12-08
summary: The hand-back checks also run as a PreToolUse hook on SubagentHandback and refuse that call once; SubagentStop keeps the plain-text finish.
features: []
tags: [pipeline]
files: [.claude/skills/orchestrate/scripts/subagent-stop-hook.sh, .claude/skills/orchestrate/scripts/subagent_stop_hook_test.py, .claude/settings.json]
tests: []
refs: [kb:adr/process-handback-runs-fast-checks, kb:adr/process-boundaries-enforced-by-hooks, kb:adr/process-criteria-named-in-test-logs, kb:adr/process-decisions-reach-agents-by-file, kb:fact/subagent-stop-block-lost-after-handback]
supersedes: []
---
**Context.** The comment, run-log, hand-back, criterion and decision checks all block through one
`SubagentStop` hook. Pipeline agents now finish by calling `SubagentHandback`, and a stop block
after that call never reaches them: 19 of 22 blocks were lost in one run
(kb:fact/subagent-stop-block-lost-after-handback). The orchestrator read some of the reds and
relayed them by hand; the rest became gate failures and re-spawns, which is the cost these checks
exist to remove.

**Options.** (A) Leave it, and have the orchestrator relay each block. (B) Tell every agent in the
worker rules to run the checks before it hands back. (C) Run the same script as a `PreToolUse` hook
on `SubagentHandback` and refuse the call, keeping `SubagentStop` for an agent that ends in plain
text.

**Decision.** C. The refusal is a `permissionDecision: deny` whose reason is the lines to fix, the
form the write-boundary guard already uses. "Blocks once" is held by a marker file per `agent_id`:
a refused agent's next call passes, and the `SubagentStop` after an allowed call does not run the
checks again. A hand-back carrying no `agent_id` is never refused. A rejected: it spends the
orchestrator's context on a relay. B rejected: a check a hook can hold is not left to prose.

**Consequences.** The report reaches the orchestrator after the checks, not before: seconds, up to
about a minute with Go lint. The new hook entry has no `onFailure: block`, so a crash cannot trap an
agent. A deny on this tool is not yet measured; the first run shows it, and `hook_blocks` stays the
count.
