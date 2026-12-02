---
id: notifications-switch-neutral-not-amber
type: decision
status: accepted
date: 2026-12-01
summary: Settings on/off switches are drawn with a --fg-muted track, never --amber.
features: [notifications, settings]
tags: [ux]
files: []
tests: []
refs: [plan:notifications]
supersedes: []
---
**Context.** The prototype's switches were amber. Amber is the Needs-Input state hue and the one filled primary per surface (design-system §3).

**Options.** Amber or neutral.

**Decision.** Neutral `--fg-muted` track.

**Consequences.** A screen of switches never reads as sessions needing input.
