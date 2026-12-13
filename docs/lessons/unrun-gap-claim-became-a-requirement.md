---
id: unrun-gap-claim-became-a-requirement
type: lesson
status: active
date: 2026-12-13
summary: A research gap marked expected-to-pass but never run was copied into a requirement; it was false and cost a plan amendment and a review Minor.
features: []
tags: [pipeline, testing]
roles: [planner, orchestrator]
files: []
tests: []
refs: [plan:sweep-2026-12-13-1, plans/sweep-2026-12-13-1/proposed-backlog.md]
---
**What happened.** The research for the rail part of the fake-DOM sweep listed a gap, "the rail-sort select stays focused after a card drag", as expected to pass, worked out from the code and not run. The plan copied it into a requirement. render-tests measured it false (`Received: inactive`), the plan was amended mid-run, and its stale step title came back as a review Minor.

**Cost.** A mid-run plan amendment and a review finding, and a product gap that surfaced as a test failure instead of a backlog entry.

**What changed.** A claim the research marks "not run" enters a plan as a requirement only after it is run; otherwise it stays out of the requirements, or goes to the developer as a question.
