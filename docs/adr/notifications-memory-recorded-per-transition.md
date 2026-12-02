---
id: notifications-memory-recorded-per-transition
type: decision
status: accepted
date: 2026-12-01
summary: The last notifying event per session is recorded on every notifying transition, sent or not, in one row deleted with the session.
features: [notifications]
tags: [store]
files: []
tests: []
refs: [plan:notifications]
supersedes: []
---
**Context.** The spec said memory changes only when a notification goes out, so a restart re-sends nothing already sent. An event suppressed while the developer looked would then be re-sent after a restart. The developer asked that the table never pile up.

**Options.** (A) Record only sent notifications. (B) Record every notifying transition.

**Decision.** B. `notify_session` has `session_id` as primary key with `ON DELETE CASCADE`; kv keys `notify.usage` and `notify.claudeCode` are overwritten. A session with no row at the restart scan is recorded silently, and so is every change that moves a session's current event without notifying (a resume, a death after shutdown has quiesced notifications), so the row always equals the session's current event (review cycle 1, plan `notifications`).

**Consequences.** At most one row per existing session, one write per notifying transition, none per hook. After a restart only what changed while the daemon was down notifies — in practice a pane that died.
