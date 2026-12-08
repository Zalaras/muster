---
id: canary-plugin-runs-pass-the-flags-before-production-does
type: decision
status: superseded
date: 2026-12-08
summary: Canary runs Q to S append --plugin-dir and --settings themselves, with a stub musterd on PATH, guarding the plugin's facts before Muster passes the flags.
features: [canary, launch, cli]
tags: [claude-code-format, testing, user-decision]
files: [test/canary/harness_plugin_test.go, test/canary/plugin_test.go, test/canary/static_test.go]
tests: [TestPluginLoadsPerLaunch, TestPluginSkillLoadsWithSessionID, TestPluginAllowsNamedCommandsAndAsksForTheRest, TestPluginDenyHoldsUnderBypass, TestPluginNeedsItsFlagsAgainOnResume]
refs: [kb:adr/canary-drives-installed-claude-through-production-chain, kb:adr/launch-claude-uses-muster-through-per-launch-plugin, kb:adr/launch-plugin-allows-named-commands-destructive-ones-prompt, kb:adr/canary-api-failures-induced-in-process, kb:fact/plugin-dir-and-settings-flags-load-per-session, kb:fact/skill-shell-injection-runs-through-permission-check, kb:fact/settings-flag-deny-holds-in-bypass-and-auto, kb:fact/resume-needs-plugin-and-settings-flags-again]
supersedes: []
---
**Context.** The plugin in `internal/claudecode/plugin` rests on four measured Claude Code
behaviours: `--plugin-dir` and `--settings` load per session, the skill's injected command
passes the permission check under the plugin's own rules, the `prefs` deny holds under
bypassPermissions, and a resume needs both flags again. If the second one changes, the skill
does not load at all. The canary drives the production argv, and production does not pass
either flag yet: the launch opt-in and the embedding are a later plan.

**Options.** (A) Add the guards with that plan, once `BuildArgv` carries the flags. (B) Add
them now, in runs that append the flags themselves.

**Decision.** B, at the developer's request. Three runs in `harness_plugin_test.go`:

- **Q**, headless in default mode: Claude loads `muster:cli` and runs one allowed `musterd`
  command and one the plugin leaves off its allow list.
- **R**, headless under bypassPermissions: `musterd prefs`.
- **S**, two resumes of Q's session against the in-test fail server, with the flags and
  without. The `init` event is printed before the first API call, so they cost no tokens.

A stub `musterd` is first on these runs' `PATH`; it logs its arguments and reaches no daemon.
The plugin is copied under the canary's space-bearing data dir, where production will keep it.
Each run records its own error instead of failing the harness build, so a broken plugin fails
the plugin tests only. The static tier also looks for the two flag names in the binary.

**Consequences.** Two more Haiku turns per canary run. Run Q's assertions depend on Haiku
following an exact prompt, as run A's do. When `BuildArgv` gains the flags, runs Q to S take
their argv from it and this departure ends.
