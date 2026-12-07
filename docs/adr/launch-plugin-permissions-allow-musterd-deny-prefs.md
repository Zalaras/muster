---
id: launch-plugin-permissions-allow-musterd-deny-prefs
type: decision
status: superseded
date: 2026-12-07
summary: A session with the Muster plugin gets a --settings file allowing Bash(musterd:*) and denying the prefs commands; musterd itself refuses nothing a session asks.
features: [launch, cli]
tags: [claude-code-format]
files: []
tests: []
refs: [kb:fact/settings-flag-deny-holds-in-bypass-and-auto, kb:fact/plugin-dir-and-settings-flags-load-per-session, kb:adr/launch-claude-uses-muster-through-per-launch-plugin]
supersedes: []
---
**Context.** A skill only tells Claude what to use; Claude can run any `musterd` command through
Bash. Some commands end or remove sessions, file GitHub issues, install updates or change the
dashboard's preferences.

**Options.** (A) An allow list in the skill text only. (B) Permission rules passed with
`--settings` at launch. (C) `musterd` refusing commands when called from inside a session
(`MUSTER_SESSION` set), or limiting it to its own session.

**Decision.** B, allowing everything except the preferences: `allow: Bash(musterd:*)`, `deny:
Bash(musterd prefs:*)`, which covers `prefs` and `prefs set`. C was rejected because a lock inside
`musterd` acts the same in every permission mode, so a user who runs in auto or
bypassPermissions to let Claude drive Muster would meet refusals they did not choose. A deny
passed with `--settings` holds in default, auto and bypassPermissions alike (measured on 2.1.337).

**Consequences.** The allow saves prompts in default mode; the deny is the one line that holds in
every mode. Both match command prefixes, so they are a guardrail, not a security boundary:
Claude could still reach the preferences through the daemon's HTTP API. A new CLI command is
allowed by default; one that should not be gets its own deny entry.
