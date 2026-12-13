# E2E Test Specs: sweep-2026-12-13-1

**Plan**: sweep-2026-12-13-1
**Mode**: validate (attempt 1), lines added to existing steps only
**Pack**: not run (the task scoped this to named triage rows; the plan, impact.md and fakedom-a.md were read directly)
**Decisions read**: none (no `decisions/` folder)
**Verdict**: pass
**Tests created**: 0 (no new journeys; assertions/tags and two new `test.step`s added to existing tests)
**Live run**: 53/53 passing (`make e2e SPECS=…`, 4 files); soaks green

## Tests

| File | Test Name | Criterion, Requirement | What It Verifies | Live run |
|------|-----------|------------------------|------------------|----------|
| web/e2e/focus-marker.spec.ts | the current-card marker holds across a view switch, a Remove and a manual drag reorder (E3, REQ-3, INV-3) | REQ-3 sessions #4, #5; REQ-5 | The rail's "No sessions yet" line is present on the empty daemon and gone after the first launch; a surviving card is the same element after the other is Removed | ran-green, soak 10/10 |
| web/e2e/added-dirs.spec.ts | a status post whose list is only the launch directory, … a later shorter list lowers it (D2 step) | REQ-3 mainhead #14; REQ-5 | `.rf-name` and `.plus` spans tagged at +2 are the same nodes at +1 | ran-green, soak 120/120 (file) |
| web/e2e/effort-header.spec.ts | a later post with another level changes the header to it with no strip, … (REQ-5, REQ-6, E7, INV-E4) | REQ-3 mainhead #21; REQ-5 | The `.eff` span and the model name's text node tagged at "high" are the same nodes at "low"; the name text node is also the same after the model name changes with the effort key gone | ran-green, soak 310/310 (file) |
| web/e2e/effort-header.spec.ts | Dismiss removes the strip and the tint, … (REQ-9, E8) | REQ-3 mainhead #22; REQ-5 | After Dismiss the tagged `.eff` is the one element, still " (high)", only its `warn` class gone; the model text node is reused | ran-green, soak (file) |
| web/e2e/card-location.spec.ts | a SessionStart naming a different model id shows the id, … (E8, REQ-9) | REQ-3 mainhead #23; REQ-5 | The Focus header model name's text node tagged before the SessionStart is the same node after it | ran-green, soak 90/90 (file) |
| web/e2e/card-location.spec.ts | a checkout in the launch directory changes the card's branch with no hook posted, … (E1, REQ-1) (new step: launched in a linked worktree) | REQ-3 sessions #32 | A session launched in a `git worktree add` checkout reads `<worktree> /` and `<branch> (worktree)` on its card and in the Focus header; the main checkout's card reads plain `main` | ran-green, soak 90/90 (file) |
| web/e2e/added-dirs.spec.ts | an added plain directory counts in +N … (E7, REQ-5, REQ-5a, edge case 17) (new step: launched in a plain directory) | REQ-3 mainhead #16 | A session launched in a non-git directory with one added directory reads `<basename>+1` on the header folder line, has no header `.rb`, and the wire's `repo` for it is null | ran-green, soak 120/120 (file) |
| web/e2e/card-location.spec.ts | a checkout in the launch directory changes the card's branch with no hook posted, … (E1, REQ-1) (detached-HEAD step) | REQ-3 sessions #34, mainhead #10 transition half | On a detached HEAD the Focus header drops its branch line too (card already asserted); `git checkout main` builds the second line again on the card and in the header | ran-green, soak (file) |

Live summary, all four files together: `53 passed (44.5s)`. After the two new steps, `make e2e SPECS='e2e/added-dirs.spec.ts e2e/card-location.spec.ts'`: `21 passed (30.6s)`; soaks added-dirs `120 passed (3.0m)`, card-location `90 passed (2.6m)`.
Soaks: focus-marker `10 passed (15.6s)`; effort-header `310 passed (2.8m)`; added-dirs `120 passed (2.9m)`; card-location `90 passed (2.6m)`.

## Deleted Tests

None.

## Fixture Changes

No payload changes. `web/e2e/helpers/effort.ts` gains `tagModelText` / `modelTextIsTagged` (additive): a text node has no attribute, so the tag is a property on the node. `card-location.spec.ts` imports them from there. `added-dirs.spec.ts` imports the existing `tagNode`.

## Coverage

| Triage row | Where | Outcome |
|------------|-------|---------|
| sessions #4 | focus-marker, Remove step | done |
| sessions #5 | focus-marker, first launch (count 1 before, 0 after, so it is not vacuous) | done |
| sessions #32 (`.rb` marks a linked-worktree launch "(worktree)") | card-location E1, new step launching in a `git worktree add` checkout | done |
| mainhead #16 (repo-less launch with added dirs reads `<basename>+N`) | added-dirs E7, new step launching in a plain directory | done |
| sessions #34, mainhead #10 transition half | card-location E1, detached-HEAD step (the existing step already reaches repo -> no repo; I added the header's branch line gone, and the return to a branch) | done |
| mainhead #14 | added-dirs +2 -> +1 step | done |
| mainhead #21 | effort-header level change | done |
| mainhead #22 | effort-header Dismiss | done |
| mainhead #23 | card-location E8 model change | done |

## Repairs

One in my own new step, before it was ever green: the worktree session's first title contained the first session's ("loc-e1"), so `railCardByTitle`'s substring match resolved two cards; retitled `wt-launched-e1`. No existing assertion was touched.

No assertion was deleted, skipped, or weakened.

## Handoff

- sessions #32 and mainhead #16 were first reported unreachable by an existing test; the coordinator ruled (developer answer 2) that a new `test.step` inside an existing test is in scope, and both are now steps. Both states are reachable by the daemon (a launch directory that is a linked worktree has `repo.isWorktree` true; a plain directory has `repo` null, asserted on the wire in the step).
- No locator or role defects in the plan.

## Test Run Output

```
Running 53 tests using 4 workers
·····················································
  53 passed (44.5s)
```

## Notes

- A node tag on `.rf-name` / `.plus` / `.eff` is a `data-e2e-node` attribute, so a rebuilt twin loses it. The model name tag is a property on the text node, so a replaced text node loses it.
- `git checkout main` after the detach is the same checkout the test already did two steps earlier, so no new git state is needed.
- `internal/webui/assets/.gitkeep` and the render/web-tests files show as changed in the tree; they belong to other agents and are not in this commit.
