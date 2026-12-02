---
id: notifications-browser-and-in-page-channels
type: decision
status: accepted
date: 2026-12-01
summary: Notifications ship through the browser's own notification and an in-page card, plus Auto; a native Muster app is deferred.
features: [notifications]
tags: [ux, user-decision]
files: []
tests: []
refs: [plan:notifications, kb:adr/nongoal-macos-notifications]
supersedes: []
---
**Context.** Muster is not always open or in front, so the dashboard cannot be the only alert surface; the 2026-08-16 non-goal is reversed (plan `notifications`). The prototype posted macOS notifications through a Swift app bundle beside musterd, because only an app bundle gets its own name, a permission and click handling. Muster ships as one binary built on Linux.

**Options.** (A) Embed a Muster app in the binary, built by a macOS release job. (B) Browser notifications and in-page cards only.

**Decision.** B, the developer's call on 2026-12-01: a browser notification already goes through macOS Notification Center under the browser's name, and its own click switches to its tab in every browser. A is deferred to its own plan.

**Consequences.** Nothing notifies when no dashboard tab is open. The release stays on Linux and the binary stays one file. Delivery choices are Auto, Browser and In page.
