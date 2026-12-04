# Debate: tiles-emptied-grid-refill

### Turn 1 — advocate-a (argument)

Fact first: the brief's `review.md` is `plans/grouped-tile-view/review.cycle1.md:146` (also `review.code.cycle1.md:133`); the text matches.

**1. What REQ-2's "only the developer changes it" protects.** The rule descends from `kb:adr/tiles-sticky-live-membership`, whose summary gives its reason: "so a terminal never vanishes mid-keystroke". The ADR that carries it into this plan says the same: "What is on screen never disappears under the developer" (`docs/adr/tiles-ended-tile-stays-until-swapped.md:6`), and INV-2 (`plan.md:178`) tests it as "no tile leaves the grid without a developer action". Refill runs only when `pruneGrid` returned zero ids (`liveview.ts:49`): there is no tile, so nothing can vanish, move or lose keystrokes. A fills empty space; it never rearranges held space. In my reading that honours REQ-2's purpose while breaking its letter, which is why A records a deviation rather than hiding it.

**2. B's empty grid is not a stable state anyway.** Grids are client-only and per window (`docs/adr/tiles-group-tabs-capped-grid-off-screen-row.md:20`), and REQ-2 fills on "the first visit to a tab in this page load" (`plan.md:44`). Under B the same daemon state shows an empty grid over live chips in one window, and a full grid in another window or after a reload. Under A an empty grid with live members always resolves like a first visit: `deriveTilesView`'s result for an emptied tab stops depending on page history.

**3. B produces a display no document designed.** REQ-28 (`plan.md:73`) shows the empty-tab message only for a tab "with no sessions it shows"; live chips are shown, so under B the developer gets a blank grid area over a row of live chips — the blank the browser review measured for the all-ended case (`review.cycle1.md:267`, 1280×800), but with live sessions waiting. The spec, `prototype/03-empty-group-tab.png` (a tab with 0 sessions) and ux-flows §3.7 never show that state.

**4. One of B's empty paths is not even the developer's choice.** A tab change drops a grid of ended-only tiles (REQ-3, `plan.md:45`). The developer chose to change tab, not to empty this one; B returns them to a blank grid over live work.

**What A owes.** `web-implementation.md:34`'s "never a new tile" overstates: a session another window moves into an emptied, visited tab does become a tile (`liveview.test.ts:68` vs `:56`). A amends the ADR and that log line to one rule: an emptied grid fills as on a first visit.

### Turn 1 — advocate-b (argument)

Steelman: refill runs only when the pruned grid holds zero ids (`liveview.ts:49`), so no tile can vanish; B instead leaves an undesigned blank over live chips that depends on page history and can follow from a tab change the developer did not mean as "empty this tab". (Agreed on the file name: `review.cycle1.md:146`.)

**1. A refill does take a terminal from under the developer — in another window.** `tiles.ts:509` hands `current.displayed` to the surface manager as `liveIds`, so every refilled id opens a terminal socket. The daemon enforces one live client per attach target: "a new socket for the same target supersedes the old one, which closes with the superseded code and shows a click-to-reclaim overlay" (`docs/features/surfaces/spec.md:38-40`). Case: window 2 has S live in Focus; the developer uses Move to on S into group X; window 1 sits on a visited, emptied X. Under A window 1 refills, S's socket opens there, and window 2's pane — the one being typed in — goes to the superseded overlay and its tmux window resizes to window 1's tile. That is exactly the harm `kb:adr/tiles-sticky-live-membership` names ("so a terminal never vanishes mid-keystroke", line 6), caused by no action in window 1. Under B only a click in window 1 opens that socket. INV-2 is about tiles here; the sticky ADR protects the terminal.

**2. A's rule is not "no blank over live chips"; it is "special-case zero".** `settleGrid` refills at 0 ids only (`:49`); a grid pruned from 4 to 1 keeps its three free slots over live chips (`:50` resizes only on a limit change). So under A, one tile over three empty slots and five live chips is accepted, page-history-dependent and equally undesigned. History-dependence is the design, not a B defect: grids are per window and unpersisted (`tiles-group-tabs-…:20`). B applies one rule at every count: a free slot is filled by the developer (journey 3, `spec.md:79`: a chip "adds it while the grid is under the limit").

**3. The blank grid area is decision 2's question.** The all-ended blank (`review.cycle1.md:267`) is the same layout; whatever that debate rules for an empty grid over chips covers B's case. It is not a reason to add tiles unbidden.

**4. A amends more than it says.** Besides the plan ADR, the accepted `tiles-sticky-live-membership` ("afterwards only user action changes it") and `tiles-bring-on-screen-…:20` ("set on a tab's first visit, and otherwise changes only by these actions") both state B. Accepted ADRs bind (CLAUDE.md); A must supersede one, B changes one condition (`held` absent instead of `ids.length === 0`) and deletes test `:68`.

On point 4 (tab change): the developer acted; returning shows their tab's chips, one click each.

### Turn 2 — advocate-a (concession)

Steelman: a refill is not a harmless fill of empty space. Every refilled id becomes a live surface (`tiles.ts:509`, `liveIds: () => current.displayed`), and the daemon lets one socket per attach target live, superseding the old one to a click-to-reclaim overlay (`docs/features/surfaces/spec.md:38-41`). So a refill in window 1, caused by nothing done in window 1, can take the terminal the developer is typing in from window 2 — the harm `kb:adr/tiles-sticky-live-membership` exists to prevent.

I verified both lines. That breaks my turn-1 point 1, the centre of A's case: I argued refill is safe because "there is no tile, so nothing can vanish". That holds for window 1 only; the terminal that vanishes is in another window. B's case is concrete and on designed paths: the plan treats two windows as a supported setup (`plan.md` Edge Cases 1 and 16, INV-2's "a group broadcast from another window"). A sharper instance of the same case: window 2 launches a session into group X, which per `tiles-bring-on-screen-free-slot-else-active-tile.md:18` takes keyboard focus there; window 1, sitting on a visited, emptied X (or an emptied All), refills with it and supersedes the socket the developer is about to type into. Under B, no socket opens in window 1 without a click in window 1 (or a limit change, which REQ-16 already ties to a developer action).

My remaining points do not outweigh it. On B's point 2, I would note that one tile fills the grid (`spec.md:120`), so "one tile over three empty slots" is not a blank — but that only shows A's zero case is distinct, not safe. Page-history dependence is, as B says, the per-window design (`tiles-group-tabs-…:20`). The blank grid over chips is decision 2's question (`review.cycle1.md:267`) and should be settled there, not by adding tiles unbidden. B also keeps REQ-2 and the accepted sticky ADR literally true, with a one-condition change in `settleGrid` (`liveview.ts:49`) and test `:68` replaced.

I concede: under A, a refill opens a socket that supersedes another window's live terminal with no action in the refilling window (`tiles.ts:509` + `surfaces/spec.md:38-41`), which is the exact harm REQ-2's "only the developer changes it" protects. B.
