---
id: views-tile-limit-set-in-settings
type: decision
status: accepted
date: 2026-12-04
summary: The density pref keeps 2x2 or 3x2 as the per-tab tile limit, chosen in Settings; the Tiles toolbar goes and 3x3 was rejected as too dense.
features: [views, settings, tiles]
tags: [ux, user-decision]
files: [web/src/features/settings.ts, web/src/features/views.ts, web/index.html, internal/server/prefs.go]
tests: []
refs: [plan:grouped-tile-view, kb:adr/views-focus-and-tiles-peers]
supersedes: []
---
**Context.** With a tab bar under the masthead, the Tiles toolbar that held density had no place. The approved spec first changed the values to 2×2 or 3×3.

**Options.** (A) Keep a toolbar. (B) Move the choice to Settings › General; values 2×2/3×2. (C) Values 2×2/3×3.

**Decision.** B. On 2026-12-03 the developer judged 3×3 too dense (about six tiles was already a lot in the prototype), so the wire enum is unchanged and no migration is needed. Default 2×2.

**Consequences.** No protocol change for the limit; the `density` field's meaning becomes "tile limit per tab".
