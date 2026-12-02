---
id: settings-dialog-general-and-notifications-tabs
type: decision
status: accepted
date: 2026-12-01
summary: The Settings dialog has General and Notifications tabs at one fixed 920px width and reopens on the tab last used in that browser.
features: [settings]
tags: [ux, user-decision]
files: []
tests: []
refs: [plan:notifications]
supersedes: []
---
**Context.** The notification controls do not fit the 440px three-section dialog.

**Options.** A width per tab, or one width.

**Decision.** One width, 920px capped at the viewport less 32px, the developer's call: the dialog never resizes on a tab switch. The last tab is a per-browser convenience in localStorage.

**Consequences.** General keeps its sections inside the wider dialog.
