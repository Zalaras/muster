# Review findings routed to the two implementers

Counted from every per-reviewer file (`review.code*.md`, `review.browser*.md`, `review.maintainability*.md`) under `plans/`, plus the running muster-plugin-harness branch: numbered items tagged for web-impl or daemon-impl under a Critical, Major or Minor heading. A finding repeated in a later cycle's file counts again.

| owner | reviewer | Critical | Major | Minor | total |
|---|---|---|---|---|---|
| web-impl | code | 2 | 22 | 17 | 41 |
| web-impl | browser | 2 | 29 | 31 | 62 |
| web-impl | maintainability | 1 | 25 | 86 | 112 |
| daemon-impl | code | 3 | 18 | 15 | 36 |
| daemon-impl | browser | 3 | 1 | 0 | 4 |
| daemon-impl | maintainability | 1 | 22 | 69 | 92 |

## Would the pack have helped: the Critical and Major findings of seven runs

The seven runs whose transcripts survive (so how much of the pack each web-impl agent read is known). 31 items, 29 distinct. Classes, judged by hand on 2026-12-08 against the pack generated for muster-plugin-harness:

- **A** — the pack states the answer (a lesson or a design-system sentence that predates the run).
- **B** — a lesson in the pack says to measure the surface against its host or its cascade; it prompts a check, it does not give the answer.
- **C** — the rule is already in the agent's own definition (reuse before add, layering, one owner) and was broken anyway; the helper it should have reused is not named in the pack.
- **D** — nothing in the pack bears on it: a logic defect against the plan or a decision, a stale diagram count, stale text.

| # | run | reviewer | cycle | sev | class | finding (first 170 characters, backticks removed) |
|---|---|---|---|---|---|---|
| 1 | claude-tmp-files | browser | 1 | Major | B | An unfolded claude section takes its full content height and starves the Files tree and the Outline to zero height, so their rows cannot be reached. In a default 2x2 tile |
| 2 | claude-tmp-files | browser | 2 | Major | B | An empty .scratch-rows keeps a 22 px blank strip whenever it holds no rows: with the section folded (the default), and unfolded on a session with no scratch files. It s |
| 3 | claude-tmp-files | code | 1 | Major | D-diagram | kb:diagram/web-components is stale: reader/ reads "12 modules" (docs/diagrams/web-components.md:65) but is now 13 with reader/claude.ts, and reader/claude.ts:1  |
| 4 | diff-viewer | browser | 1 | Critical | B | Split view does not work. .dv-files gets the view name as a class (dv-files split), which picks up the dashboard's existing global .split { display: flex; flex: 1 } |
| 5 | diff-viewer | browser | 1 | Major | B | The change map clips marks when there are many changes, and the clipped ones cannot be reached (REQ-16, plus the lead the previous attempt left). .dv-map has overflow: |
| 6 | diff-viewer | browser | 1 | Major | D-logic | A change reached by j/k (and, from the same path, a change-map click or a Comments jump) does not fold when it is ticked. showChange adds the change's key to s.reo |
| 7 | diff-viewer | browser | 2 | Major | B | The change map still fails above about 530 changes (cycle 1's Major 1, fixed only up to that count). .dv-mark is flex: 1 1 0; min-height: 0 with a 1 px border-bottom |
| 8 | diff-viewer | maintainability | 1 | Major | C | writeText (web/src/render/diffchrome.ts:180) is a byte-for-byte copy of setText in web/src/dom.ts:42. Conventions § Design: "Reuse before add". |
| 9 | diff-viewer | maintainability | 1 | Major | C | render/ now imports from features/, which reverses the directory layering every other render module follows. rg -n 'from "\.\./features/' web/src/render returns onl |
| 10 | better-terminal | code | 1 | Major | D-diagram | DIAG: kb:diagram/web-components (docs/diagrams/web-components.md, named by kb for for the changed web files) is now false. render/ "47 modules" is 49 (popover.ts |
| 11 | better-terminal | maintainability | 1 | Major | C | web/src/render/terminalspanel.ts:162 position() is a second implementation of render/keyedreorder.ts:27 reconcileKeyedOrder: the same "walk the ordered roots, in |
| 12 | global-terminal | code | 1 | Major | D-logic | Taking the global shell back after it has died elsewhere shows disconnected — daemon down while the daemon is up, and never recovers on its own. web/src/terminal/pane. |
| 13 | notifications | browser | 1 | Major | A | While the daemon is down, an in-page card covers the daemon-down banner's text. .notify-stack is fixed at top: 52px, but the banner spans y 46–78 at 1000 px and y 46– |
| 14 | notifications | browser | 2 | Major | D-logic | A card that is already showing when a modal opens does not get its 8 s once the modal closes. It vanishes on the first render pass after Close. Measured: a test card was  |
| 15 | notifications | code | 2 | Major | = 14 | A card that is already counting when a modal opens is removed as soon as the modal closes, so the developer may have seen it for only a moment. Decision A says otherwise  |
| 16 | notifications | maintainability | 1 | Major | C | web/src/protocol/notifyprefs.ts:73 field<T> is a second copy of parsePrefsField<T> in web/src/protocol/prefs.ts:117. The two are identical, signature and body: |
| 17 | notifications | maintainability | 1 | Major | C | Three new render/ builders import from features/. On main, no non-test file in web/src/render/ does this: git grep -n '\.\./features/' main -- web/src/render ':! |
| 18 | grouped-tile-view | browser | 1 | Major | B | A tile's title gets squeezed to its 2rem floor while the repo readout keeps 160–210 px, so a short title can't be read at 2×2 on a 1280 px window. Measured: b-wait scro |
| 19 | grouped-tile-view | browser | 1 | Major | A | In Tiles, ⌥⌘1–9 count a different order from the rail and from Focus. The order they count appears nowhere on screen in Tiles. Measured: sessions c-a and c-b are in group |
| 20 | grouped-tile-view | code | 1 | Major | D-logic | REQ-12 says closing the note panel "returns keyboard focus to that tile's terminal, or its glyph when none shows", "with all of its behaviour". In Tiles, closing it by pr |
| 21 | grouped-tile-view | code | 1 | Major | D-diagram | kb:diagram/web-components (docs/diagrams/web-components.md) is stale for files this plan changed. sessions/ reads "17 modules" but now holds 20 (live.ts, livehid |
| 22 | grouped-tile-view | code | 1 | Major | D-text | Two statements this plan made false still say "strip". (a) The Settings › General hint web/index.html:431-432 reads "Applies to every rail and strip card, in every wind |
| 23 | grouped-tile-view | code | 2 | Major | D-logic | Amended REQ-2 and kb:adr/tiles-emptied-grid-stays-empty say "a grid that empties after its first visit stays empty… no refill". web/src/features/tiles.ts derive (≈ li |
| 24 | grouped-tile-view | code | 3 | Major | D-diagram | docs/diagrams/web-components.md (the render Component line) says render/ has "58 modules". The delta added web/src/render/modelreadout.ts, so git ls-tree --name- |
| 25 | grouped-tile-view | maintainability | 1 | Major | C | The tile header's model readout is a line-for-line second copy of the Focus header's. web/src/render/tiles.ts:71 writeEffort(btn, effort: EffortReadout) repeats web/ |
| 26 | grouped-tile-view | maintainability | 1 | Major | C | web/src/features/diff.ts:69 polledIds() re-derives visibleIds (web/src/sessions/live.ts:10). Both return [focusedId] or [] in Focus and the on-screen tiles ot |
| 27 | grouped-tile-view | maintainability | 1 | Major | C | The "which tab is chosen" rule has two implementations. web/src/sessions/livetabs.ts:70 resolveChosenTab(stored, tabs) returns stored when a tab has that key, other |
| 28 | grouped-tile-view | maintainability | 1 | Major | C | The hidden-ended set has no single owner. web-impl's Decisions says "orderRail/sections as the single hidden-ended reach (groups.sections filters …)", but the code  |
| 29 | grouped-tile-view | maintainability | 1 | Major | C | web/src/style.css:6528-6563 adds a .tdot[data-state=…] colour per SummaryState. That is a second copy of the mapping .gsum .st[data-state] .dot / .pop .pr[data-s |
| 30 | muster-plugin-harness | browser | 1 | Major | D-logic | A pick on the Resume tab changes the New tab's switch. Folder lastPlugin false: New shows the switch off; open Resume (its default pick ran with the plugin) and the swi |
| 31 | muster-plugin-harness | code | 1 | Major | = 30 | Opening the Resume tab overwrites the New tab's plugin switch, and returning to New keeps the overwritten value. launchresume.ts activate() → fetchList() fires onP |

Totals over the 29 distinct: A 2 · B 6 · C 10 · D 11 (logic 6, diagram count 4, text 1).
