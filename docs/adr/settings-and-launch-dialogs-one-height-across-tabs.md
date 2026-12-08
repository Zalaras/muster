---
id: settings-and-launch-dialogs-one-height-across-tabs
type: decision
status: accepted
date: 2026-12-08
summary: The launch dialog keeps the New tab's height on Resume, where the list fills and scrolls, and Settings keeps its taller tab's height on both tabs.
features: [launch, past-sessions, settings]
tags: [user-decision]
files: []
tests: []
refs: [plan:muster-plugin-harness, kb:adr/launch-claude-uses-muster-through-per-launch-plugin]
supersedes: []
---
**Context.** #130: switching the launch dialog between New and Resume, or Settings between General and Notifications, changed the dialog's height and moved everything around it.

**Options.** (A) Animate the change. (B) One height per dialog across its tabs.

**Decision.** B, from the mockups (plans/muster-plugin-harness/mockups/resume-and-size.html). The launch dialog's height is the New tab's; on Resume the past-sessions list takes the spare height and scrolls inside itself, in every list state. Settings takes its taller tab's height; the shorter tab leaves space below.

**Consequences.** Below the dialog's height the body scrolls as today, the same on both tabs.
