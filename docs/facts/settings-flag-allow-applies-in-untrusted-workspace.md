---
id: settings-flag-allow-applies-in-untrusted-workspace
type: fact
status: active
date: 2026-12-07
summary: Allow and deny rules passed with --settings apply in print mode in a directory that was never trusted, unlike a project's own allow list.
features: [launch, cli]
tags: [claude-code-format]
files: [tools/plugin-eval/run.go]
tests: []
refs: [kb:fact/print-mode-untrusted-workspace-loads-skills-but-not-allow-list, kb:fact/plugin-dir-and-settings-flags-load-per-session]
verified: 2.1.337..2.1.337
guard: none
---
kb:fact/plugin-dir-and-settings-flags-load-per-session left open whether a `--settings` allow
list is ignored in an untrusted workspace, as a project's `.claude/settings.json` allow list is.
It is not ignored.

`make plugin-eval` runs every case as `claude -p … --permission-mode default --settings
<plugin>/settings.json` in a folder created seconds earlier under the system temp directory,
which has no trust entry. In those runs the allowed `musterd` commands ran unprompted, a
command off the list was refused (`This command requires approval`), and `musterd prefs` was
denied by the deny rule. Nothing on stderr mentioned ignored entries.

Evidence: 2.1.337, `make plugin-eval` on Sonnet 2026-12-07: every row of
`plans/muster-plugin/results.json` (71 runs, a fresh folder per eval run), with the commands
each ran and the ones denied.
