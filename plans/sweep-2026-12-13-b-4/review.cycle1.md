# Review: sweep-2026-12-13-b-4

**Plan**: sweep-2026-12-13-b-4
**Verdict**: needs-changes
**Cycle**: 1
**Gates**: 0 failed
**Parts**: code, browser, maintainability
**Part verdicts**: code needs-changes, browser needs-changes, maintainability approved

_Merged by orch-state.py merge-review; the verdict is computed from the parts and the gate run, never edited by hand._

## Correctness review

# Correctness review: sweep-2026-12-13-b-4

**Plan**: sweep-2026-12-13-b-4
**Part verdict**: needs-changes
**Cycle**: 1
**Pack**: kb: pack 48832 words (budget 30000)

## Requirements

| Req | Implemented | Tested | Status |
|-----|-------------|--------|--------|
| REQ-1 | Yes: `render/cardtip.ts` deleted; the timer attaches through `attachHover(timer, model, card)` (`render/sessions.ts:280-281`); no `mouseenter`/`pointerenter`/`mouseover` listener outside `render/hovertip.ts` | W2, W3, W4 | pass |
| REQ-2 | Yes: `hovertip.ts` `refresh` closes on a null model or no client rects, re-places otherwise, rebuilds only on a changed key | R1 (`groups.spec.ts` focus-popover steps a–c, shown red first) | pass |
| REQ-3 | Yes: an optional `region`; anchor leave only cancels a pending open, region leave/press closes, re-entering an open anchor returns early (`hovertip.ts:75-76`) | Partly: leaving and pressing are held; the re-enter clause is not (correctness Major 1) | fail (coverage) |
| REQ-4 | Yes: 350 ms open, model re-reads `aria-description` on each refresh, `.cardtip` + `role="tooltip"` from `buildCardTipPanel`, card is the region, closes when the timer has no box | R2 (`usage.spec.ts` timer tests), scoped E2E `cache-warmth.spec.ts` | pass |
| REQ-5 | Yes: `rail.ts:216` calls `popover.refresh()` in the render pass; `grouppopover.ts` returns `refresh: tip.refresh` | R1 (steps a, b, c) | pass |
| REQ-6 | Yes: note tip (`rail.ts:217`) and location panel (`focus.ts:314`, `tiles.ts:509`) already call `refresh()` and get the new rules from the owner with no rule of their own; both pass no region | Through the owner, tested once on the group popover (per plan) | pass |
| REQ-7 | Yes: `chordLabel` in `web/src/shortcuts.ts:108` reads `BINDINGS`, modifiers ⌃ ⌥ ⇧ ⌘, then `↑`/`\` or the key or digit character | W1 (8-row `it.each`) | pass |
| REQ-8 | Yes: menu hint `groups.ts:379`, breadcrumb `launch.ts:379`, heading and both empty lines via `data-chord`; `rg '[⌘⌥⇧⌃]'` over `web/src` and `web/index.html` leaves only comments, `shortcuts.ts`'s own glyphs and the out-of-scope terminal ⌘-click hint | W5, W6, R1 menu pin, R2 guards | pass |
| REQ-9 | Yes: three `data-chord="new-session"` spans (the heading keeps `class="kbd"` and `aria-hidden`); `fillChords(document, chordLabel)` runs once in `initShortcuts`; `renderCrumbs` takes `kbdText` | R2 guards (`shortcuts.spec.ts`), W6 | pass |

## Build & Tests

E2E tests: pass (287, scoped to 32 files) · Daemon tests (race): skipped (no `.go` file changed; the full suite runs at Final Validation) · Web tests: pass (3644) · Render tests: pass (681) · Daemon build: pass · Web build: pass · Lint: pass (go and web) — all read from $GATES_LOG_DIR (35 lines, 0 failed, 3 warn-only)

## Acceptance Checks

| ID | Command | Result |
|----|---------|--------|
| R1 | `make web-build && … render/groups.spec.ts render/notes.spec.ts` | pass (81) |
| R2 | `make web-build && … render/usage.spec.ts render/card-location.spec.ts render/tiles-groups.spec.ts render/shortcuts.spec.ts` | pass (152) |
| W1 | `cd web && npx vitest run src/shortcuts.test.ts src/features/groupscopy.test.ts` | pass (303) |
| W2 | `test ! -e web/src/render/cardtip.ts` | pass |
| W3 | `! rg -n 'createCardTip\|CardTip\b' web/src` | pass |
| W4 | `[ "$(rg -l 'mouseenter' web/src --glob '!*.test.ts')" = "web/src/render/hovertip.ts" ]` | pass |
| W5 | `! rg -n '= "[^"]*[⌘⌥⇧⌃]\|hint: "[^"]*[⌘⌥⇧⌃]' web/src …` | pass |
| W6 | `[ -z "$(rg -n '[⌘⌥⇧⌃]' web/index.html)" ]` | pass |
| W7 | `make web-lint` | pass (deduped to the gates' web-lint line) |
| DOC | doc upkeep + Doc Delta vs what shipped | pass. Sweep batch, so its `TODO.md` tick is the loop's on `main`. No `deviation:` lines, so no ADR is owed. The rail `web:` list dropped `cardtip*.ts` and the shortcuts list gained `chords*.ts`; `check-kb` is green. Both Doc Delta sentences (groups, shortcuts) hold against the code. The impl log's one `doc-delta:` line covers ownership entries only and is handled in `doc-delta.md`. |

## Reviewer-Verified Criteria

| ID | Criterion | Result | Evidence |
|----|-----------|--------|----------|
| RV1 | Timer tip panel is the same element (`.cardtip`, `role="tooltip"`, text only), no `style.css` change | pass | `buildCardTipPanel` (`render/sessions.ts:422-428`) builds the same div the deleted `buildPanel` built; `style.css` is not in `git diff main..HEAD` |
| RV2 | Owner has no timer/note/group-specific name or branch; the region is a parameter | pass | `hovertip.ts` branches only on `region !== undefined`; each model and builder stays in `sessions.ts`, `notes.ts`, `grouppopover.ts` and `locationpanel.ts` |
| RV3 | Breadcrumb kbd is `chordLabel("launch-parent-dir")` passed by launch; `crumbs.ts` imports nothing from `shortcuts.ts` | pass | `launch.ts:375-380`; `crumbs.ts` has no import lines |
| RV4 | Chord spans filled in one place; composition root stays registration-only | pass | the only `fillChords` call is `features/shortcuts.ts:24`; `main.ts` is unchanged |
| RV5 | No kept test only checks that something is gone | pass | groups step (c) asserts REQ-5's close-when-gone behaviour right after the popover was shown present. The `""` rows of W1 pin `chordLabel`'s unbound-action return. Neither checks that removed code is absent. |

## Hard-Rule Checklist

| # | Rule | Result |
|---|------|--------|
| 1 | Adapter boundary | pass (web-only diff) |
| 2 | Terminal-output state parsing | pass |
| 3 | Blocking hook handler | pass (n/a) |
| 4 | Bare tmux / resize-pane | pass (n/a) |
| 5 | Payload logging | pass |
| 6 | Empty-gauge dishonesty | pass (no gauge path touched) |
| 7 | Identity on `session_id` | pass |
| 8 | Settings trespass | pass |
| 9 | Real `claude` outside canary/probes | pass |

## Issues

### Critical

None.

### Major

1. **[render-tests]** The re-enter pin added to `web/render/usage.spec.ts` ("pressing on the card closes the open cache panel…", lines 306-316) cannot fail when the clause it claims to pin is broken. The plan sets this step to pin REQ-3's re-enter clause, "the panel is visible at once … never closed and reopened after the delay". Remove the guard at `hovertip.ts:76` (`if (region !== undefined && open?.anchor === anchor) return;`) and the owner's default enter rule runs instead: `close()` removes the panel, and a new one mounts 350 ms later. The page clock runs in real time: `clock.install` then `setFixedTime` fixes `Date` but keeps timers running, which is why the preceding `toBeVisible({ timeout: 1000 })` opens at all. So the step's `await expect(tip).toBeVisible()` retries under the config's 15 s expect timeout and passes once the reopened panel appears, and `settleFor(page, 100)` plus a second `toBeVisible()` also pass. `cardTip(page)` is `getByRole("tooltip")`, so the new panel matches the same locator. The step pins only "leaving the anchor for the region does not close". That half is real: the first `toBeVisible()` after the move to the card corner fails under the default leave rule. The re-enter half the plan names stays unheld, which is exactly the case kb:lesson/rehomed-guard-claim-shown-red-first describes. The fix must make the step go red with the `:76` guard removed, and the log must show that red. Two ways to do it: assert visibility right after the move back with a timeout well under `POPOVER_DELAY_MS` (e.g. `toBeVisible({ timeout: 100 })`), or record any removal of the `[role="tooltip"]` node between the two moves (e.g. a `MutationObserver` flag) and assert there was none.
   id: web/render/usage.spec.ts:pressing-on-the-card…:re-enter-pin-vacuous | confidence: 85

### Minor

None.

### Notes

1. **[note]** The timer tip's text changes every second while it counts down, so the owner's "rebuild only on a changed model" removes and re-appends the `.cardtip` node about once a second. The deleted copy updated `textContent` in place. REQ-2 asks for exactly this, and the cache-warmth E2E (stays open, counts down) is green. Observed behaviour belongs to review-browser.
2. **[note]** In R1 step (b), `panel.y - (head.y + head.height) <= 8` bounds the placement from one side only, so a flipped-above placement would also pass. It was shown red (57.6 px) against the real defect, which is what the plan asked for.
3. **[note]** The orchestrator's dead-reference rewording touched the Context paragraph of the accepted `docs/adr/process-extraction-moves-every-copy.md`, not its Decision. That is a docs matter, recorded in `doc-delta.md`, and not an agent finding.

## Browser review

# Browser review: sweep-2026-12-13-b-4

**Plan**: sweep-2026-12-13-b-4
**Part verdict**: needs-changes
**Cycle**: 1
**Pack**: kb: pack 12984 words (budget 30000)
**Rig**: `make web-build build` at c038449c (`bin/musterd` v0.37.2-44-gc038449c-dirty). Scratch daemons came from `web/e2e/helpers/fixtures.ts`: the `daemon` fixture, a space-bearing `muster e2e-…` data dir, a private `-S` tmux socket inside it, and the shared stub `claude` from `helpers/daemon.ts`. Driven by throwaway `web/e2e/zz-review-browser-tmp*.spec.ts` in headless Chromium at 1280×860, foreground, under the gate lock. Specs deleted afterwards, and every scratch daemon was killed and torn down.

Gates log `/var/folders/8t/36s1xtwj1xjfn1pg_jrwztjw0000gn/T/gates-sweep-2026-12-13-b-4-c1`: 0 failed lines. `e2e` 287 passed, R1 81 passed, R2 152 passed, `web-build` green. The app driven here is the one that will ship.

## Matrix

Hosts: **focus** (rail + mainhead), **tiles**, **pop-out** (`/doc.html`). The pop-out hosts the reader and the note window, and none of this plan's surfaces, so its cells are N/A for that reason. The rail is not shown in Tiles, so the timer tip, group popover, note marker tip and rail menu are N/A there. States: **none** (no sessions), **data**, **down** (scratch daemon SIGTERMed through `daemon.kill()`).

| Req | Host | State | Claim | Result | Evidence |
|-----|------|-------|-------|--------|----------|
| REQ-8/9 empty line | focus | none | `#main-empty` shows "No sessions yet — ⌥⌘N to launch" unchanged | **FAIL** | textContent is right, but the rendered line is `No sessions yet —⌥⌘Nto launch`. Range rects: text 682.6–808.5, span 808.5–830.7, text 830.7–897.4, so no gap on either side (a space is 7.4 px). Screenshot confirms (Major 1) |
| REQ-8/9 empty line | tiles | none | `#tiles-empty` shows "… New session or ⌥⌘N to launch" unchanged | **FAIL** | rendered `… New session or⌥⌘Nto launch`. Rects: 477.1–714 / 714–736.3 / 736.3–802.9, no gaps (Major 1) |
| REQ-8/9 empty line | focus/tiles | data | placeholder hidden | pass | not shown once sessions exist; tiles placeholder back after the last tile was removed, chord still `⌥⌘N` |
| REQ-8/9 empty line | focus/tiles | down | chord still filled | pass (same spacing FAIL) | down: `#main-empty` display flex, visible, span `⌥⌘N`; tiles same |
| REQ-9 heading kbd | focus | none | launch heading kbd `⌥⌘N`, `.kbd`, `aria-hidden` | pass | box 953,113–983,128, opacity 1, display block, attrs `["true","new-session","kbd"]` |
| REQ-9 heading kbd | tiles | none | same | pass | opened from Tiles with ⌥⌘N, kbd `⌥⌘N` at the same box |
| REQ-9 heading kbd | focus | down | same | pass | dialog opens while down, kbd `⌥⌘N` (953,102–983,117) |
| REQ-9 breadcrumb kbd | focus/tiles (dialog) | none | crumb kbd `⌘↑`, inside the crumbs nav | pass | kbd 963,155–987,170 inside nav 481,145–999,180 inside dialog 280,96–1000,764, `aria-hidden="true"` |
| REQ-9 breadcrumb kbd | dialog | none | operable: pressing the shown chord goes to the parent | pass | `Meta+ArrowUp` dropped the `browse-root` crumb, kbd still `⌘↑` after re-render |
| REQ-8 menu hint | focus | none | rail ⋯ New group… shows `⌥⌘G` | pass | `.k` text `⌥⌘G`, 405,119–440,130 inside the item 264,111–452,138, opacity 1 |
| REQ-8 menu hint | focus | none | operable: the shown chord does what the item does | pass | ⌥⌘G focused `INPUT[aria-label="Group name"]` |
| REQ-8 toggle chord | focus↔tiles | none | ⌘\ (`toggle-view`) still switches views | pass | Tiles placeholder shown after `Meta+Backslash`, and back again |
| REQ-8/9 menu, crumb | tiles / pop-out | any | — | N/A — the rail menu is Focus-only; the pop-out has no chord surface | |
| REQ-4 timer tip | focus | data | opens about 350 ms after the timer is entered, `.cardtip` `role=tooltip`, text = `aria-description` | pass | visible after 328 ms of polling; class `cardtip`, role `tooltip`, text `cache warm · cold in 60m` = aria; display block, opacity 1 |
| REQ-3/Edge 1 | focus | data | pointer leaves the timer within the delay but stays on the card: nothing opens | pass | tooltip count 0, 700 ms later |
| REQ-3 re-enter | focus | data | timer → elsewhere on the card → timer: open panel kept, same element | pass | tagged node still present at 50 ms off the timer, and 100 ms and 700 ms back on it (tag `first` every time) |
| REQ-4 follow | focus | data | card above grows under a still pointer: tip follows the timer | pass | timer moved 264→296. Tip 314–335 sits 4 px under timer bottom 310, same node |
| REQ-4 refresh text | focus | data | text re-read on refresh | pass | page clock +50 min: tip `cache warm · cold in 10m` = aria |
| REQ-4/Edge 2 press | focus | data | press on the card closes it, and it stays closed with the pointer still on the timer | pass | count 0 at mousedown+100 ms and at mouseup+900 ms |
| REQ-4 leave card | focus | data | leaving the card closes it | pass | count 0 |
| REQ-2/Edge 3 timer gone | focus | data | session removed while the tip is open: tip closes | pass | card count 0, tooltip count 0 after 1.2 s |
| REQ-4 timer tip | focus | down | still opens, settled | pass | tip open and held for 2.4 s while down (4 samples), timer laid out and hovered |
| REQ-5 popover (keyboard) | focus | data | Tab reaches the caret, popover opens against the header | pass | caret reached by real Tab presses. Popover 8,309–228,437 is 4 px under header 0,270–299,305, inside the rail width (0–299) |
| REQ-5 keeps focus | focus | data | caret keeps focus and popover stays across a render tick | pass | after 1.2 s: caret === activeElement, popover count 1 (node rebuilt, see Note 1) |
| REQ-5 current members | focus | data | a member's state change shows in the open popover | pass | rows `[needs_input rb-gm-one, idle rb-gm-two]` = `/api/state` oracle `[needs_input, idle]` |
| REQ-5 follows header | focus | data | rail above grows: popover follows header | pass | header 270→301. Popover 309→340 (4 px gap kept), caret still focused |
| REQ-5/Edge 3 header gone | focus | data | group deleted: popover closes | pass | header count 0, tooltip count 0 |
| REQ-5 popover (hover) | focus | data | hover opens it, holds across ticks, leave closes | pass | 8,153–228,236 under header 0,114–299,149. Held for 4 samples over 4.4 s with the header `:hover`. Gone after the pointer left |
| REQ-5 popover | focus | down | opens on hover and stays while hovered | FAIL (not this plan's) | opens, then closes within about 1–2 s with the header stable (same node, laid out, `:hover`). See Note 2 |
| REQ-6 note tip | focus | data | opens on the marker, sits against it, held across ticks | pass | marker 277,167–288,178, tip 277,182–577,252, unchanged after 1.2 s |
| REQ-6 note tip | focus | data | rebuilt on a model change | pass | note PUT while open: tip text became `Changed note` |
| REQ-6/Edge 3 note tip gone | focus | data | note cleared (marker hidden): tip closes | pass | tooltip count 0 |
| REQ-6 note tip | focus | data | follows the marker when a card above moves | N/A — the plan drops this step: a slide takes the marker out from under the pointer and closes the tip by the anchor rule | |
| REQ-6 location panel | focus | data | `.loc` hover opens `.loc-pop` against the anchor, held across ticks | pass | anchor 524,55–753,85, panel 524,89–904,168 inside main 300,46–1280,860, unchanged after 1.2 s, opacity 1 |
| REQ-6/Edge 3 location panel | focus | data | focused session removed: panel closes | pass | count 0 |
| REQ-6 location panel | tiles | data | tile `.wh` hover opens it against the anchor, held across ticks | pass | anchor 150,88–360,101, panel 150,105–530,184 inside tile 1,79–1279,859, unchanged after 1.2 s |
| REQ-6/Edge 3 location panel | tiles | data | tile removed: panel closes | pass | tiles 0, panel count 0 |
| REQ-6 location panel | focus/tiles | down | — | not measured: no session existed in the down phase of that test (see Note 3) | |
| REQ-1 | all | all | one hover owner | N/A — a code fact (W2–W4 are green in the gates log). The observable half is the rows above | |
| §6 daemon-down | focus/tiles | down | daemon-down shown prominently | pass | banner 0,46–1280,78 `musterd unreachable — hook output in open panes is Muster's absence…`, status title `musterd unreachable — reconnecting…` |
| Edge 7 | focus/tiles | none | settled placeholder text has its chord | pass | read after 1.2 s: span `⌥⌘N` (spacing as Major 1) |

## Issues

### Critical

### Major
1. **[web-impl]** The Focus and Tiles empty lines lose the spaces around the chord. `.placeholder` is `display: flex` (`web/src/style.css:828`). `web/index.html:103` and `:162` now put a `<span data-chord>` among the text, which makes three flex items. The trailing and leading spaces at each item's edge then collapse. The page renders `No sessions yet —⌥⌘Nto launch` and `No sessions yet — New session or⌥⌘Nto launch`, which breaks REQ-8's "unchanged, character for character". Measured: the text Range ends exactly where the span begins (808.5 / 714.0) and the span ends where the next text begins (830.7 / 736.3), against a 7.4 px space. A fix must make the rendered placeholder line show a space on both sides of the chord again in both views, for example by keeping the sentence one flex item (wrap the whole sentence in one inline element).
   id: web/index.html:#main-empty,#tiles-empty [data-chord]:rendered-text-unchanged | confidence: 95

### Minor
1. **[e2e-specs]** `web/render/shortcuts.spec.ts` "the Focus and Tiles empty placeholders name the new Opt+Cmd+N chord (E9)" (render-tests' file) asserts `toHaveText(...)`, which reads textContent. It passed (R2 green) on the collapsed rendering in Major 1, so it could not have failed for this defect. The guard should assert the rendered text, `innerText` or the gap between the chord and its neighbours, so a lost space goes red.
   id: web/render/shortcuts.spec.ts:E9-placeholders:rendered-not-textContent | confidence: 85

### Notes
1. **[note]** With refresh now wired, the open group popover's node is replaced on every render tick. Its model carries the members' running timers (`00:00` → `00:01`), so `tipAction` reads a change each second. It stays open, keeps caret focus and shows nothing broken. This is observation only: before this change those timers were frozen.
2. **[note]** outside the delta: while the daemon is down, a hovered group popover closes within about 1–2 s even though the header is the same laid-out node under the pointer. The timer tip stays open in the same state. The source is the existing `app.on("status", () => popover.close())` in `web/src/features/rail.ts:169` (unchanged by this branch), which fires on each reconnect attempt. Not a plan requirement and not a §6 violation.
3. **[note]** The location panel (Focus and Tiles) was not measured in the daemon-down state: that test removed every session before the kill. The owner's code path is the one the timer tip used, and the timer tip held open while down.
4. **[note]** The timer tip panel (`.cardtip`, 224–393 px) extends past the rail's right edge (299) over the main slot. It is appended to `document.body`, as before this change, and has no chrome to collide with. No change requested.

## Maintainability review

# Maintainability review: sweep-2026-12-13-b-4

**Plan**: sweep-2026-12-13-b-4
**Part verdict**: approved
**Cycle**: 1
**Pack**: kb: pack 22529 words (budget 30000)
**Scope**: 13 files from `git diff main...HEAD -- cmd internal web/src ':!*_test.go' ':!*.test.ts'` (`web/index.html` opened alongside for the `data-chord` spans)

## Files

| File | Siblings opened | design: line | Size warnings | Result |
|------|-----------------|--------------|---------------|--------|
| web/src/render/hovertip.ts | grouppopover.ts, notes.ts, anchored.ts, popover.ts | yes (close region) | none | Minor 2 |
| web/src/render/cardtip.ts (deleted) | hovertip.ts, notes.ts, grouppopover.ts | yes (owner merged) | none | pass — `rg "mouseenter\|POPOVER_DELAY_MS\|setTimeout\(.*show"` over `web/src` now hits `hovertip.ts` only |
| web/src/render/sessions.ts | notes.ts, grouppopover.ts, hovertip.ts | yes (builder beside attach site) | none (428 lines) | Minor 1 |
| web/src/features/rail.ts | groups.ts, focus.ts | covered by the sessions.ts line | none | Minor 1 |
| web/src/render/grouppopover.ts | notes.ts, hovertip.ts | none needed (exposes the owner's `refresh`) | none | pass |
| web/src/render/CLAUDE.md | — | n/a | n/a | note 2 |
| web/src/shortcuts.ts | features/shortcuts.ts, features/launch.ts | yes (`chordLabel` takes a string) | none | note 1 |
| web/src/render/chords.ts (new) | crumbs.ts, options.ts, warmth.ts | yes (label function as parameter) | none | pass |
| web/src/features/shortcuts.ts | launch.ts, views.ts, focus.ts | yes | none | pass |
| web/src/features/groupscopy.ts | groups.ts, groupsdialogs.ts | yes | none | pass |
| web/src/features/groups.ts | groupscopy.ts, groupsselect.ts | yes | filelen 533 (main 532), no reason | Minor 3 |
| web/src/render/crumbs.ts | launch.ts, chords.ts | yes (kbd text a parameter) | none | pass |
| web/src/features/launch.ts | launchcrumbs.ts, launchgroup.ts | yes | filelen 890 (main 884), no reason | Minor 3 |

Reuse check for the new chord helpers (question 8, reverse): `rg -n "[⌘⌥⌃⇧]" web/src web/index.html --glob '!*.test.ts'` outside comments now hits only `web/src/shortcuts.ts:112-115` (the label builder itself) and `web/src/terminal/links.ts:54` (`⌘-click to open …`, a modifier-click hint, not a bound chord). Every displayed chord — the three `index.html` spans, the rail menu hint, the crumbs kbd — now reads the binding table. No copy left behind.

## Issues

### Critical

### Major

### Minor
1. **[web-impl]** The rail card's timer tip is shaped unlike its two siblings beside it. `web/src/features/rail.ts:65-66` builds the note hover through `createNoteMarkerHover(...)` (`render/notes.ts:68`, narrow `NoteMarkerHover` with `attach(marker, id)`) and, on the line above, the timer tip as a bare `createHoverTip(buildCardTipPanel)`. `web/src/render/sessions.ts:48-49` likewise gives `noteHover?: NoteMarkerHover` beside `cardTip?: HoverTip<string>` (the owner's raw interface, exposing `show`/`attachHover`/`refresh`/`close`). At `sessions.ts:281-282` the note marker attaches with `noteHover?.attach(marker, session.id)`, while the timer tip's model (`timer.getAttribute("aria-description") ?? ""`) and its close region (`card`) are written out at the call site. `render/grouppopover.ts:76` (`createGroupPopover`) wraps the owner the same way `notes.ts` does. The design line gives `notes.ts` as its precedent, but `notes.ts` wraps the controller as well as keeping the builder nearby, so the stated reason does not cover this divergence (`docs/conventions.md` § Design, "Match the siblings"). A fix must make one of these true: the timer tip is built by one named create function that returns a narrow interface owning its model and region, as the note and group tips are, so `CardOptions` and `rail.ts` stop handling `HoverTip<string>` directly; or the `design:` line gives a reason for the difference that the code supports.
   id: web/src/render/sessions.ts:cardTip:raw owner unlike siblings | confidence: 75
2. **[web-impl]** `web/src/render/hovertip.ts:30-31` (inside `close()`) and `:66-67` (the new `cancelPending()`) are the same two lines, `if (timer !== null) clearTimeout(timer); timer = null;`. The change added the helper but left the first copy in place (`docs/conventions.md` § Design, "An extraction moves every copy"). A fix must make `cancelPending` the only place the pending timer is cleared.
   id: web/src/render/hovertip.ts:cancelPending:duplicated timer cancel | confidence: 92
3. **[web-impl]** Two files this branch touches are over the file-length threshold, and Decisions gives no reason for either. The gates' `21-size.log` shows `WARN web/src/features/groups.ts:1: file is 533 lines (threshold 500)` and `WARN web/src/features/launch.ts:1: file is 890 lines (threshold 500)`. Both were already over on `main` (532 and 884 lines). `web-implementation.md` § Decisions says only "No size warning added by this change", which reports a measurement and gives no reason (`docs/conventions.md` § Design, "Size is read, not obeyed": "Exceeding one is fine with a reason in Decisions"). A fix must make true: each file has a reason in Decisions that the code supports, or a real restructure. A split that only silences the warning does not count (kb:adr/process-size-linters-warn-never-fail).
   id: web/src/features/launch.ts:file:filelen without reason | confidence: 85

### Notes
1. **[note]** `chordLabel(actionType: string)` (`web/src/shortcuts.ts:108`) accepts any string and returns `""` when nothing matches. The design line gives the reason: the page's `data-chord` values need no cast. That reason covers `fillChords` only. The two TypeScript call sites, `features/groups.ts:379` (`"new-group"`) and `features/launch.ts:379` (`"launch-parent-dir"`), could be typed against `ShortcutAction["type"]`. As written, renaming an action type would silently blank those labels and the compiler would not flag it. Also, `chordLabel("focus-nth")` returns the first digit binding (`⌥⌘1`).
2. **[note]** For review-work / doc-reconcile: the Owns line in `web/src/render/CLAUDE.md` correctly drops `cardtip.ts`, but it does not name the new `render/chords.ts`.
