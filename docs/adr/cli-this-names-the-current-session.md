---
id: cli-this-names-the-current-session
type: decision
status: accepted
date: 2026-12-08
summary: Any session-id argument of a client command accepts this, which the client resolves from MUSTER_SESSION; outside a Muster session it is a usage error.
features: [cli]
tags: [user-decision]
files: []
tests: []
refs: [plan:muster-plugin-harness, kb:adr/launch-claude-uses-muster-through-per-launch-plugin]
supersedes: []
---
**Context.** Claude inside a session had to find its own id before naming it in a command; an allow rule cannot cover a command with a variable in it.

**Options.** (A) Make the id optional. (B) A keyword, `this`.

**Decision.** B. An optional id is ambiguous beside commands whose next positional is text (`session note <id> [<text>]`). The client resolves `this` from `MUSTER_SESSION` before sending; unset or empty exits 2 saying the command is not inside a Muster session.

**Consequences.** The skill can say `musterd session note this …`, which a plain prefix allow rule covers.
