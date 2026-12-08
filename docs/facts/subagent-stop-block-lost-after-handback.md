---
id: subagent-stop-block-lost-after-handback
type: fact
status: active
date: 2026-12-08
summary: A SubagentStop exit 2 never reaches a subagent that finished by calling SubagentHandback; PreToolUse fires for that call with agent_type and agent_id.
features: []
tags: [claude-code-format, pipeline]
files: [.claude/skills/orchestrate/scripts/subagent-stop-hook.sh, .claude/settings.json]
tests: []
refs: [kb:fact/print-mode-spawns-subagents-and-fires-subagent-stop, kb:fact/subagent-hooks-carry-agent-id, kb:adr/process-handback-blocks-at-the-tool-call]
verified: 2.1.337..2.1.337
guard: none
---
A background subagent in the developer's interactive sessions holds a `SubagentHandback` tool and
ends by calling it. The call delivers its report to the caller at once, and the agent's transcript
ends at the tool result (`Report delivered to your caller.`).

**The stop block is lost.** Run `muster-plugin-harness`, 2026-12-08, 2.1.337: the `SubagentStop`
hook exited 2 for 22 finishes (`hook_blocks` in its state file). In 19 the agent had just called
`SubagentHandback` and no `Stop hook feedback` follows in its transcript. The 3 that arrived each
followed a turn that ended in plain text, after a coordinator message had resumed the agent.

**PreToolUse fires for the call.** Muster's own event table, 2026-10-12 to 2026-12-08, read for
event types, tool names and key names only: 987 `PreToolUse` and 987 `PostToolUse` with
`tool_name: SubagentHandback`, every one carrying `agent_type` and `agent_id`, beside `cwd`,
`tool_input` and `tool_use_id`.

**Without the tool the stop block works.** Probe, 2026-12-08, 2.1.339, a Haiku 4.5 main session,
3 of 3 sessions (print foreground, print background, interactive background): the subagent's tool
list has no `SubagentHandback`, it ends in plain text, the exit 2 keeps it running on stderr and
the retry carries `stop_hook_active: true`. A fourth session with the subagent on Haiku 5.5 had no
such tool either. Captures: `test/rig/captures/handback-probe-2026-12-08/`.

**A `PreToolUse` deny on the call keeps the agent running.** Probe, 2026-12-08, 2.1.339, one
interactive Haiku 5.5 main session, one background subagent, which held the tool (it had not
under Haiku 4.5). The deny (exit 2) reached its transcript as an errored tool result with the
hook's stderr. The agent called `SubagentHandback` again, and its delivered report quotes the
reason, but it skipped the command the reason asked for. Captures: `test/rig/captures/handback-probe-2026-12-08b/`.

Not measured: what besides the main session's model gives a subagent the tool, and the
`claude -p` sweep batches.
