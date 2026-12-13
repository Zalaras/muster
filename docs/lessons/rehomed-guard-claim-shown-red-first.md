---
id: rehomed-guard-claim-shown-red-first
type: lesson
status: active
date: 2026-12-13
summary: A moved 'X is removed' or guard check landed where it could not fail, twice in one sweep; a re-homed claim counts only once shown red with its guard removed.
features: []
tags: [pipeline, testing]
roles: [render-tests, e2e-specs, web-tests, review]
files: []
tests: []
refs: [plan:sweep-2026-12-13-2, plan:sweep-2026-12-13-3, plans/sweep-2026-12-13-2/review.cycle1.md]
---
**What happened.** Moving fake-DOM unit tests to the browser, a "removes the badge attributes" claim became a `not.toHaveAttribute` render test on a fixture where the attributes never appeared, so it passed with the removal code deleted (review Major, a whole second cycle). In the next part, a rename mid-edit step asserted only what a throw leaves untouched, so it could not fail either; e2e-specs proved it red only after review found it.

**Cost.** One full review cycle and fix wave, plus a second finding of the same kind.

**What changed.** A re-homed absence or guard claim is asserted on the step where the thing was just shown present, and counts only once the test has been shown red with the guard or removal code taken out.
