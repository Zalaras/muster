# Fake-DOM triage, group A

Files: `web/src/render/{sessions,masthead,mainhead,tiles,settings}.test.ts`. Read-only: no repo file was edited and nothing was run except grep and jq.

Bucket key:
- **a**: the same case is already asserted elsewhere. Plain `a` means a render or E2E test does it. **a(unit)** means the same case is already a pure Vitest test of the function this renderer calls, so the fake-DOM test only repeats it. I mark these separately because the brief's (a) names only render or E2E.
- **b**: a display claim with no equal coverage. The target is a render spec when one fixture can show it. When the claim needs a later frame (a transition, or node reuse across a data change), the target is **E2E**, because a render test asks "given this snapshot" and never "what happens next" (web/render/CLAUDE.md).
- **c**: extract a pure function.
- **d**: a false positive of the census.

All paths are relative to `web/`.

## sessions.test.ts (1233 lines, 38 entries)

| # | test (short) | bucket | evidence / target |
|---|---|---|---|
| 1 | builds one card per session in order | a | render/rail.spec.ts:1074 "the attention-mode rail order is needs input, failed, …" asserts the rail's card titles in the given order |
| 2 | reuses same node on update | a | e2e/rail-cards.spec.ts:342 "a status line that changes a card's context percent updates its context row in place, so the row's track is the same element" |
| 3 | reorders in place (same node identity) | a | e2e/rail-cards.spec.ts:180-184 `pinBtnB.evaluate(el => el.__e2eTag === "original-pin-btn")` `.toBe(true)` after a real priority re-sort |
| 4 | removes only the departed card, others keep identity | b (E2E) | No test tags a survivor's node across a Remove. Extend e2e/focus-marker.spec.ts:42 (the "removing the focused session" step) with a node tag on the surviving card |
| 5 | drops stray empty-state text node | b (E2E) | Empty → first session is a transition. Add `expect(#sessions getByText("No sessions yet")).toHaveCount(0)` after the first launch in an E2E journey that starts empty |
| 6 | shim contract: detaching blurs | a | This tests the shim, not product code. Real Chrome is covered by e2e/rail-cards.spec.ts:108 (`await expect(pinBtnB).toBeFocused()` at :180 after the re-sort) |
| 7 | restore branch does the work (focus stubbed) | a | Same as #6: e2e/rail-cards.spec.ts:180 |
| 8 | restores focus to the pin button after reorder | a | e2e/rail-cards.spec.ts:155 `expect(pinBtnB).toBeFocused()` before the re-sort and :180 after it |
| 9 | restores focus to the card root after reorder | a(unit) | src/render/focuskeep.test.ts:68 "captures a session root by data-session-id when the root itself has focus" and :88 "restore re-focuses the same logical button on the *new* root". Note: focuskeep.test.ts is itself in the census; coordinate with its triager |
| 10 | no activeElement change when focus is outside | a(unit) | src/render/focuskeep.test.ts:78 "returns null when focus is outside the container" |
| 11 | no forced re-focus when not blurred | a(unit) | src/render/focuskeep.test.ts:102 "restore is a no-op when focus was not lost" |
| 12 | unpinned: Pin / false / "Pin to top" | a | e2e/rail-order.spec.ts:197 `cardA.getByRole("button", { name: "Pin" })).toHaveAttribute("aria-pressed", "false")`. Gap: the "Pin to top" title is not asserted anywhere |
| 13 | pinned: Unpin / true / Unpin | a | e2e/rail-order.spec.ts:193 `cardC.getByRole("button", { name: "Unpin" })).toHaveAttribute("title", "Unpin")` |
| 14 | pin attrs flip false→true in place | a | e2e/rail-order.spec.ts:172-193 (click Pin, then Unpin with aria-pressed true). Node identity is not tagged |
| 15 | pin attrs flip true→false | a | e2e/rail-order.spec.ts:231-234 (click Unpin, then `name: "Pin"` with aria-pressed false) |
| 16 | pin carries data-action/data-id | a | This contract exists only so focus survives a reorder, which e2e/rail-cards.spec.ts:180 proves on that same pin button |
| 17 | pinned class only on pinned cards | a | e2e/rail-order.spec.ts:195, 226-227 (`hasClass(cardC, "pinned-last")` and similar, over the pinned block) |
| 18 | only the last pinned card gets pinned-last | a | e2e/rail-order.spec.ts:226-227 `hasClass(cardC, "pinned-last")).toBe(false)` and `hasClass(cardB, "pinned-last")).toBe(true)` |
| 19 | no pinned-last when nothing pinned | c | Extract `lastPinnedId(ordered: Session[]): number \| null` from src/render/sessions.ts (reconcileCards' pinnedLast loop) |
| 20 | pinned-last moves after an unpin | a | e2e/rail-order.spec.ts:244 "B is now the only pinned session" `hasClass(cardB, "pinned-last")).toBe(true)` |
| 21 | only the currentId card has aria-current and .current | a | render/focus.spec.ts:849-850 `cardA` aria-current "true", `cardB` not; render/focus.spec.ts:898 ".card.current renders on --bg-hover…" |
| 22 | currentId null: no aria-current | a | e2e/focus-marker.spec.ts:43-53 "Tiles marks nothing as the current card" (`[aria-current="true"]` count 0) |
| 23 | marker moves on a later reconcile | a | render/focus.spec.ts:855-856 `cardB` aria-current "true", `cardA` not, after a click |
| 24 | exactly one current after a reorder | a | e2e/focus-marker.spec.ts:23 "the current-card marker holds across … a manual drag reorder (E3, REQ-3, INV-3)" |
| 25 | draggable defaults "false" when omitted | a | render/groups.spec.ts:580-581 `railCard(page, "alpha-one")).toHaveAttribute("draggable", "false")` |
| 26 | draggable "true" (manual rail) | a | render/rail.spec.ts:91 "rail cards are draggable in both sort modes" |
| 27 | per-card predicate (select mode) | a | render/groups.spec.ts:579-581 (loose-one "true", alpha-one and bravo-one "false") |
| 28 | explicit "false" (attention / strip) | a | render/groups.spec.ts:580. **Same body as #25, and the title is stale**: attention mode is draggable now (render/rail.spec.ts:91) |
| 29 | draggable flips in place on a mode change | a | render/groups.spec.ts:573→579-581 (alpha-one goes from draggable to "false" once select mode starts) |
| 30 | .each(3): note marker at the end of the repo block | a | render/notes.spec.ts:134 `card.getByText(MARKER_TEXT)).toHaveCount(0)` and :138 `.toHaveCount(1)`. The blank-note row is uncovered (`note === null` is the whole rule) |
| 31 | .rf/.rb split, one-line hover on .r2 | a | render/card-location.spec.ts:163 `card.locator(".r2")).toHaveAttribute("title", \`${repo.name} / ${repo.branch}\`)`; e2e/added-dirs.spec.ts:183 |
| 32 | linked worktree marked on .rb | b | **Missing scenario**: no fixture has a session whose launch `repo.isWorktree` is true (jq over render/fixtures; true only on `claudeLocation`). The logic is covered by src/sessions/card.test.ts:121 `repoLine` "muster / feature/x (worktree)". Target: render/card-location.spec.ts, after a new renderfix scenario |
| 33 | no repo: only .rf basename | b | render/rail.spec.ts with fixture `bypass-launch` (session `bypass-chip-e2` has repo null) |
| 34 | .rb removed when repo goes, recreated on return | b (E2E) | A transition, so render can't show it. Low value: renderRepoLines is shared with the mainhead |
| 35 | .r2c hidden, empty hover in launch checkout | a | e2e/card-location.spec.ts:220 `cardMoved(card)).toBeHidden()`; render/harness.spec.ts:53 (shown count = moved count) |
| 36 | .r2c folder and bare branch, two-line hover | a | e2e/card-location.spec.ts:246-247 `cardMovedFolder(card)).toHaveText("statuswt /")`, `cardMovedBranch… "worktree-statuswt"` |
| 37 | null-repo location: basename, one-line hover | a | e2e/card-location.spec.ts:276-277, 290 `card.locator(".r2c")).toHaveAttribute("title", \`Claude is in ${plain.path}\`)` |
| 38 | .r2c hidden again after ExitWorktree | a | e2e/card-location.spec.ts:229, 252 `cardMoved(card)).toBeHidden()` after the return |

## masthead.test.ts (1111 lines, 37 entries)

| # | test (short) | bucket | evidence / target |
|---|---|---|---|
| 1 | .each(3): health word, data-health, title | a | e2e/masthead-indicators.spec.ts:258 (`data-health` "ok", word "connected", title), :268 ("down", "reconnecting…"), :300 ("pending", "connecting…"); logic in features/connectionhealth.test.ts:21 |
| 2 | no writes on a repeat render (no live-region re-announce) | b | render/usage.spec.ts:782 (fixture `usage-known`): add a MutationObserver on `.sr-only` across `settleFor(page, 1500)` |
| 3 | pending→down rewrites only what changed | b (E2E) | e2e/masthead-indicators.spec.ts:316 (pending→down) with a MutationObserver on the word |
| 4 | throws without .sr-only | d | The stand-in is three fields. The claim belongs to `requireElement` (src/dom.ts), not to this renderer. Drop it, or keep it as a dom.test case |
| 5 | null bucket: 'unknown', no bar or resets | a | render/usage.spec.ts:505-510 `mastheadBucket(page, "5h")).toContainText(/unknown/i)`, `mastheadBucketTrack(page, "5h")).toHaveCount(0)` |
| 6 | known: rounded %, bar, resets | a | render/usage.spec.ts:553-560 (`${Math.round(fiveHour.usedPct)}%`, resets regex, track count 1) |
| 7 | known→unknown removes bar and resets | a | e2e/gauges.spec.ts:338-340 after a daemon restart, `mastheadBucket(page, "5h")).toContainText(/unknown/i)` and `mastheadBucketTrack(page, "5h")).toHaveCount(0)` |
| 8 | zero createElement across null renders | b | Allocation detail. If it is kept: render/usage.spec.ts with `unbound-sessions`, tag `.num` and assert the same node and no `.bar` after a tick. Candidate to drop |
| 9 | child order lbl, bar, num, resets | b | render/usage.spec.ts with `usage-known`: assert `#usage-5h > *` class order (no render test pins the order) |
| 10 | warn at ≥60%, none below | a | render/usage.spec.ts:591 `mastheadBucketWarn(page, "5h")).toHaveCount(1)`, :594 7d count 0; logic in src/sessions/usage.test.ts:95 |
| 11 | version, no warning: lone text | a | render/connection.spec.ts:126-127 `` `claude ${verified}` `` and `getByRole("img")).toHaveCount(0)` |
| 12 | pre-hello: 'claude unknown' | a | render/connection.spec.ts:196 "claude unknown"; the null row is in features/connectionversion.test.ts:14 |
| 13 | unknown sets the hint title, a version clears it | a | render/connection.spec.ts:203 `toHaveAttribute("title", UNKNOWN_HINT)`, :211 `toHaveAttribute("title", "")` |
| 14 | above: role=img glyph, aria-label = title | a | render/connection.spec.ts:143-152 (glyph by role img and name, title equal, name has no "update") |
| 15 | below: update wording | a | render/connection.spec.ts:104-112 (role img, name and title "…— please update Claude Code") |
| 16 | warning→none leaves no stale glyph | b | render/connection.spec.ts: open `claude-version-above`, then `dashboard.send({type:"claudeCode", …verified})` as :206 already does, and assert img count 0 |
| 17 | switcher: focus pressed | a | e2e/views.spec.ts:152-155 Focus `aria-pressed` "true" |
| 18 | switcher: tiles pressed | a | e2e/views.spec.ts:157-160 Tiles `aria-pressed` "true" |
| 19 | switcher: terminal pressed alone | a | render/global-terminal.spec.ts:14 "from Focus, choosing Terminal presses it alone…", :25 |
| 20 | modelScoped null: unknown, disabled single option | a | render/usage.spec.ts:995-1003 (`unknown`, track 0, select disabled, 1 option, value = pref) |
| 21 | modelScoped undefined (pre-plan payload) | c | → `modelWeekOptions` (below); `undefined` is just a `?? null` row |
| 22 | modelScoped [] | c | → `modelWeekOptions`. No fixture has `modelScoped: []` |
| 23 | selected model present: bar, %, resets | a | e2e/usage-model.spec.ts:74-91 ("61%", select "Fable", warn 1, track 1, resets text and title) |
| 24 | warn at 60 vs 59.9 | a(unit) | src/sessions/usage.test.ts:95 "applies the 'warn' modifier at or above the 60% threshold" (same `buildUsageBucketViewModel`) |
| 25 | pref absent: unknown plus disabled placeholder | a | render/usage.spec.ts:1056-1080 (`toHaveValue(pref)`, option 0 = pref, `toHaveAttribute("disabled", "")`) |
| 26 | .stale plus error title, keeps the last-good bar | a | e2e/usage-model.spec.ts:103-110 (title "unauthorized", "61%", track 1) |
| 27 | clears .stale on an error-free render | a | e2e/usage-model.spec.ts:120 `mastheadModelWeek(page)).not.toHaveClass(/stale/)` |
| 28 | .each(3): error kind verbatim as the title | c | → `modelWeekView` stale/title (only "unauthorized" has E2E, at :103) |
| 29 | onSelectModel fires on change | a | e2e/usage-model.spec.ts:184-185 `selectOption("Opus")` then "20%", with the pref persisted |
| 30 | option-list change, known→unknown, no stale bar | c | → `selectNeedsRebuild` plus `modelWeekOptions` (the bar teardown is #7) |
| 31 | same select node across an unchanged list | a | render/usage.spec.ts:1014-1044 (select tagged, `settleFor(page, 1600)`, `stillTagged).toBe(true)`) |
| 32 | disabled toggles in place, loading→loaded | c | → `selectNeedsRebuild(prev, next) === false` for an unchanged single name |
| 33 | no duplicate bar/num/resets over repeat renders | b | render/usage.spec.ts:1014 (`usage-model`): add a count-of-1 check on the bar, num and resets after the tick |
| 34 | rebuilds the select when the list changes | c | → `selectNeedsRebuild` |
| 35 | listener rewired after a rebuild | a | e2e/usage-model.spec.ts:310 "a model dropped from the list and later restored becomes selectable again via real keyboard input" |
| 36 | placeholder flip, list gains the pref model | a | e2e/usage-model.spec.ts:336 `options.nth(0)).toBeDisabled()` → :362 `.toBeEnabled()` after the refresh |
| 37 | placeholder flip, reverse (list loses the pref) | c | → `selectNeedsRebuild` (no E2E for the reverse direction) |

## mainhead.test.ts (988 lines, 29 entries)

| # | test (short) | bucket | evidence / target |
|---|---|---|---|
| 1 | no-session pass keeps button.rename attached | a | render/rename.spec.ts:29 `mainheadRenameButton(page).click()` and :34 `toHaveText("Alpha")`. Every page load runs the zero-session pass first, as the test's own header says |
| 2 | survives repeated zero-session passes | a | same as #1 |
| 3 | writes the title into the same button after it | a | render/rename.spec.ts:34 |
| 4 | group text in the name span | a | render/groups.spec.ts:776 `toHaveAccessibleName("Alpha")`, :798 `toHaveAccessibleName("no group")` |
| 5 | group control disabled while down, enabled on reconnect | a | e2e/groups.spec.ts:954 `mainheadGroupButton(page)).toBeDisabled()`, :959 `.toBeEnabled()` |
| 6 | group untouched by the no-session pass | b | Not observable: #mainhead is hidden. Candidate to drop |
| 7 | not moved: two repo lines, ↳ hidden, first .sep hidden, no title | a | render/card-location.spec.ts:580 `headerFolderLine(page)).toHaveText(\`${name} /\`)`, :582 no title. The .sep hiding is not asserted directly |
| 8 | moved into a worktree: ↳ shows the bare branch, no title | a | render/card-location.spec.ts:95 `mainheadClaudeAt(page)).toBeVisible()` (moved-to-worktree); e2e/card-location.spec.ts:284 no title |
| 9 | moved to a non-git dir: one basename line | a | e2e/card-location.spec.ts:278 `mainheadClaudeAt(page).locator(".rf")).toHaveText(plain.name)`, :279 `.rb` count 0 |
| 10 | no repo: one folder line; stale .rb removed | b | Static half: render/focus.spec.ts with `bypass-launch` (repo null). The stale-line removal is a transition (E2E only) |
| 11 | +N, N=0: plain text, no spans | a | render/card-location.spec.ts:580-581 (`${name} /`, suffix count 0) |
| 12 | +N, N=2: name and plus spans | a | render/card-location.spec.ts:544 `addedCountSuffix(page)).toHaveText("+2")`; e2e/added-dirs.spec.ts:166 `folderLineEndingInPlus(repo.name, 2)` |
| 13 | same count reuses the spans, writes no text | b | render/card-location.spec.ts with `added-dirs-two`: tag `.rf-name` and `.plus`, `settleFor`, assert the same nodes |
| 14 | count change updates in place | b (E2E) | e2e/added-dirs.spec.ts:235 step (+2→+1): add a node tag. The text is already covered |
| 15 | back to 0 restores plain text | a | e2e/added-dirs.spec.ts:221 `addedCountSuffix(page)).toHaveCount(0)`, :222 `headerFolderLine… \`${repo.name} /\`` |
| 16 | no repo reads `<basename>+N` | b | **Missing scenario**: no fixture has a repo-less launch with added directories |
| 17 | returning to the launch checkout hides ↳ | a | e2e/card-location.spec.ts:229, 252 (card ↳ hidden after the return). The mainhead block is not tagged separately |
| 18 | model slot: 'unknown' or the display name | a(unit) | src/sessions/card.test.ts:831 `mainheadMeta(…model: null).model).toBe("unknown")`, :839 "Sonnet 5"; render/focus.spec.ts:123 |
| 19 | .each(5): effort readout in .model | a | render/focus.spec.ts:88 "sonnet (…)", :104-105 dead with no `.eff`, :121-125 "Opus 4.5 (high)" plus `warn`, :180-181 no brackets and no `.eff` |
| 20 | unchanged pass keeps the text node and .eff | a | e2e/effort-header.spec.ts:388 "the header's effort node survives render ticks and a repeat post of the same level" (`[data-e2e-node="eff"]`) |
| 21 | level change rewrites only the brackets | b (E2E) | e2e/effort-header.spec.ts:83 (the level change to "(low)") plus a node tag |
| 22 | warning clears: only the class flips | b (E2E) | e2e/effort-header.spec.ts:295 (Dismiss) plus a node tag |
| 23 | model change rewrites only the name text | b (E2E) | e2e/card-location.spec.ts:547 (SessionStart with a new model) plus a node tag |
| 24 | stale .eff dropped when the brackets go | a | e2e/effort-header.spec.ts:91 `headerEff(page)).toHaveCount(0)` |
| 25 | strip hidden without a warning, sentence with one | a | render/focus.spec.ts:118 `effortStrip(page)).toHaveCount(0)`, :123 `stripSentence(page)).toBe(clamped("max", "Opus 4.5", "high"))` |
| 26 | strip hides on clear and on the no-session pass | a | e2e/effort-header.spec.ts:308 `effortStrip(page)).toHaveCount(0)` after Dismiss |
| 27 | ended slot only for a dead session | a | render/focus.spec.ts:103 `#mainhead .meta .ended-at")).toBeVisible()` |
| 28 | name button title = full title, incl. 'untitled' | b | render/focus.spec.ts with `focus-header-long` (long title) and `unbound-sessions` (untitled): `toHaveAttribute("title", …)` on the mainhead rename button |
| 29 | no-session pass leaves the meta slots | a | Every Focus render test reads the meta after the startup zero-session pass, e.g. render/card-location.spec.ts:580 |

## tiles.test.ts (451 lines, 24 entries)

| # | test (short) | bucket | evidence / target |
|---|---|---|---|
| 1 | alive plus geometry: cols×rows, 'live' | a | render/tiles-groups.spec.ts:316 `.geo` `/^\d+×\d+$/`, :317 `foot.locator(".marker")).toHaveText("live")` |
| 2 | not alive, null geometry: '', 'stopped' | c | → `tileFooter(alive, geometry)` |
| 3 | not alive, geometry kept: 'stopped' | a | e2e/tiles.spec.ts:336 "The footer marker is alive-driven, not geometry-driven" `tileA.locator(".marker")).toHaveText("stopped")` |
| 4 | alive, null geometry: 'live' | c | → `tileFooter` |
| 5 | .each(3): note glyph class | c | → `tileChromeModel().glyphClass`. Rows 1-2 are shown at render/tiles-groups.spec.ts:299-304 (opacity 1 against <1); the blank-note row is not |
| 6 | glyph cleared when the note is removed | c | Folds into #5's table once the model is stateless |
| 7 | writes title, location, context, state, class | a | render/tiles-groups.spec.ts:313 `.tstate` "idle", :291-292 `.repo .rf/.rb`; render/tiles-review.spec.ts:31 (title in full) |
| 8 | re-derives fresh each call (stale overwritten) | a | e2e/tiles.spec.ts:273 `not.toHaveClass(/s-blocked/)` → :289 `toHaveClass(/s-blocked/)` on a real state change |
| 9 | never touches bodySlot | a | e2e/tiles.spec.ts:349 typing into B's tile after many render passes reaches it (`stub-echo:TYPED-INTO-B`); render/tiles.spec.ts:42 |
| 10 | .each(2): active class | a | render/tiles-groups.spec.ts:471 `toHaveClass(/\bactive\b/)`, :477 `article.tile.active` count 1 |
| 11 | ended: 'ended' state word plus class | c | → `tileChromeModel().stateWord/className`. No recorded fixture puts an ended session in the grid (the ended ones are chips) |
| 12 | group control label | a | render/tiles-groups.spec.ts:312 `/^Charlie ▾$/`, :347 `/^No group ▾$/` |
| 13 | .each(2): maximise label and glyph | a | render/tiles-groups.spec.ts:285 `name: "Maximise"… toHaveText("⤢")`; render/tiles.spec.ts:64 "Back to the grid" (the ⤡ glyph is not asserted) |
| 14 | group control disabled down, enabled on reconnect | a | render/tiles-groups.spec.ts:694 `.ingroup")).toBeDisabled()` (the reconnect half is unasserted) |
| 15 | .each(2): bypass chip shown or hidden | a | render/tiles-groups.spec.ts:291 `.chip-danger")).toHaveText("bypass")`; src/sessions/card.test.ts:443 (bypassChip false) |
| 16 | .each(2): ↳ marker hidden, or shown with text | a | render/tiles-groups.spec.ts:331 `.wh-claude")).toBeVisible()`; the text is `claudeNote`, src/sessions/card.test.ts:800 |
| 17 | marker hidden after the return | a(unit) | src/sessions/card.test.ts:800 `expect(claudeNote(s)).toBe(note)` (null row) |
| 18 | model display name | a | render/tiles-groups.spec.ts:309 `.tl2 .model")).toHaveText(^displayName)` |
| 19 | 'unknown' for a null model | a(unit) | src/sessions/card.test.ts:831 (mainheadMeta, which the tile uses) |
| 20 | .each(6): dot title = state word | a | src/sessions/card.test.ts:84 (state→badge table); e2e/tiles.spec.ts:253 `dot… "title", "started"`, :264 "needs input" |
| 21 | dot title updates every pass | a | e2e/tiles.spec.ts:264 |
| 22 | skips the title write while renaming | b (E2E) | e2e/rename.spec.ts:211 (tile rename): add a status post mid-edit, as :124 does for the mainhead |
| 23 | diff chip text, hover, pressed | a | render/tiles-groups.spec.ts:361 `/View diff ›$/`, :540 `/Close diff ×$/` when open (aria-pressed is not asserted) |
| 24 | diff chip hidden when none | a | render/tiles-groups.spec.ts:321 `foot.locator(".diffbtn")).toBeHidden()` |

## settings.test.ts (324 lines, 18 entries)

| # | test (short) | bucket | evidence / target |
|---|---|---|---|
| 1 | close button closes | a | render/notifications.spec.ts:70-71 `getByRole("button", { name: "Close" }).click()` then `dialog).toBeHidden()` |
| 2 | open() calls showModal only when closed | d | A three-field dialog stand-in for the controller's own guard. Nothing is displayed. (Real showModal on an open dialog throws, so the guard has a reason to exist) |
| 3 | close() is a no-op when closed | d | same as #2 |
| 4 | theme radio → onChooseTheme | a | e2e/theme.spec.ts:106-117 `themeRadio(dialog, "Dark").check()` then `state.prefs.theme).toBe("dark")` |
| 5 | ignores an unchecked radio | c | → `radioChoice` |
| 6 | ignores an unknown theme value | c | → `radioChoice` (`isThemeChoice` itself: src/theme.test.ts:53-65) |
| 7 | rail-activity radio → handler | a | e2e/rail-activity.spec.ts:81-89 `railActivityRadio(dialog, "Your prompt").check()`, and the choice persists |
| 8 | ignores an unknown rail activity | c | → `radioChoice` |
| 9 | .each(2): density radio → onChooseDensity | a | e2e/tiles-controls.spec.ts:453-458 (Space on 3×2 → `gridTiles(page)).toHaveCount(6)`) |
| 10 | ignores unchecked or non-density values | c | → `radioChoice` |
| 11 | setChecked checks theme, rail-activity and density | a | render/theme.spec.ts:52 `themeRadio(dialog, "Follow Claude Code")).toBeChecked()`; render/rail.spec.ts:1320; render/tiles-groups.spec.ts:703 |
| 12 | .each(2): density radio per pref | a | render/tiles-groups.spec.ts:703 (pref value checked), :719 "Settings shows 2×2 checked at the default limit" |
| 13 | unknown theme: every radio unchecked | a(unit) | src/dom.test.ts:20 "unchecks every radio when none match, and returns false" (`checkRadioValue`, the whole of setChecked) |
| 14 | selectTab: panel, aria-selected, tabIndex | a | render/notifications.spec.ts:57-64 (aria-selected true/false, General visible, Notifications hidden). Roving tabIndex is unasserted |
| 15 | selectTab is programmatic (no onChooseTab) | b | Weak. render/notifications.spec.ts:67 could check that a reopen does not rewrite the stored tab. Candidate to drop |
| 16 | tab click selects, focuses, reports | a | render/notifications.spec.ts:67-80 (choice remembered across a reopen, click on General shows it). Focus is unasserted |
| 17 | .each(4): ArrowLeft/Right wrap | c | → `adjacentTab` |
| 18 | ignores other keys and an unknown data-tab | c | → `adjacentTab` key filter plus `isSettingsTab` (already pure) |

## Per-file counts

a(unit) is counted inside a.

| file | test lines | entries | a (of which unit) | b (of which E2E) | c | d |
|---|---|---|---|---|---|---|
| sessions.test.ts | 1233 | 38 | 32 (3) | 5 (3) | 1 | 0 |
| masthead.test.ts | 1111 | 37 | 23 (1) | 6 (1) | 7 | 1 |
| mainhead.test.ts | 988 | 29 | 20 (1) | 9 (4) | 0 | 0 |
| tiles.test.ts | 451 | 24 | 18 (2) | 1 (1) | 5 | 0 |
| settings.test.ts | 324 | 18 | 9 (1) | 1 (0) | 6 | 2 |
| **total** | **4107** | **146** | **102 (8)** | **22 (9)** | **19** | **3** |

## Extractions (c), by source file

**src/render/masthead.ts** (7 tests): masthead #21, 22, 28, 30, 32, 34, 37
- `modelWeekOptions(modelScoped: ModelWindow[] | null | undefined, selected: string): { names: string[]; placeholderNeeded: boolean; hasWindows: boolean; bucket: ModelWindow | null }`. This is the first five lines of `renderUsageModelWeek`. Effort **S**.
- `selectNeedsRebuild(prev: { names: readonly string[]; placeholderNeeded: boolean }, next: same): boolean`. This is the `reuse` line plus `namesEqual`. Effort **S**.
- `modelWeekStale(error: string | null): { stale: boolean; title: string | null }`. Trivial, but it is the table #28 wants. Effort **S**; it could fold into `modelWeekOptions`.
- Home: `src/sessions/usage.ts`, beside `buildUsageBucketViewModel` (render/CLAUDE.md: derivation lives in sessions/). The tests become plain tables in `src/sessions/usage.test.ts`.

**src/render/tiles.ts** (5 tests): tiles #2, 4, 5, 6, 11
- `tileFooter(alive: boolean, geometry: { cols: number; rows: number } | null): { geo: string; marker: "live" | "stopped"; markerClass: string }`. It comes from `renderTileGeometry`. Effort **S**.
- `tileChromeModel(session: Session, ctx: TileChromeContext): { className: string; stateWord: string; glyphClass: string; maxLabel: string; maxGlyph: string }`. It comes from `updateTileChrome`. Effort **S-M** (one function, several writes repointed).
- Home: `src/sessions/card.ts`, beside `tileHeaderTimerText` and `tileFooterAgeText`.

**src/render/sessions.ts** (1 test): sessions #19
- `lastPinnedId(ordered: readonly Session[]): number | null`. It comes from the pinnedLast computation in `reconcileCards`. Effort **S**. Optionally export the existing `cardClassName` with it.

**src/render/settings.ts** (6 tests): settings #5, 6, 8, 10, 17, 18
- `radioChoice<T extends string>(checked: boolean, value: string, guard: (v: unknown) => v is T): T | null`. It replaces the three copies of the change listener. Effort **S**.
- `adjacentTab(index: number, key: string, count: number): number | null`. ArrowLeft/Right wrap; null for any other key. Effort **S**.

Total: **8 functions** (counting `modelWeekStale` separately) in **4 source files**: masthead.ts, tiles.ts, sessions.ts, settings.ts. They cover 19 tests. mainhead.ts needs none, because its logic already lives in `sessions/card.ts` `mainheadMeta` and `sessions/effort.ts`.

## Missing fixture scenarios (daemon-side, internal/server/renderfix_scenarios.go)
1. A session whose **launch** checkout is a linked worktree (`repo.isWorktree: true`). Needed by sessions #32.
2. A repo-less launch with added directories (`repo: null`, `addedDirs` non-empty). Needed by mainhead #16.
3. Not blocking, but missing: an ended session still in the Tiles grid (tiles #11, chosen as c instead), `claudeLocation` with `repo: null` (no fixture has it; e2e covers it), and `modelScoped: []` (masthead #22, chosen as c).

## Things worth knowing
- Most of the logic these files "test" is already pure and unit-tested: `sessions/card.test.ts` (badge words, `claudeNote`, `repoLine`, `mainheadMeta`, `bypassChip`), `sessions/effort.test.ts`, `sessions/usage.test.ts`, `features/connectionversion.test.ts`, `features/connectionhealth.test.ts`, `dom.test.ts`, `theme.test.ts`. The fake-DOM layer mostly re-checks that a value reaches a node.
- sessions #25 and #28 have identical bodies. #28's title ("attention-mode rail") is stale: attention mode is draggable now.
- sessions #6 and #7 test the shim itself (that a detach blurs focus in the fake), not product code.
- sessions #9-11 duplicate `focuskeep.test.ts`, which is itself in the census, so its triager should know that those cases are its own.
- The node-reuse "writes nothing when only X changed" claims (mainhead #13-14 and #20-23, masthead #2-3 and #33) are the only real gap. Render can cover the steady-tick cases (a tag plus `settleFor`). A change-then-check-identity case needs a later frame, so it is E2E, by adding a tag to an existing journey step. No new journeys are needed.
