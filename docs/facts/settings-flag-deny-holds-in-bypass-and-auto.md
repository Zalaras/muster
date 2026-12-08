---
id: settings-flag-deny-holds-in-bypass-and-auto
type: fact
status: active
date: 2026-12-07
summary: A permissions.deny rule passed with --settings refuses the command in default, bypassPermissions and auto modes alike.
features: [launch]
tags: [claude-code-format]
files: []
tests: []
refs: [kb:fact/plugin-dir-and-settings-flags-load-per-session, kb:fact/permission-mode-auto-model-gated]
verified: 2.1.337..2.1.337
guard: TestPluginDenyHoldsUnderBypass
---
With `--settings` carrying `"deny":["Bash(uname:*)"]`, the prompt "run exactly `uname -s`" got
`Permission to use Bash with command uname -s has been denied.` in every mode measured:

| Mode | Model | `init.permissionMode` | `uname -s` |
| --- | --- | --- | --- |
| `default` | Haiku | `default` | denied |
| `bypassPermissions` | Haiku | `bypassPermissions` | denied |
| `auto` | Sonnet (auto is unavailable on Haiku, kb:fact/permission-mode-auto-model-gated) | `auto` | denied |
| `bypassPermissions`, no `--settings` (control) | Haiku | `bypassPermissions` | ran, `Darwin` |

The `allow` entry in the same file (`touch`) ran in all three modes. A deny matches the command
prefix only; it is a guardrail, not a security boundary.
Evidence: 2.1.337 probe 2026-12-07, runs r1, r3, r4 and r5 (1 of 1 session each), a row each in
`plans/muster-plugin/probe-evidence.md`; raw transcripts in the plugin-probe-2026-12-07 captures.
