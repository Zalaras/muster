# Hand-back blocks that never reached the agent

Run muster-plugin-harness, 2026-12-08, Claude Code 2.1.337, read at about 09:40 UTC. The
SubagentStop hook had exited 2 on 22 finishes (`hook_blocks` in the run's state file). Each
row is one agent's transcript: when it called `SubagentHandback`, when a coordinator message
resumed it, and when `Stop hook feedback` appears. Times are UTC.

| agent | transcript events | blocks recorded for it | delivered |
|---|---|---|---|
| e2e-specs | 07:04:19 hand-back, end | 07:04:31 comments | no |
| web-impl 1 | 07:15:08 hand-back, end | 07:15:24 handback | no |
| web-tests | 07:18:57 hand-back · 07:41:01 coordinator · 07:41:51 feedback · 07:42:11 hand-back | 07:19:07 comments+handback · 07:41:51 comments+log | second only |
| daemon-impl 1 | 07:20:17 hand-back · 07:21:05 coordinator · 07:22:10 feedback · 07:22:35 hand-back | 07:21:05 handback · 07:22:10 log+handback | second only |
| render-tests 1 | 07:29:20 hand-back, end | 07:29:31 comments | no |
| web-impl 2 | 07:40:45 hand-back, end | 07:41:16 handback | no |
| daemon-tests 1 | 07:46:21 hand-back, end | 07:47:05 comments | no |
| render-tests 2 | 07:49:21 hand-back, end | 07:49:36 comments | no |
| e2e-specs 2 | 07:58:12 hand-back, end | 07:58:24 comments | no |
| web-impl 3 | 08:05:45 hand-back · 08:06:27 coordinator · 08:06:40 hand-back | 08:05:58 log+handback · 08:06:52 handback | no (the coordinator relayed the log line by hand) |
| render-tests 3 | 08:20:05 hand-back, end | 08:20:19 comments | no |
| e2e-specs 3 | 08:34:56 hand-back, end | 08:35:10 comments | no |
| web-impl 4 | 09:10:24 hand-back, end | 09:10:36 decisions | no |
| daemon-impl 2 | 09:16:16 hand-back · 09:17:01 coordinator · 09:17:20 hand-back | 09:17:01 log+decisions · 09:17:41 log+decisions | no |
| daemon-tests 2 | 09:26:02 hand-back, end | 09:26:11 comments | no |
| render-tests 4 | 09:27:57 hand-back, end | 09:28:06 comments+decisions | no |
| web-impl 5 | 09:33:01 hand-back · 09:35:02 coordinator · 09:35:29 feedback · 09:35:44 hand-back | 09:33:11 log+decisions · 09:35:29 decisions | second only |

Every block that follows a `SubagentHandback` call by 10 to 50 seconds is lost: the call
delivers the report at once and the transcript ends at its result. The three that arrived each
followed a turn the agent ended in plain text after a coordinator message. The wave-1 gate then
failed `features-inventory` twice (08:05:51, 08:06:45), the line web-impl's lost blocks carried,
and the orchestrator fixed it itself.

Across every surviving transcript since 2026-11-05 (about 450 pipeline subagents), `Stop hook
feedback` appears in 10.

## Probe, 2026-12-08, Claude Code 2.1.339

Four sessions in a scratch repository with logging hooks, main session on Haiku 4.5. Captures:
`test/rig/captures/handback-probe-2026-12-08/`.

| session | subagent given `SubagentHandback` | SubagentStop exit 2 |
|---|---|---|
| print mode, foreground subagent | no | delivered; retry carried `stop_hook_active: true` |
| print mode, background subagent | no | delivered |
| interactive, background subagent | no | delivered |
| interactive, background subagent on Haiku 5.5, deny armed on the hand-back call | no | not armed; the call never happened |

So the loss could not be reproduced under a Haiku 4.5 main session, and whether a PreToolUse
deny on `SubagentHandback` keeps the agent running is unmeasured. Muster's own event table
holds 987 `PreToolUse` events for that tool since 2026-10-12, all carrying `agent_type` and
`agent_id`, so the hook does fire on it. The fourth session ran its subagent on Haiku 5.5,
outside the project's Haiku 4.5 rule, and none of the four took the gate lock.
