---
id: tiles-inbox-counts-needs-input-and-failed
type: decision
status: accepted
date: 2026-12-04
summary: The Tiles inbox lists sessions not in the current grid that are in needs input or failed; unread idle stays out.
features: [tiles]
tags: [ux, user-decision]
files: [web/src/features/tiles.ts]
tests: []
refs: [plan:grouped-tile-view, kb:adr/rail-attention-order-your-turn-before-active]
supersedes: []
---
**Context.** Without a rail in Tiles, the developer needs to know when a session off screen is waiting on them. Attention order counts needs input, failed, unread idle and started as waiting.

**Options.** (A) Every attention-first state. (B) Needs input and failed only.

**Decision.** B, decided at spec approval: those block work; a finished-but-unread session does not. It reads `● N need you ▾`, or `nothing waiting elsewhere`; picking one brings it on screen.

**Consequences.** The inbox was not exercised in the prototype; its behaviour is as specified, not as tried.
