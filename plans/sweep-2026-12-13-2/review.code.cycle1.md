# Correctness review: sweep-2026-12-13-2

**Plan**: sweep-2026-12-13-2
**Verdict**: needs-changes
**Cycle**: 1
**Pack**: kb: pack 52510 words (budget 30000)

## Requirements

| Req | Implemented | Tested | Status |
|-----|-------------|--------|--------|
| REQ-1 | Yes. All seven fake-DOM files deleted whole. No remaining `*.test.ts` builds a stand-in for those modules: only `vi.mock`s of `render/actionerror` and `render/dead` in untouched `features/` tests remain | W1 census grep empty (24-W1.log) | pass |
| REQ-2 | Yes. `modelWeekOptions`, `selectNeedsRebuild` and `modelWeekStale` are in `sessions/usage.ts`; `restartImpactText` is in `features/updateview.ts`. `renderUsageModelWeek` calls them and `initRestartConfirm().open` writes the text | W2 tables: usage.test.ts (5+8+5 rows), updateview.test.ts (6 rows) | pass |
| REQ-3 | Yes. Every **b** row has a browser home or a cited deletion (open-twice). One home cannot fail, see Major 1 | R1, E1 | pass, but see Major 1 |
| REQ-4 | Already true in production (`render/update.ts` toggles section `aria-busy` from `vm.busy`). No impl change was needed (answer 4) | E1: `e2e/update.spec.ts:181` (`aria-busy="true"` after `Downloading`) and `:187` (gone after `Updated to`, i.e. after `release()`) | pass |
| REQ-5 | n/a (tests only) | `render/usage.spec.ts` connection-word MutationObserver (`usage-known`); `unbound-sessions` tagged `.num` with no `.bar`; `usage-model` one bar/num/resets; `e2e/masthead-indicators.spec.ts` pending→down: same word node, 0 word mutations, observer liveness ≥2 host writes | pass |

## Build & Tests

E2E tests: pass (151, scoped to 22 files) · Daemon tests (race): not touched by this plan, build 01 and lint 02 clean · Web tests: pass (3725 in 131 files) · Daemon build: pass · Web build: pass · Lint: pass (golangci 0 issues, web-lint/unit-lint clean, render-lint clean, e2e-lint clean, contrast 0 failures, kb check 0 problems). All read from $GATES_LOG_DIR, which has 0 failed lines.

## Acceptance Checks

| ID | Command | Result |
|----|---------|--------|
| W1 | `cd web && ! (sh scripts/unit-lint.sh --census \| grep -E 'WARN  src/render/(masthead\|update\|banner\|issue\|context\|actionerror\|dead)\.test\.ts')` | pass (24-W1.log, no output) |
| W2 | `cd web && npx vitest run src/render/ src/sessions/usage.test.ts src/features/updateview.test.ts` | pass (25-W2.log: 17 files, 374 tests) |
| W3 | `make web-lint` | pass (07-web-lint.log, `unit-lint: clean`) |
| R1 | `make web-build && … render:lint && npx playwright test -c playwright.render.config.ts render/{usage,connection,update,actions}.spec.ts` | pass (30-R1.log, 42 passed) |
| E1 | `make e2e SPECS='e2e/masthead-indicators.spec.ts e2e/update.spec.ts'` | pass (31-E1.log, 23 passed) |
| DOC | doc upkeep + Doc Delta vs what shipped | pass. This is a sweep batch, so the `TODO.md` tick is the loop's. No log has a `deviation:` or `doc-delta:` line. `kb ls --status proposed` is empty for usage and update. "No doc change" is true: no behaviour changed and no module moved directory |

## Reviewer-Verified Criteria

| ID | Criterion | Result | Evidence |
|----|-----------|--------|----------|
| RV1 | Each deleted **a** row's covering assertion is still present; each **a†**/**d**/unreachable deletion cites a production path or duplicate test in the log | pass | Spot-checked the web-tests log's citations: masthead-indicators :258/:268/:300; update.spec aria-busy :955/:962 (drifted +3); groups-select :209/:479/:489; issue-capture :481/:485; effort-header :652-653; usage-model :74-76/:103-105/:120/:184-185/:336/:362; resilience :47-48/:94; sessions :451; gauges :301/:500; rail :1032; focus :875; usage.spec :1084/:1125; connection.spec :216/:223/:231 (drifted); views.spec aria-pressed :154-164. **a†**/**d**: index.html:52 always has `.update-dot` and :54 always has `.sr-only`; `notice.test.ts` :23/:31/:44/:53/:61 match the five dead a† rows; open-twice cites the guard plus a measured Chromium no-op (test-specs.md Notes) |
| RV2 | The extractions change no displayed string and no DOM write order; the select rebuilds in the same cases; restart body unchanged | pass | Diff read: `selectNeedsRebuild` ≡ `!(namesEqual && placeholderNeeded equal)`. `modelWeekOptions` is line-for-line the removed inline block, with `?? null` kept. `modelWeekStale("")` still sets stale with title `""`, as before. `restartImpactText` is the removed `renderRestartImpact` string, verbatim. `open` still writes the body and then calls `showModal` |

## Hard-Rule Checklist

| # | Rule | Result |
|---|------|--------|
| 1 | Adapter boundary | pass (web only, no Claude Code format knowledge touched) |
| 2 | Terminal-output state parsing | pass |
| 3 | Blocking hook handler | pass (n/a) |
| 4 | Bare tmux / resize-pane | pass (n/a) |
| 5 | Payload logging | pass |
| 6 | Empty-gauge dishonesty | pass. The null bucket still renders "unknown", now also pinned across ticks for `unbound-sessions` |
| 7 | Identity on `session_id` | pass (n/a) |
| 8 | Settings trespass | pass |
| 9 | Real `claude` outside canary/probes | pass |

## Issues

### Critical

None.

### Major

1. **[e2e-specs]** The deleted update.test.ts row "renderSettingsBadge: removes aria-label/data-update, hides dot" (triage **b**) now has a home that cannot fail. The new lines at `web/render/update.spec.ts:48-49` (`settingsButton` `not.toHaveAttribute("aria-label")` / `("data-update")`) run on the `empty` dev-install scenario. That scenario never badges, and `web/index.html:52` gives `#settings-button` neither attribute. So the assertion still passes if `renderSettingsBadge`'s `else` branch (`removeAttribute("aria-label")`, `delete dataset.update`) is deleted. The triage row itself says the removal is the uncovered claim. The only badged→unbadged transition in the suite is `e2e/update.spec.ts:155-157` (unchecking the toggle hides the dot), and it asserts only the dot. A fix must make one browser assertion fail when the removal branch is gone: at that step, after `settingsBadgeDot(page)).toBeHidden()`, check that the Settings button carries no `aria-label` and no `data-update`. The render lines can stay as the steady-state claim.
   id: web/render/update.spec.ts:a dev build shows the not-checked readout:badge removal never exercised | confidence: 85

### Minor

1. **[render-tests]** `web/render/actions.spec.ts:76-94` adds two requests (a failed End, then a failed Remove) to the test titled "Cancel and Escape close both End and Remove dialogs without sending any request". The test now sends requests, so its title states something false about its body. A fix must make the title true of the body. One way is to name the action-error replacement in the title. Another is to make it a step whose wording does not contradict "without sending any request".
   id: web/render/actions.spec.ts:Cancel and Escape close both End and Remove dialogs:title contradicts body | confidence: 80

### Notes

1. **[note]** web-impl did not do what the plan's Affected Files said for `render/update.ts` ("`renderRestartImpact` writes `restartImpactText(impact)`"). It removed `renderRestartImpact`, changed `RestartConfirmController.open` to take the body text, and computes the text in `features/update.ts`, which the plan does not list. The log records this as a `design:` line (layering: render/ gains no features/ import). Observable behaviour is identical (RV2), so no ADR is owed. Whether the shape is right is review-maintainability's to judge.
2. **[note]** The banner "removes `.neutral`" row is re-homed as a steady alarm state (`web/render/connection.spec.ts:44-55`). Like Major 1, it would pass with the removal branch gone. Here the triage row explicitly judged the steady state enough and recorded that no scenario reaches neutral→alarm, so I am not requesting a change.
3. **[note]** The `gates.sh` features-scope step added `surfaces, settings, shortcuts` to `**Touches**` in `plan.md`, and that edit is uncommitted (14-features.log). Those three files had comment-only test edits; no behaviour in their features changed, so no promotion to Features is due.
4. **[note]** `web/render/connection.spec.ts`'s first test, "renders the masthead, connection status and empty sessions state after the WS handshake", now also asserts the ws-close alarm banner. Whether that belongs in a separately named test is a shape question for review-maintainability.
