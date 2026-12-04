---
id: decision-outcome-has-more-paths-than-its-brief
type: lesson
status: active
date: 2026-12-04
summary: A debated "X never happens" outcome was fixed one entry path per cycle; listing every path into X in the fix prompt would have saved two review cycles.
features: [tiles]
tags: [pipeline, testing]
roles: [retro]
files: [web/src/sessions/liveview.ts]
tests: []
refs: [plan:grouped-tile-view, plans/grouped-tile-view/review.cycle2.md, plans/grouped-tile-view/review.cycle3.md, plans/grouped-tile-view/decisions/tiles-emptied-grid-refill/decision.md]
---
**What happened.** Decision `tiles-emptied-grid-refill` ruled that a tab's grid never fills by itself after its first visit, because a refill opens a terminal socket that takes another window's terminal. Cycle 1's fix stopped the refill for a grid emptied with chips left. Cycle 2 found the no-chip path (the controller dropped the grid, so the next render counted as a first visit). Cycle 3 found the never-populated path (a tab visited with no members recorded nothing). Each fix and its test covered only the path in front of it.

**Cost.** Two review cycles, their fix waves and gates (about 2 h of a 9.5 h run), plus a third decision item past the two-debate budget, which stopped the run for the developer.

**Lesson.** When a decision outcome says "X never happens", the fix prompt and the test task list every way into X before the wave runs (here: emptied with chips, emptied without chips, visited while empty, a launch), and each gets an assertion.
