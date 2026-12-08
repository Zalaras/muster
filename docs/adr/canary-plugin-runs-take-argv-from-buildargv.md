---
id: canary-plugin-runs-take-argv-from-buildargv
type: decision
status: accepted
date: 2026-12-08
summary: Canary runs Q to S take --plugin-dir and --settings from BuildArgv with the plugin on and write the plugin with WritePlugin, ending the hand-appended flags.
features: [canary, launch]
tags: [claude-code-format, testing]
files: [test/canary/harness_plugin_test.go]
tests: [TestPluginLoadsPerLaunch, TestPluginSkillLoadsWithSessionID, TestPluginAllowsNamedCommandsAndAsksForTheRest, TestPluginDenyHoldsUnderBypass, TestPluginNeedsItsFlagsAgainOnResume]
refs: [plan:muster-plugin-harness, plans/muster-plugin-harness/daemon-implementation.md, plans/muster-plugin-harness/daemon-tests.md, kb:adr/canary-drives-installed-claude-through-production-chain]
supersedes: [canary-plugin-runs-pass-the-flags-before-production-does]
---
**Context.** kb:adr/canary-plugin-runs-pass-the-flags-before-production-does had runs Q to S
append the plugin flags and copy the plugin themselves, because production passed neither, and
said that departure ends once `BuildArgv` carries the flags. This plan makes it carry them.

**Options.** (A) Keep the hand-appended flags. (B) Take the argv from `BuildArgv` with the plugin
on, and write the plugin with `WritePlugin`, as a launch does.

**Decision.** B. The canary drives the production chain
(kb:adr/canary-drives-installed-claude-through-production-chain); with the flags in production,
the hand-appended copy could only drift from it. The rest of the earlier decision stands: the stub
`musterd` on `PATH`, the per-run error recording and the static tier's flag-name check.

**Consequences.** A change to the flags' names or order in `BuildArgv` is what the canary now
guards. The edit lives in a test file, so the plan's daemon-impl track handed it to daemon-tests.
