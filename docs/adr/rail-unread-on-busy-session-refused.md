---
id: rail-unread-on-busy-session-refused
type: decision
status: accepted
date: 2026-12-08
summary: PUT unread true on a session that is not idle answers 409 not_idle instead of a silent 204; the dashboard treats it as no change.
features: [rail, cli]
tags: [user-decision]
files: []
tests: []
refs: [plan:muster-plugin-harness, kb:adr/launch-claude-uses-muster-through-per-launch-plugin]
supersedes: []
---
**Context.** `musterd session unread <id> on` on a busy session exited 0 and marked nothing, so a caller could not tell it failed.

**Options.** (A) Keep `204` and have the client check the state first. (B) The daemon refuses with `409 not_idle`.

**Decision.** B. The client validates nothing (kb:spec/cli); the daemon owns the rule `unread ⇒ idle`, so it says when a request breaks it. A request that already holds is still `204`. The card menu only offers Mark as unread on idle cards, so the dashboard meets `409` only in a race and shows nothing for it.

**Consequences.** The client exits 1 with the daemon's message.
