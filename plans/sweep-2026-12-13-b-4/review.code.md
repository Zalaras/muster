# Correctness review: sweep-2026-12-13-b-4

**Plan**: sweep-2026-12-13-b-4
**Verdict**: approved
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
