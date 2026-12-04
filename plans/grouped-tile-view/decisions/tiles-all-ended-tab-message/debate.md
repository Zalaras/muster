# Debate: tiles-all-ended-tab-message

### Turn 1 — advocate-a (argument)

**B's strongest form.** At 1280×800 the gamma tab is a thin row at y 78–110 over a black field; a message there would say why nothing is tiled, so the view never looks broken.

**Why A — keep REQ-28 as written.**

1. **B's message gives the wrong next action.** The hint B would reuse says to *add* a session: "drag a tile's header onto its tab, or use a tile's group control" (`web/src/sessions/livetabs.ts:78`, REQ-28 `plan.md:73`). Gamma is not short of members; they ended. The working action is the chip: "an ended chip opens its menu" with Resume and Remove (`spec.md:175`, `spec.md:197`). A message pointing away from the one control that works is worse than none.

2. **B's string is false in the second case.** If refill lands on B, an empty grid sits over *live* chips after the developer removes or moves the last tile (`review.md:148`). B fires "whenever the grid is empty", so it would print `No live sessions in <tab>` above live chips; fixing that needs a third string and its tests. If refill lands on A, that case never occurs and B covers only the ended case, where point 1 applies.

3. **It matches the rest of Muster.** The rail's `empty — drop sessions here` is for a group with no members (`docs/design/design-system.md:248`), not one whose members ended. The tab already says "all ended": a dot per session, hollow when ended, plus the count (`docs/design/ux-flows.md:286-287`). The plan applied REQ-28's line on purpose to the neighbouring case — all ended **and hidden** → message plus reveal line (`plan.md:231`, R12 `plan.md:280`) — computed as `grid.ids.length === 0 && chips.length === 0` (`web/src/sessions/liveview.ts:86`). The message appears exactly when nothing on screen is actionable.

4. **A blank field is not a defect under the design rules.** The honesty rules (`design-system.md` §6) forbid asserting what Muster does not know; blank space asserts nothing, and the chips and hollow dots say everything true. The approved prototype's empty tab (`prototype/03-empty-group-tab.png`) is itself mostly blank field below one line.

5. **Cost.** B amends REQ-28 and adds a string (two, per point 2), a fixture and render-test changes. A changes nothing.

In my judgement the chips *are* the explanation; a message would compete with them.

### Turn 1 — advocate-b (argument)

**A's strongest form.** REQ-28's hint says *add a session*, the wrong action for a tab whose members ended; the chip is the working control. Hollow dots and dashed chips already say "all ended", blank space asserts nothing false, and B costs strings and tests to repeat that.

**Reply.**

1. **Copy is a choice inside B.** B's text is "for example". I agree reusing `livetabs.ts:78` would point the wrong way. The line should point at the chips, e.g. `Nothing on screen in gamma — click a chip below`. It is true over ended chips (the click opens Resume, `plan.md:48`) and over live chips (the click brings the session on, `plan.md:47`). One string covers both refill outcomes, which answers point 2.

2. **A's rule isn't what was built.** A says the message shows "exactly when nothing on screen is actionable". R12 shows it *beside* an actionable control: `No sessions in Finished yet` above `2 ended hidden · Show` (`web/render/tiles-groups.spec.ts:663-667`). The two lines contradict each other: "yet" says the tab never had sessions, the reveal line says it has two. The real rule is "no chips", so toggling hideEnded flips the same grid state (no live tile) between message and blank field. B keys the line on the grid, so both hide states read the same and read true. In my reading REQ-28 needs amending for R12's wording anyway, which shrinks B's marginal cost.

3. **The rail precedent cuts the other way.** A rail section whose members ended still shows their cards; its body is never blank. A grid never holds an ended member (`plan.md:45`), so every finished group's tab reaches this blank state. That is the routine end of a piece of work, not an edge case.

4. **Blank is honest but uninformative.** Agreed, no §6 rule breaks. But the measurement is a 32 px row and about 690 px of empty field. In the approved reference, a tab with no tiles carries a line in that field (`prototype/03-empty-group-tab.png`). Under A, gamma is the one tile-less state without one.

5. **Measured cost.** One condition (`liveview.ts:86`). The DOM already orders `#tiles-tab-empty` before `#tiles-row` (`web/index.html:163-165`). Tests to update: `livetabs.test.ts:140`, `liveview.test.ts:84,117,175`, `tiles-groups.spec.ts:664,685,799`, `e2e/helpers/tiles-tabs.ts:99`. In my judgement there is no new fixture: `dashboard.send` can push a `hideEnded:false` echo onto `hide-ended-all-ended`.

### Turn 2 — advocate-a (concession)

**B's strongest form.** Every finished group's tab ends in this state, since a grid never holds an ended member (`plan.md:45`). A line that points at the chips, e.g. `Nothing on screen in gamma — click a chip below`, is true over ended chips (REQ-6, `plan.md:48`) and over live chips (REQ-5, `plan.md:47`), so one string covers both refill outcomes. Under A, gamma would be the only tile-less tab state with no line, against the approved reference (`prototype/03-empty-group-tab.png`).

I concede: copy that points at the chips answers my points 1 and 2. And this is the routine end state of every group, not a rare edge (`plan.md:45`). The blank field is honest, but it is the one tile-less state that says nothing. Against that, my case had nothing left but cost, which you measured as small.

I also confirm my point 3 was wrong as stated. R12 shows the message beside an actionable `2 ended hidden · Show` (`web/render/tiles-groups.spec.ts:663-667`), so "only when nothing on screen is actionable" is not the rule that was built.

One correction for the record, so the amendment is right. "Both hide states read the same" does not hold with your copy. In the all-ended-and-hidden case there are no chips (`liveview.ts:86`), so "click a chip below" would be false there. So the hidden case keeps REQ-28's `No sessions in <tab> yet` text (or an amended form of it), and the chip-pointing line is the one more string, shown when the grid is empty and chips exist. The amended REQ-28 should say: grid empty and chips present → a line pointing at the chips; grid empty and no chips → the existing message.
