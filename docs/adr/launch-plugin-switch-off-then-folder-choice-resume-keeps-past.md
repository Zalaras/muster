---
id: launch-plugin-switch-off-then-folder-choice-resume-keeps-past
type: decision
status: accepted
date: 2026-12-08
summary: The plugin switch starts off, then shows the folder's last choice; on Resume a past session that ran in Muster keeps the setting it had.
features: [launch, past-sessions]
tags: [user-decision]
files: []
tests: []
refs: [plan:muster-plugin-harness, kb:adr/launch-claude-uses-muster-through-per-launch-plugin]
supersedes: []
---
**Context.** The plugin is opt-in per launch. A user who turned it on for a folder will want it again there; a past session already ran with a known setting.

**Options.** (A) Always off. (B) Off, then the folder's last choice, like Model and Start in. (C) B, and on Resume the picked past session's own earlier setting when Muster knows it.

**Decision.** C, the developer's choice. The repo row keeps `lastPlugin`; each past-sessions entry carries the `plugin` of the most recently created Muster row bound to it, or null. A known value wins on Resume and the hint says it was kept; otherwise the folder's choice applies. The user can change the switch either way.

**Consequences.** A past session resumed more than once takes its latest row's value. Rows from before this change count as off.
