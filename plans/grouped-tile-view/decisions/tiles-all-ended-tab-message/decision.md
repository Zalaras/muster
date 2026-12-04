# Decision: tiles-all-ended-tab-message

**Outcome**: B — show the empty-tab host above the row whenever the grid is empty. As refined in the concession: grid empty and chips present → `Nothing on screen in <tab> — click a chip below`; grid empty and no chips → REQ-28's existing `No sessions in <tab> yet` with how to add one.
**Reached by**: consensus (advocate-a-ended conceded in turn 2)
**Decisive argument**: advocate-b, turn 1, as restated in the concession: "Every finished group's tab ends in this state, since a grid never holds an ended member (`plan.md:45`). A line that points at the chips, e.g. `Nothing on screen in gamma — click a chip below`, is true over ended chips (REQ-6) and over live chips (REQ-5), so one string covers both refill outcomes. Under A, gamma would be the only tile-less tab state with no line, against the approved reference (`prototype/03-empty-group-tab.png`)."
**Dissent to honour**: The add-a-session hint must not be shown over chips — it points the wrong way when the tab already has members (advocate-a turn 1 point 1); and "click a chip below" is false where no chips exist (the all-ended-and-hidden case, `liveview.ts:86`), which keeps the existing REQ-28 text.
**Landed in**: plans/grouped-tile-view/plan.md (REQ-28 *Amended* note, Testable UI "Empty tab message" row, R17), docs/adr/tiles-empty-grid-points-at-chips.md
