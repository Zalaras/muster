---
id: notifications-permission-is-needs-input
type: decision
status: accepted
date: 2026-12-01
summary: Waiting for permission is the one needs-input event; Turn failed is its own event beside Turn finished.
features: [notifications]
tags: [ux, user-decision]
files: []
tests: []
refs: [plan:notifications, kb:adr/lifecycle-idle-prompt-ends-turn-never-attention]
supersedes: []
---
**Context.** The spec listed Session needs input and Permission prompt separately, but `needs_input` is entered only by a permission prompt since the idle prompt stopped raising attention.

**Options.** Two events that always fire together, or one; failures folded into Turn finished or separate.

**Decision.** One event, Waiting for permission. Turn failed (a turn closing into `failed`) is separate, on by default.

**Consequences.** Session events are Waiting for permission, Turn finished, Turn failed and Session ended.
