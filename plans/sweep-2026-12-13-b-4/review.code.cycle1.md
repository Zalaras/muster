# Correctness review: sweep-2026-12-13-b-4

**Plan**: sweep-2026-12-13-b-4
**Verdict**: needs-changes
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
