---
id: notifications-session-events-quiet-while-looking
type: decision
status: accepted
date: 2026-12-01
summary: Session events never notify while any dashboard tab is visible and focused; usage and Claude Code events always do; there is no stay-quiet switch.
features: [notifications]
tags: [ux, user-decision]
files: []
tests: []
refs: [plan:notifications]
supersedes: []
---
**Context.** The prototype had a 'stay quiet while looking' switch; the spec made quiet-while-looking unconditional for session events, because the rail already shows them.

**Options.** (A) A switch. (B) Always quiet for session events.

**Decision.** B.

**Consequences.** One fewer setting. Usage and Claude Code events, which the rail does not announce, notify either way.
