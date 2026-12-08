---
id: skill-shell-injection-runs-through-permission-check
type: fact
status: active
date: 2026-12-07
summary: A command a plugin skill injects when it loads is permission-checked; unallowed, the skill fails to load, and an exact --settings allow lets it run.
features: [launch, cli]
tags: [claude-code-format]
files: [internal/claudecode/plugin/skills/cli/SKILL.md, internal/claudecode/plugin/settings.json]
tests: [TestSkillStaysAShortIndex]
refs: [kb:fact/allow-rule-does-not-cover-a-command-with-a-variable, kb:fact/plugin-dir-and-settings-flags-load-per-session]
verified: 2.1.337..2.1.337
guard: TestPluginSkillLoadsWithSessionID
---
A skill body may hold a command between a `!` and backticks; Claude Code runs it when the skill
loads and puts its output in the text Claude reads. Measured headless, `--permission-mode
default`, Haiku, with the Muster plugin loaded by `--plugin-dir`:

| Injected command | `--settings` allow | The `Skill` tool's result |
| --- | --- | --- |
| `echo "${MUSTER_SESSION:-unknown}"` | none for it | `Shell command permission check failed for pattern …: A variable in braces in this command can't be checked before it runs` |
| `printenv MUSTER_SESSION` | none for it | `Shell command permission check failed for pattern …: This command requires approval` |
| `printenv MUSTER_SESSION` | `Bash(printenv MUSTER_SESSION)` | the skill loaded, with the session id in its text |

A failed check fails the whole skill load: Claude got none of the skill's text and the task
failed. `printenv` is therefore not on the read-only auto-allow list for this purpose.

Evidence: 2.1.337, `make plugin-eval` smoke runs on Haiku 2026-12-07 (case `pin`, 1 of 1 run
per row; transcripts not kept). The two failing rows were run again on 2026-12-08, on the
2.1.339 then installed, with the same results: runs s1 and s2 in
`plans/muster-plugin/probe-evidence.md`, raw transcripts in the plugin-probe-2026-12-07
captures. The third row is every plugin-arm task row of `plans/muster-plugin/results.json`.
