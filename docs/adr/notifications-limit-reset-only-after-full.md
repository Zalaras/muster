---
id: notifications-limit-reset-only-after-full
type: decision
status: accepted
date: 2026-12-01
summary: Usage limit resets notifies only for a 5-hour or weekly window that reached 100 %; weekly means the all-models seven-day window.
features: [notifications]
tags: [ux, user-decision]
files: []
tests: []
refs: [plan:notifications]
supersedes: []
---
**Context.** Both windows reset on a schedule; a reset at low usage tells the developer nothing.

**Options.** (A) Every reset. (B) Only a reset of a window that reached its limit.

**Decision.** B. Reaching 100 % is remembered even while the event is off.

**Consequences.** The notification means sessions blocked by the limit can run again.
