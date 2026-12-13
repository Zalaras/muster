---
id: extracted-reducer-must-own-every-write
type: lesson
status: active
date: 2026-12-13
summary: An extracted pure state step left the caller's old state writes beside it, so its table tested a path production never took; it cost a review cycle.
features: []
tags: [pipeline, testing]
roles: [web-impl, daemon-impl, review-maintainability]
files: []
tests: []
refs: [plan:sweep-2026-12-13-3, plans/sweep-2026-12-13-3/review.maintainability.cycle1.md]
---
**What happened.** web-impl extracted `dragStep` as the owner of the drag state, but left `clearDragState()` writing the idle state directly on drop and dragend, and gave the step an input the listener never sends. The table test for an aborted drag then covered a transition production never took.

**Cost.** The whole second review cycle: a fix wave, the dependent web-tests wave, a gate run and a delta re-review.

**What changed.** An extraction that introduces a pure state step leaves no direct assignment to that state in its caller and no input variant the caller never sends; the caller only feeds events to the step.
