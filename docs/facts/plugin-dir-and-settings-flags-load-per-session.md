---
id: plugin-dir-and-settings-flags-load-per-session
type: fact
status: active
date: 2026-12-07
summary: --plugin-dir loads a plugin's skills as plugin:skill for that session only; --settings permission allow and deny rules apply without touching any settings file.
features: [launch]
tags: [claude-code-format]
files: []
tests: []
refs: [kb:fact/settings-flag-deny-holds-in-bypass-and-auto, kb:fact/resume-needs-plugin-and-settings-flags-again, kb:fact/print-mode-untrusted-workspace-loads-skills-but-not-allow-list]
verified: 2.1.337..2.1.337
guard: TestPluginLoadsPerLaunch
---
Measured headless (`claude -p … --output-format stream-json --verbose`, Haiku, `--permission-mode
default`) in a trusted rig repo, with a plugin folder holding `.claude-plugin/plugin.json` (`name:
"muster"`) and `skills/muster-notes/SKILL.md`, and a flag file
`{"permissions":{"allow":["Bash(touch:*)"],"deny":["Bash(uname:*)"]}}`:

- **`--plugin-dir <path>` loads the plugin.** The `init` event lists plugin `muster` and skill
  `muster:muster-notes`; a run without the flag lists neither. Nothing is written to the repo or
  `~/.claude`.
- **`--settings <file>` allow applies.** `touch allowed-r1.txt` ran unprompted with the flag; without
  it the same command was refused (`touch … needs approval`).
- **`--settings <file>` deny applies.** `uname -s` was refused (`Permission to use Bash with command
  uname -s has been denied.`) with the flag, and ran (`Darwin`) without it, so the read-only
  auto-allow does not override a deny.

Whether the `--settings` allow list is ignored in an untrusted workspace, as the project allow list
is (kb:fact/print-mode-untrusted-workspace-loads-skills-but-not-allow-list), was not measured.
Evidence: 2.1.337 probe 2026-12-07, runs r1 and r2 (1 of 1 session each), a row each in
`plans/muster-plugin/probe-evidence.md`; raw transcripts in the plugin-probe-2026-12-07 captures.
