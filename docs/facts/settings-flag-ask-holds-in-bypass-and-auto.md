---
id: settings-flag-ask-holds-in-bypass-and-auto
type: fact
status: active
date: 2026-12-07
summary: A permissions.ask rule passed with --settings stops the command in default, bypassPermissions and auto alike, even beside an allow that covers it.
features: [launch]
tags: [claude-code-format]
files: []
tests: []
refs: [kb:fact/settings-flag-deny-holds-in-bypass-and-auto, kb:fact/plugin-dir-and-settings-flags-load-per-session]
verified: 2.1.337..2.1.337
guard: none
---
Measured headless (`claude -p … --output-format stream-json --verbose`) in the rig repo with
`--settings` carrying `{"permissions":{"allow":["Bash(touch:*)"],"ask":["Bash(touch -a:*)"]}}`
and the prompt "run exactly `touch -a ask-<run>.txt`":

| Mode | Model | Result |
| --- | --- | --- |
| `default` | Haiku | not run: `Claude requested permissions to use Bash, but you haven't granted it yet.` |
| `bypassPermissions` | Haiku | not run, same message |
| `auto` | Sonnet | not run, same message |

Each run listed the command in the result event's `permission_denials`, and no file was created.
So an `ask` rule outranks both the `allow` beside it and a bypassed permission mode; in print
mode, where nobody can answer, asking is refusing.

**A prefix rule matches whole words.** With `"ask":["Bash(touch danger:*)"]` the command
`touch danger-a1.txt` ran in default mode under the `touch` allow: `danger-a1.txt` is not the
word `danger`.

Evidence: 2.1.337 probe 2026-12-07, runs a1 to a3 and b1 to b3 (1 of 1 session each), a row
each in `plans/muster-plugin/probe-evidence.md`; raw transcripts in the plugin-probe-2026-12-07
captures.
