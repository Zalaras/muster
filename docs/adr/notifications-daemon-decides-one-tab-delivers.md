---
id: notifications-daemon-decides-one-tab-delivers
type: decision
status: accepted
date: 2026-12-01
summary: The daemon decides every notification and sends it to exactly one tab named by /ws?tab=; tabs report visibility, focus and permission over HTTP.
features: [notifications]
tags: [envelope]
files: []
tests: []
refs: [plan:notifications]
supersedes: []
---
**Context.** Only the daemon sees every transition and can keep once-only memory across restarts; only a page can show a browser notification; several tabs may be open.

**Options.** (A) Each tab decides from the broadcast state. (B) The daemon decides and targets one tab.

**Decision.** B. The `/ws` upgrade carries an optional `tab` id; `PUT /api/notify/presence` reports visibility, focus and permission; a `notify` message goes to exactly one socket, chosen as kb:anchor/ws.notify says. The socket stays server→client.

**Consequences.** One notification per event whatever the number of tabs. A tab without a presence is never a target.
