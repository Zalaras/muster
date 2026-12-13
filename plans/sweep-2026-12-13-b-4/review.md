# Review: sweep-2026-12-13-b-4

**Plan**: sweep-2026-12-13-b-4
**Verdict**: approved
**Cycle**: 2
**Gates**: 0 failed
**Parts**: code, browser | skipped: maintainability
**Part verdicts**: code approved, browser approved

_Merged by orch-state.py merge-review; the verdict is computed from the parts and the gate run, never edited by hand._

## Correctness review

# Correctness review: sweep-2026-12-13-b-4

**Plan**: sweep-2026-12-13-b-4
**Part verdict**: approved
**Cycle**: 2
**Pack**: kb: pack 48832 words (budget 30000)
**Scope**: delta re-review over `git diff 1780ef49..HEAD`. Files changed: `web/index.html`, `web/render/shortcuts.spec.ts`, `web/render/usage.spec.ts`, `web/src/features/rail.ts`, `web/src/render/hovertip.ts`, `web/src/render/sessions.ts`, plus the two logs and the cycle-1 archive.

## Requirements

| Req | Implemented | Tested | Status |
|-----|-------------|--------|--------|
| REQ-1 | Yes. Unchanged by the delta except that the timer now attaches through `createTimerTip()` (`render/sessions.ts:428`), which wraps `createHoverTip`. W2–W4 green | W2, W3, W4 | pass |
| REQ-2 | Yes. `hovertip.ts` `refresh` is unchanged | R1 | pass |
| REQ-3 | Yes. The re-enter guard is still in `attachHover`'s `onEnter` (`if (region !== undefined && open?.anchor === anchor) return;`) | Now held: `usage.spec.ts:289` asserts `toBeVisible({ timeout: 100 })` after the move back. A `MutationObserver` also records any `[role="tooltip"]` removal across both moves and must read 0. Shown red with the guard removed (`render-tests.md` § Fix Attempt 1) | pass (correctness Major 1 resolved) |
| REQ-4 | Yes. `createTimerTip().attach(timer, card)` keeps the model (`timer.getAttribute("aria-description") ?? ""`, re-read on each refresh) and the card as the region. `buildTimerTipPanel` builds the same `.cardtip` / `role="tooltip"` div | R2, scoped E2E `cache-warmth.spec.ts` | pass |
| REQ-5 | Yes (unchanged) | R1 | pass |
| REQ-6 | Yes (unchanged) | through the owner | pass |
| REQ-7 | Yes (unchanged) | W1 | pass |
| REQ-8 | Yes. Both empty lines now wrap the whole sentence in one `<span>`, so `.placeholder`'s flex row (`style.css:828`) has one item and the spaces around the chord stay inline. Browser Major 1 is review-browser's to re-measure | R2 E9 now asserts `innerText` (the rendered text), shown red with the wrapper removed | pass |
| REQ-9 | Yes. The `data-chord="new-session"` spans are still in both lines and `fillChords` still targets them. No JS writes `#main-empty` / `#tiles-empty` content: `focusview.ts:15` and `tiles.ts:497` only toggle `hidden` | R2, W6 | pass |

## Build & Tests

E2E tests: pass (287, scoped to 32 files) · Daemon tests (race): skipped (no `.go` file changed; the whole suite runs at Final Validation) · Web tests: pass (3644, reused from the wave-2 run against this code) · Render tests: pass (681, reused the same way) · Daemon build: pass · Web build: pass (reused) · Lint: pass (go 0 issues; web-lint reused) — all read from $GATES_LOG_DIR (`…-c2`: 35 lines, 0 failed, 3 warn-only; reused lines' counts from `…-c1w2`)

## Acceptance Checks

| ID | Command | Result |
|----|---------|--------|
| R1 | `make web-build && cd web && npm run -s render:lint && npx playwright test -c playwright.render.config.ts render/groups.spec.ts render/notes.spec.ts` | pass (81) |
| R2 | `make web-build && cd web && npx playwright test -c playwright.render.config.ts render/usage.spec.ts render/card-location.spec.ts render/tiles-groups.spec.ts render/shortcuts.spec.ts` | pass (152) |
| W1 | `cd web && npx vitest run src/shortcuts.test.ts src/features/groupscopy.test.ts` | pass (303) |
| W2 | `test ! -e web/src/render/cardtip.ts` | pass |
| W3 | `! rg -n 'createCardTip\|CardTip\b' web/src` | pass (the new names `TimerTip` / `createTimerTip` do not match) |
| W4 | `[ "$(rg -l 'mouseenter' web/src --glob '!*.test.ts')" = "web/src/render/hovertip.ts" ]` | pass |
| W5 | `! rg -n '= "[^"]*[⌘⌥⇧⌃]\|hint: "[^"]*[⌘⌥⇧⌃]' web/src -g '!*.test.ts' -g '!**/src/shortcuts.ts'` | pass |
| W6 | `[ -z "$(rg -n '[⌘⌥⇧⌃]' web/index.html)" ]` | pass |
| W7 | `make web-lint` | pass (same command as the gates' web-lint line, reused) |
| DOC | doc upkeep + Doc Delta vs what shipped | pass. Sweep batch, so the `TODO.md` tick is the loop's. The delta has no `deviation:` line. The new `size:` line is a reason, not a doc claim. Both Doc Delta sentences still hold: the groups popover code is unchanged, and the shortcuts placeholder chords still come from `data-chord` spans. `check-kb` is green |

## Reviewer-Verified Criteria

| ID | Criterion | Result | Evidence |
|----|-----------|--------|----------|
| RV1 | Timer tip panel is the same element (`.cardtip`, `role="tooltip"`, text only), no `style.css` change | pass | `buildTimerTipPanel` (`render/sessions.ts:439-445`) has the same body as the old `buildCardTipPanel`, now module-private. `git diff main..HEAD -- web/src/style.css` is empty |
| RV2 | Owner has no timer-, note- or group-specific name or branch; the region is a parameter | pass | The only `hovertip.ts` change moves `cancelPending` above `close()`, and `close()` now calls it. The timer's model and region now sit in `createTimerTip` in `sessions.ts` |
| RV3 | Breadcrumb kbd from `launch-parent-dir`, `crumbs.ts` imports nothing from `shortcuts.ts` | pass | not touched by the delta |
| RV4 | Chord spans filled in one place; composition root registration-only | pass | not touched by the delta. Still one `fillChords` call |
| RV5 | No kept test only checks that something is gone | pass | The `__tipRemoved === 0` assertion runs while the tip is asserted visible. It pins "the open panel is never removed" (REQ-3 re-enter), which is behaviour, not absent code |

## Hard-Rule Checklist

| # | Rule | Result |
|---|------|--------|
| 1 | Adapter boundary | pass (web-only delta) |
| 2 | Terminal-output state parsing | pass |
| 3 | Blocking hook handler | pass (n/a) |
| 4 | Bare tmux / resize-pane | pass (n/a) |
| 5 | Payload logging | pass |
| 6 | Empty-gauge dishonesty | pass (no gauge path touched) |
| 7 | Identity on `session_id` | pass |
| 8 | Settings trespass | pass |
| 9 | Real `claude` outside canary/probes | pass |

## Delta

| Prior issue (id) | Status | Fix commit | Verified how |
|---|---|---|---|
| correctness Major 1 `[render-tests]` `web/render/usage.spec.ts:pressing-on-the-card…:re-enter-pin-vacuous` | resolved | `f829128a` | Diff read. After the move back to the timer the step now asserts `toBeVisible({ timeout: 100 })`. The default enter rule closes first and remounts only after `POPOVER_DELAY_MS` (350 ms), so the step fails with the guard removed. A `MutationObserver` on `document.body` (subtree) counts removals of a `[role="tooltip"]` node, and the step asserts 0 after a 600 ms settle. That catches a close-and-reopen the locator alone cannot see, and also covers the leave-to-region half. The observer cannot false-trip on a refresh rebuild: `pinClock` fixes `Date`, so the tip's text and key do not change and `refresh` only re-places. Red proof is in `render-tests.md` § Fix Attempt 1: `usage.spec.ts:289 … expect(locator).toBeVisible() failed … element(s) not found`. Line 289 is this test's declaration. Green in R2 (152) |

No `counter:` or `refute:` was carried. The rest of the delta stays within what the issues asked:
- `index.html`: the two wrapper spans (browser Major 1).
- `createTimerTip` / `TimerTip` and the one `cancelPending` (maintainability Minors 1–2, which are the orchestrator's to check in `minor-check.md`).
- The innerText assertions (browser Minor 1).
- The `size:` line (maintainability Minor 3).

None of these changes behaviour beyond its issue: `rail.ts` still refreshes the timer tip in the render pass, and the old `cardTip.close` was never called, so nothing was lost.

## Issues

### Critical

None.

### Major

None.

### Minor

None.

### Notes

1. **[note]** `plans/sweep-2026-12-13-b-4/doc-delta.md`'s diagram paragraph still says the timer tip's panel builder is `buildCardTipPanel` in `render/sessions.ts`. Since `cdecc6fa` the builder is `createTimerTip` (exported) wrapping the private `buildTimerTipPanel`. This is the orchestrator's and doc-reconcile's: `docs/diagrams/web-components.md` names neither symbol today, so nothing shipped is wrong.
2. **[note]** The E9 placeholder test now polls `innerText`, which depends on layout. That is intended, since it is what makes the lost-space defect go red. Whether the rendered line now actually shows the spaces is review-browser's to measure.

## Browser review

# Browser review: sweep-2026-12-13-b-4

**Plan**: sweep-2026-12-13-b-4
**Part verdict**: approved
**Cycle**: 2
**Pack**: kb: pack 12984 words (budget 30000)
**Rig**: `make web-build build` at 03b604d5 (`bin/musterd`). Scratch daemons came from the `web/e2e/helpers/fixtures.ts` `daemon` fixture: a space-bearing `muster e2e-…` data dir, a private `-S` tmux socket inside it, and the stub `claude` from `helpers/daemon.ts`. Driven by a throwaway `web/e2e/zz-review-browser-tmp.spec.ts` in headless Chromium at 1280×860, in the foreground under the gate lock (playwright globalSetup). The spec is deleted and every daemon was torn down by the fixture.

Gates log `/var/folders/8t/36s1xtwj1xjfn1pg_jrwztjw0000gn/T/gates-sweep-2026-12-13-b-4-c2`: 0 failed lines. `e2e` 287 passed, R1 81 passed, R2 152 passed, build green. The app driven here is the one that will ship.

## Delta

| Prior issue | Fix commit | Verified how |
|---|---|---|
| browser Major 1: the Focus and Tiles empty lines lost the spaces around the chord | cdecc6fa (`web/index.html:103`, `:162`: the sentence is wrapped in one `<span>`, so `.placeholder` has one flex item) | Measured in Focus and Tiles, with no data and with the daemon down. `.placeholder` has 1 child. `innerText` is `No sessions yet — ⌥⌘N to launch` / `No sessions yet — New session or ⌥⌘N to launch`. The gap between the last glyph before the chord and the chord is 7.41 px, and between the chord and the next glyph it is 7.39 px. One space in that font is 7.41 px. In cycle 1 both gaps were 0. A screenshot shows `No sessions yet — ⌥⌘N to launch` with its spaces. |

Prior Minor 1 (the E9 guard read textContent) is the orchestrator's, per the delta rules. The guard now polls `innerText` (f829128a).

Surfaces this delta touches (`git diff 1780ef49..HEAD -- web/`): `web/index.html` (both placeholders), `render/sessions.ts` + `features/rail.ts` (the timer tip now goes through `createTimerTip`), and `render/hovertip.ts` (`cancelPending` moved above `close`). The owner change reaches every hover surface, so the timer tip, group popover, note tip and location panel were measured again. Untouched cells (heading kbd, breadcrumb kbd, menu hint, ⌘\ toggle) carry their cycle-1 results and were not re-measured.

## Matrix

Hosts: **focus**, **tiles**, **pop-out** (`/doc.html`). The pop-out hosts none of this plan's surfaces, and the rail is not shown in Tiles. States: **none**, **data**, **down** (the scratch daemon killed through `daemon.kill()`).

| Req | Host | State | Claim | Result | Evidence |
|-----|------|-------|-------|--------|----------|
| REQ-8/9 empty line | focus | none | `#main-empty` renders "No sessions yet — ⌥⌘N to launch" with its spaces | pass | innerText exact. Text 675.2–801.1, chord 808.5–830.7, next text from 838.1: gaps 7.41 / 7.39 against a 7.41 px space. display flex, opacity 1, 1 flex item |
| REQ-8/9 empty line | tiles | none | `#tiles-empty` renders "… New session or ⌥⌘N to launch" with its spaces | pass | innerText exact. Text 469.7–706.6, chord 714.0–736.3, next text from 743.7: gaps 7.41 / 7.39 |
| REQ-8/9 empty line | focus | down | same, while down | pass | same geometry and innerText after 2.5 s down. Banner `musterd unreachable — …` at 0,46–1280,78 |
| REQ-8/9 empty line | tiles | down | same, while down | pass | same geometry and innerText (the box moved to y 110 under the banner) |
| REQ-8/9 empty line | focus/tiles | data | placeholder hidden | carried from cycle 1 (untouched surface) | |
| REQ-8/9 empty line | pop-out | any | — | N/A — the pop-out has no placeholder | |
| REQ-4 timer tip | focus | data | opens about 350 ms after entering, `.cardtip` `role=tooltip`, text = `aria-description` | pass | seen at 282 ms of polling (20 ms steps after a 350 ms timer started on the move). Class `cardtip`, text `cache warm · cold in 60m` = aria. display block, opacity 1. Box 223.8,162.8–393.2,183.8, 4 px under timer bottom 158.8 |
| REQ-3 re-enter | focus | data | timer → card → timer keeps the open panel (same node) | pass | the node tagged `first` was still present at 50 ms off the timer, at 100 ms and 800 ms back on it, and after another 1.2 s |
| REQ-4 leave card | focus | data | leaving the card closes it | pass | count 0 at 300 ms |
| REQ-3/Edge 1 | focus | data | leaving the timer within the delay, still on the card: nothing opens | pass | count 0 at 700 ms |
| REQ-4/Edge 2 press | focus | data | a press closes it and it stays closed over the timer | pass | count 0 at mousedown+100 ms and at mouseup+900 ms |
| REQ-4 refresh text | focus | data | text re-read on refresh | pass | page clock +50 min: tip `cache warm · cold in 10m` = aria |
| REQ-2/Edge 3 timer gone | focus | data | session removed while open: tip closes | pass | card count 0, tooltip count 0 after 1.2 s |
| REQ-4 timer tip | focus | down | opens and holds while down | pass | timer moved to y 176.8 under the banner. Re-hovered there, the tip was open in 4 samples over 2.8 s: `.cardtip`, opacity 1, text `cache warm · cold in 10m` |
| REQ-4 timer tip | tiles / pop-out | any | — | N/A — the rail is Focus-only, and the pop-out has no rail | |
| REQ-5 popover (hover) | focus | data | opens under the header and holds across ticks; leaving closes it | pass | `.pop` 8,153–228,265 under header 0,114–299,149. Held over 4 samples across 4.4 s. Count 0 after the pointer left |
| REQ-5 popover keyboard / follow / members / gone | focus | data | — | carried from cycle 1. The owner change is a function move, and the hover path above runs the same open, refresh and close code | |
| REQ-6 note tip | focus | data | opens on the marker, sits against it, held across a tick | pass | marker 277,203.8–288,214.8, tip 277,218.8–577,288.6, unchanged after 1.2 s |
| REQ-6 location panel | focus | data | `.loc` hover opens `.loc-pop` against the anchor, held across a tick | pass | anchor 517.8,55–746.4,85.4, panel 517.8,89.4–897.8,168.4, opacity 1, unchanged after 1.2 s |
| REQ-6 location panel | focus | down | opens and holds while down (cycle-1 Note 3 left this unmeasured) | pass | panel 517.8,121.4–897.8,200.4 (under the banner), display block, opacity 1, in 3 samples over 1.6 s |
| REQ-6 location panel | tiles | data/down | — | carried from cycle 1 for data. Down was not measured (Note 1) | |
| REQ-9 heading kbd, breadcrumb kbd; REQ-8 menu hint, toggle chord | focus/tiles | none/down | — | carried from cycle 1 (untouched surfaces, all pass) | |
| REQ-1 | all | all | one hover owner | N/A — a code fact (W2–W4 green in the gates log) | |
| §6 daemon-down | focus/tiles | down | daemon-down shown prominently | pass | banner 0,46–1280,78 `musterd unreachable — hook output in open panes is Muster's absence, not session…` |

## Issues

### Critical

### Major

### Minor

### Notes
1. **[note]** I did not measure the Tiles location panel while the daemon is down. Its owner code is the one the Focus panel uses, and the Focus panel held while down.
2. **[note]** The connection banner pushes the rail and mainhead down 32 px while the daemon is down. Any probe that hovers saved coordinates across a kill hovers the wrong element. My first pass did exactly that and read the timer tip as closed. Re-reading the boxes after the kill gave the pass above. No change requested.
