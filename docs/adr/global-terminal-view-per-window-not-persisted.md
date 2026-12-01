---
id: global-terminal-view-per-window-not-persisted
type: decision
status: accepted
date: 2026-12-01
summary: Terminal is a client-only third segment beside Focus and Tiles, never a prefs.view value; leaving it sends a prefs change only when the view really changes.
features: [global-terminal, views]
tags: [ux]
files: []
tests: []
refs: [plan:global-terminal, kb:adr/views-focus-and-tiles-peers]
supersedes: []
---
**Context.** The developer wants a shell that belongs to no session, reached beside Focus and Tiles. The view choice is a daemon-side pref, adopted only from its echo, so every window follows it (kb:adr/views-focus-and-tiles-peers).

**Options.** (A) Add `terminal` to `prefs.view`, so it persists and syncs across windows. (B) Keep Terminal per-window in client memory, with `prefs.view` staying `focus | tiles`.

**Decision.** B. Terminal is a quick-job place, not a layout. A reload landing on a shell, or a second window jumping to one, would be the "dashboard silently changed layout" the views rule forbids. Leaving Terminal sends `PUT /api/prefs` only when the chosen view differs from the persisted one, and the toggle chord from Terminal returns to the persisted view.

**Consequences.** The protocol's prefs shape is unchanged. The views module carries one piece of client-only state beside the adopted view. A later Monitor view becomes a fourth segment and decides its own persistence.
