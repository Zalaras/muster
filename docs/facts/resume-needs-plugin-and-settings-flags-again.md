---
id: resume-needs-plugin-and-settings-flags-again
type: fact
status: active
date: 2026-12-07
summary: --resume keeps neither --plugin-dir nor --settings from the original launch; passing both again restores the plugin and the rules.
features: [launch, actions]
tags: [claude-code-format]
files: []
tests: []
refs: [kb:fact/plugin-dir-and-settings-flags-load-per-session, kb:fact/resume-keeps-session-identity, kb:fact/resume-restores-model-and-mode-except-plan]
verified: 2.1.337..2.1.337
guard: TestPluginNeedsItsFlagsAgainOnResume
---
A session launched with `--plugin-dir` and `--settings` (run r1), then resumed headless with
`--resume <id>` (same `session_id` in both `init` events):

- **Without the flags (r6):** no `muster` plugin or skill in `init`; `touch` refused (`needs
  approval`) and `uname -s` ran (`Darwin`), so neither the allow nor the deny carried over.
- **With both flags again (r7):** plugin and `muster:muster-notes` listed; `touch` ran and
  `uname -s` was denied.

So whoever resumes or restarts a session must pass both flags again.
Evidence: 2.1.337 probe 2026-12-07, runs r6 and r7 (1 of 1 session each), a row each in
`plans/muster-plugin/probe-evidence.md`; raw transcripts in the plugin-probe-2026-12-07 captures.
