# Browser review: sweep-2026-12-13-1

**Plan**: sweep-2026-12-13-1
**Verdict**: approved
**Cycle**: 1
**Pack**: kb: pack 12485 words (budget 30000)
**Rig**: `make web-build build` at 0b08f7c2 (bin/musterd); per-test scratch daemons from `web/e2e/helpers/fixtures.ts` (`daemon` / `startDaemon` + `startLocationDaemon`), data dir `$TMPDIR/muster e2e-<owner>-…` (space-bearing), private `-S <dataDir>/tmux.sock` killed by teardown, shared E2E stub `claude` (`$TMPDIR/muster e2e-stub-<hash>/claude`); headless Chromium 1400×900 (1400×1000 pass 2b) through two throwaway specs `web/e2e/zz-review-browser{,2}.spec.ts` run under the gate lock (playwright globalSetup), both deleted; `git status --porcelain` shows nothing of mine.

Gates log (`gates-sweep-2026-12-13-1-c1b`): 0 failed lines; `17-e2e` 273 passed, `19-R1` 179 passed — the app driven is the one that ships.

This is a no-behaviour-change refactor (Shape: refactor, Edge Cases: none). The visible consequences are REQ-2's "the DOM writers call them and behave as before" for the four extracted decisions (pinned-last rule, control-key focus keep, hover-tip keep/rebuild/close, sizenote hidden/text), and REQ-4's drag-keeps-focus. REQ-1/REQ-3/REQ-5 are test-file claims (review-work's). Each row was measured against the live daemon.

## Matrix

| Req | Host | State | Claim | Result | Evidence |
|-----|------|-------|-------|--------|----------|
| REQ-2 pinned-last | rail (focus view) | no data | no card carries `pinned-last` | pass | `.card.pinned-last` count 0; `#sessions` shows "No sessions yet" box 0,112–299,900 |
| REQ-2 pinned-last | rail (focus view) | data, none pinned | no `pinned-last` | pass | order `["1","2","3"]`, `.card.pinned-last` [] |
| REQ-2 pinned-last | rail (focus view) | data, one pinned (C by keyboard Enter) | C carries the rule, visible | pass | order `["3PL","1","2"]`; computed `border-bottom: 1px solid rgb(106,114,134)`, display flex, opacity 1; `/api/state` C pinned=true |
| REQ-2 pinned-last | rail (focus view) | data, two pinned | rule on last pinned in display order, not highest id | pass | API C railPos 0, A railPos 1 (both pinned); DOM `["3P","1PL","2"]` — A (id 1) carries it, C (id 3) cleared |
| REQ-2 pinned-last | rail (focus view) | data, three pinned | rule moves to newly last | pass | `["3P","1P","2PL"]`, exactly one `.pinned-last` |
| REQ-2 pinned-last | rail (focus view) | data, all unpinned | rule cleared everywhere | pass | `["3","2","1"]`, `.card.pinned-last` [] |
| REQ-2 pinned-last | rail (tiles view) | data | rule on last pinned | N/A — the rail is not laid out in Tiles (`#sessions` box 0,0–0,0); class still correct `["3P","2PL","1"]` | |
| REQ-2 pinned-last | rail (focus view) | daemon-down | last state held, banner up | pass | `.pinned-last` on rv-a, 1px rule; `#banner` display block, box 0,46–1400,78, "musterd unreachable — …" |
| REQ-2 pinned-last | pop-out | any | — | N/A — `/doc.html` hosts the reader, no rail | |
| REQ-2 focus keep (action+id) | rail | data | keyboard-focused pin button keeps focus across its own reorder | pass | Tab from card C reached `button.pin[data-action=pin][data-id=3]`; Enter pinned C (rail reordered `1,2,3`→`3,1,2`); after 1.5 s activeElement is the same tagged node (`mark:"pinC"`, label "Unpin") |
| REQ-2 focus keep (action+id) | rail | data | focus held across a second, unrelated reorder (pin A via API) | pass | after 1.5 s activeElement still `mark:"pinC"` |
| REQ-2 focus keep (session-id root) | rail | data | focused card keeps focus when it moves | pass | card B focused + tagged, pinned via API → moved to 3rd pinned slot; after 1.5 s activeElement is `ARTICLE.card … pinned-last`, `data-session-id=2`, `mark:"cardB"` |
| REQ-2 focus keep | tiles grid | data | keyed control keeps focus across tile reorder | N/A — live tiles carry no `data-action`+`data-id` or focusable `data-session-id` control (tile A: `[]`); the one keyed tile control (dead tile Resume) was not in the grid (ended session goes off-grid: `#tiles-grid` held only tiles 2,3; Resume id 1 `inGrid:false`) — see Note 1 | |
| REQ-2 focus keep | any | no data | nothing to keep | N/A — no keyed controls exist with no sessions | |
| REQ-2 focus keep | any | daemon-down | — | N/A — no reorder can arrive with the daemon down | |
| REQ-4 | rail (focus view), manual | data | focus on an uninvolved card survives a manual drag (pointer) | pass | sort `manual`; card A focused+tagged; `dragTo` C→B: order `["2","3","1"]`; after 1.5 s activeElement `data-session-id=1`, `mark:"cardA-uninvolved"` |
| REQ-4 | rail (focus view), manual | data | the dragged card keeps focus | pass | card C focused+tagged; `dragTo` C→A: order `["2","1","3"]`, API railPos 2:0,1:1,3:2 agrees; activeElement `data-session-id=3`, `mark:"cardC-dragged"` |
| REQ-4 | tiles | data | — | N/A — REQ-4 names the rail | |
| REQ-2 hover tip (keep) | Focus header location readout | data | open tip node is kept across render ticks with an unchanged model | pass | hover `#mainhead .meta .loc` → one `[role=tooltip]` box 524,89–904,168 under anchor 524,55–817,85; tagged; after 2.5 s same node (`["tip1"]`) |
| REQ-2 hover tip (rebuild) | Focus header location readout | data | model change rebuilds the tip in place while hovered | pass | hook cwd → worktree `rvwt`: one tooltip, untagged (new node), text gains "↳rvwt · worktree-rvwt" + path; box 524,89–904,209 (grew one row, same anchor) |
| REQ-2 hover tip (close) | Focus header location readout | data | pointer leave closes | pass | mouse to 0,0 → `[role=tooltip]` count 0 |
| REQ-2 hover tip (keep) | tile header `.thead .repo` | data | kept across ticks | pass | `["tip2"]` after 2.5 s |
| REQ-2 hover tip (rebuild) | tile header | data | model change rebuilds | pass | hook cwd back to the repo: tooltip untagged, the ↳ row gone; box 150,516–530,595 inside the 1400×900 viewport |
| REQ-2 hover tip | Focus header | daemon-down | tip still opens on the last known model | pass | box 524,121–904,200 (shifted by the 32 px banner), launch row only, matches last state |
| REQ-2 hover tip (close on null model) | any | data | tip closes when its model becomes null | not measured — Note 2 | |
| REQ-2 hover tip | any | no data | — | N/A — no anchor exists without a session | |
| REQ-2 sizenote | Focus | no data | hidden | pass | `#sizenote` hidden=true, computed display none, box 0 |
| REQ-2 sizenote | Focus | data | text equals tmux geometry, placed in its row | pass | "146×32 · one live client · geometry owned by this pane"; tmux `#{window_width}`/`#{window_height}` = 146/32; box 316,881–682,894 inside `#sizerow` 300,874–1400,900 |
| REQ-2 sizenote | Focus | data, focus switch A→B→A | no hidden/blank flash between sessions | pass | MutationObserver from DOMContentLoaded: `H ""` (boot) → `V "146×32 · …"`, no intermediate hidden or NBSP state painted |
| REQ-2 sizenote (reserving NBSP) | Focus | data, first mount | reserving state holds exactly one U+00A0 | not observable — Note 3 | |
| REQ-2 sizenote | Tiles | data | — | N/A — `#sizenote` lives in the Focus `#sizerow`; laid out at 0×0 in Tiles | |
| REQ-2 sizenote | Focus | daemon-down | — | pass for this plan (writer unchanged); pre-existing mismatch recorded as Note 4 | |
| REQ-2 sizenote / all | pop-out | any | — | N/A — no sizenote, rail or location tip in `/doc.html` | |
| Honesty §6 daemon-down | Focus, Tiles | daemon-down | surfaced prominently | pass | `#banner` role=alert, display block, opacity 1, full width 0–1400 at top 46 (both empty and data states) |

## Issues

### Critical

None.

### Major

None.

### Minor

None.

### Notes

1. **[note]** The tiles host of `captureFocusedControl` (`features/tiles.ts` `reconcileGrid`) was not measured with a focused keyed control: live tiles carry no `data-action`+`data-id` button and no focusable `data-session-id` root, and an ended session went off-grid in this rig (`tiles.allResume`: id 1 `inGrid:false`), so no grid control could hold focus across a tile drag. The extraction is the same `controlKeyOf` measured in the rail (action+id and session-id root, both pass), so the shared decision is covered there.
2. **[note]** The hover tip's close-on-null-model path (`tipAction` → `"close"`) was not driven: no rig action makes a location model null while the anchor stays hovered. Keep and rebuild were measured in two hosts; close-on-leave was measured.
3. **[note]** The sizenote's reserving state (one U+00A0 between a terminal mounting and its first `refit()`) is not observable in the running app: it is written and replaced inside one task, so a MutationObserver installed at DOMContentLoaded saw only `H ""` → `V "146×32 …"` and nothing is painted. Source check: `main`'s writer wrote the bytes `c2 a0` (`git show main:web/src/render/focusview.ts`), the branch's `sizenoteState` returns `" "`; the plain-function test is the right home for it.
4. **[note]** Outside the delta (pre-existing; `sizenoteState` reproduces `main`'s writer branch for branch): with the daemon down the sizenote shows a geometry tmux does not have. Focus on rv-b: before the kill, sizenote "146×36" and tmux 146/36; 3 s after SIGTERM (banner shown, the terminal refit one row shorter), sizenote "146×35 · one live client · geometry owned by this pane" while tmux `#{window_height}` is still 36. Same in pass 1 (32 → 31). The orchestrator may want this filed as a `## Bugs` entry: while disconnected, the sizenote states a size the pane does not have.
5. **[note]** A keyboard-focused rail pin button measured `opacity: 0` immediately after Tab. That is the 120 ms `.card .pin` opacity transition from 0 to the `.card:focus-within .pin { opacity: 1 }` rule, measured mid-transition, not a defect. Recorded so the number is not misread.
