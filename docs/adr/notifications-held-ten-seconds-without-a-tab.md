---
id: notifications-held-ten-seconds-without-a-tab
type: decision
status: accepted
date: 2026-12-01
summary: An event raised while no tab can take it waits up to 10 s for one, then is dropped.
features: [notifications]
tags: []
files: []
tests: []
refs: [plan:notifications]
supersedes: []
---
**Context.** A page reload and the reconnect after a daemon restart leave a few seconds with no socket.

**Options.** (A) Drop at once. (B) Hold briefly. (C) Queue until a tab appears.

**Decision.** B, 10 s. C would replay stale events the rail already shows when the dashboard is next opened.

**Consequences.** The restart scan's Session ended reaches a reconnecting tab; with no tab open the event is lost.
