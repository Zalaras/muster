# Proposed backlog: sweep-2026-12-13-3

## Tweaks

- **Tile header buttons lose keyboard focus after a tile drag.** Focus a tile's header button (e.g.
  Maximise) in the Tiles grid, then drag that tile onto another: the button is no longer focused
  afterwards. Expected: the focused header control stays focused, as a focused rail card does after
  a rail drag. (Found re-homing the dragreorder fake-DOM row, sweep-2026-12-13-3 render-tests.md.)

## Retro: sweep-2026-12-13-3

51 min wall-clock to completion before Final Validation (timings: run 08:39–09:29), 2 review cycles
(cycle 1 needs-changes: 1 Major, 5 Minors; cycle 2 approved on a delta re-review), 1 fix wave
(web-impl ∥ e2e-specs, then web-tests), 1 decision debate (consensus A), 3 gate runs plus Final
Validation (full E2E + `test-race`), all 0 failed. Run unattended; `Skill(decide)` was refused like
`Skill(retro)` before it, so both were followed from their SKILL.md by hand. No question was written.

1. **An extracted reducer left the old state writes beside it.** web-impl introduced `dragStep` as the
   drag state's owner but kept `clearDragState()` writing `IDLE_DRAG` on drop and dragend, and a
   `fromHandle` input the listener never sent (review.maintainability.cycle1.md Major 1; finding 3,
   cause impl, earliest agent-exit). The table test "clears the snapshot on an aborted drag" then
   covered a transition production never took. It cost the whole second cycle: a fix wave, the
   dependent web-tests wave, a gate run and a delta re-review. No check can see "a reducer that is
   only partly in the path".
   Proposal: lesson `docs/lessons/extracted-reducer-must-own-every-write.md` roles [retro] — "An
   extraction that introduces a pure state step leaves no direct assignment to that state in its
   caller and no input variant the caller never sends; otherwise its table tests a path production
   never takes." **Change requested:** yes (episode, no pack load).

2. **`orch-state.py close-cycle` crashed on a `done` stamped without a `start`.** I recorded the
   pre-review web-impl with `done web-impl --next web-tests` and never `start`ed it; `close_attempt`
   appends `{"start": None, "finish": …}` (orch-state.py:153, deliberate), and `uncovered_impl_fix`
   then compares `a["start"] > since` (orch-state.py:532) → `TypeError`. I repaired the row by hand
   (start := finish) to close the cycle. Proposal (mechanise): in `uncovered_impl_fix`, read each
   attempt's time as `a.get("start") or a.get("finish")`, with a case in orch-state's test for a
   start-less attempt. (orch-state.py: +0 words of prose.) **Change requested:** yes.

3. **A re-homed claim landed where it could not fail — again.** The rename mid-edit step (finding 2)
   asserted only what a throw leaves untouched; review-work found it by reading, and e2e-specs then
   proved it red with the guard removed. This is the same class sweep-2026-12-13-2's retro proposed a
   lesson for (re-homed absence on a state that never had it); that proposal is still unpicked. Not a
   new proposal — it strengthens that one: widen it from "absence" to "any re-homed guard claim is
   shown red with the guard removed before it counts". **Change requested:** fold into -2's item 1.

Not proposing: the plan homed `effortStripSignature` in `sessions/effort.ts` from the triage
(finding 6, cause plan) — settled by kb:adr/focus-effort-strip-signature-beside-its-builder, and the
remaining part 4 has no extraction; the tile drag-focus row (tile header buttons are not focus-tracked)
is a product observation filed above under ## Tweaks, not a pipeline cost; `Skill(decide)` refused in
print mode — the same gap sweep-2026-12-13-1's retro proposed for `Skill(retro)`.

## Decisions (the developer, 2026-12-13)

Tweaks: tile header buttons lose focus after a tile drag — filed: TODO.md § Bugs, "Keyboard focus is lost after a drag" (with the rail-sort item).
1. Lesson: an extracted reducer must own every write — filed: docs/lessons/extracted-reducer-must-own-every-write.md.
2. orch-state close-cycle crash on a start-less attempt — done: uncovered_impl_fix reads a start-less attempt by its finish, with a test.
3. Folded into sweep-2026-12-13-2 item 1 — filed with it.
