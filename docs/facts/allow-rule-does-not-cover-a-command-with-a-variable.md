---
id: allow-rule-does-not-cover-a-command-with-a-variable
type: fact
status: active
date: 2026-12-07
summary: In default mode an allow prefix rule does not cover a Bash command containing a shell variable; Claude Code says it cannot check the variable.
features: [launch, cli]
tags: [claude-code-format]
files: [internal/claudecode/plugin/skills/cli/SKILL.md]
tests: []
refs: [kb:fact/plugin-dir-and-settings-flags-load-per-session, kb:fact/skill-shell-injection-runs-through-permission-check]
verified: 2.1.337..2.1.337
guard: none
---
With `--settings` allowing `Bash(musterd session unread:*)` and `--permission-mode default`, a
headless Haiku run got these tool results:

- `musterd session unread $MUSTER_SESSION on` → `A variable in this command can't be checked
  before it runs`. The command did not run.
- `echo $MUSTER_SESSION` → the same message.
- `musterd session unread 1 on` → ran.

A variable in braces (`${MUSTER_SESSION:-unknown}`) gets `A variable in braces in this command
can't be checked before it runs`.

So a skill that tells Claude to write `$MUSTER_SESSION` in a command costs a refused call and a
detour through `musterd session list` on every task: the pin task took 9 turns with the
variable and 4 with the literal id in the skill's text.

Evidence: 2.1.337, `make plugin-eval` smoke runs on Haiku 2026-12-07 (cases `unread` and `pin`,
1 of 1 run each, before and after the skill carried the literal id; transcripts not kept). The
same refusal on Sonnet is in `plans/muster-plugin/results.json`: 13 of the 20 explore rows ran a
command holding the variable and list it under `denied`. The braces message is run s2 in
`plans/muster-plugin/probe-evidence.md`.
