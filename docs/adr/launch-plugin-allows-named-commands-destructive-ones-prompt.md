---
id: launch-plugin-allows-named-commands-destructive-ones-prompt
type: decision
status: accepted
date: 2026-12-07
summary: The plugin's --settings file allows non-destructive musterd commands by name and denies prefs; destructive ones are left off, so Claude Code asks for them.
features: [launch, cli]
tags: [claude-code-format, user-decision]
files: [internal/claudecode/plugin/settings.json, internal/claudecode/plugin/skills/cli/SKILL.md]
tests: [TestEveryCommandHasOnePermissionDecision, TestPluginAllowsNamedCommandsAndAsksForTheRest]
refs: [kb:fact/settings-flag-ask-holds-in-bypass-and-auto, kb:fact/allow-rule-does-not-cover-a-command-with-a-variable, kb:fact/skill-shell-injection-runs-through-permission-check, kb:fact/settings-flag-deny-holds-in-bypass-and-auto, kb:adr/launch-claude-uses-muster-through-per-launch-plugin]
supersedes: [launch-plugin-permissions-allow-musterd-deny-prefs]
---
**Context.** The superseded decision allowed `Bash(musterd:*)`. The developer then asked that
Claude ask before a destructive or outward-facing command (`session end`, `session remove`,
`session restart`, `group delete`, `terminal end`, `update apply`, `issue file`) unless the
session runs with permissions bypassed or the user has granted the command some other way.
Claude cannot see its own permission mode, so skill text cannot carry that condition. One
allow prefix also covered a bare `musterd`, which starts a daemon.

**Options.** (A) Keep `Bash(musterd:*)` and have the skill tell Claude to ask. (B) Add
`permissions.ask` rules for the destructive commands. (C) Allow each non-destructive command by
its own prefix and leave the destructive ones off the list.

**Decision.** C. An `ask` rule prompts in default, auto and bypassPermissions alike (measured on
2.1.337), so B would stop a user who chose to bypass. With C the destructive commands meet
Claude Code's ordinary rule for a command nobody allowed: a prompt in default mode, none under
bypassPermissions, none once the user allows it. The skill lists them under "Needs approval"
and tells Claude not to reach the same result another way after a refusal. `deny:
Bash(musterd prefs:*)` stays.

The file also allows `printenv MUSTER_SESSION`, which the skill runs when it loads to put the
session's id into its own text: an allow rule does not cover a command with a variable in it,
so `musterd session note $MUSTER_SESSION` would prompt every time.

**Consequences.** A new CLI command prompts until it is added to the allow list, the reverse of
the superseded default; `TestEveryCommandHasOnePermissionDecision` fails until each command is
allowed, denied or listed under "Needs approval". The rules match command prefixes, so they remain a
guardrail, not a security boundary.
