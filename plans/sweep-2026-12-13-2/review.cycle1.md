# Review: sweep-2026-12-13-2

**Plan**: sweep-2026-12-13-2
**Verdict**: needs-changes
**Cycle**: 1
**Gates**: 0 failed
**Parts**: code, browser, maintainability
**Part verdicts**: code needs-changes, browser approved, maintainability approved

_Merged by orch-state.py merge-review; the verdict is computed from the parts and the gate run, never edited by hand._

## Correctness review

# Correctness review: sweep-2026-12-13-2

**Plan**: sweep-2026-12-13-2
**Part verdict**: needs-changes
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

## Browser review

# Browser review: sweep-2026-12-13-2

**Plan**: sweep-2026-12-13-2
**Part verdict**: approved
**Cycle**: 1
**Pack**: kb: pack 12935 words (budget 30000)
**Rig**: `make web-build build` at e733320d (`bin/musterd`, plus `buildVersionedMusterd` 0.1.0/0.2.0 for the update journey); scratch daemons from the committed `startDaemon` fixture — data dir `/var/folders/…/T/muster e2e-70b05c71-<rand>` (space-bearing), tmux socket `<data dir>/tmux.sock` (killed and removed by fixture teardown, dir confirmed gone), E2E stub `claude` (`helpers/daemon.ts` STUB_CLAUDE_SCRIPT), FakeReleaseServer and FakeUsageAPI; headless Chromium 1280×720 via a throwaway `web/e2e/zz-review-browser-probe.spec.ts`, deleted; `git status --porcelain` shows nothing of mine.

Gates log (`gates-sweep-2026-12-13-2-c1`): 0 failed lines; `web-build`, `e2e` (151 passed), `R1` (42 passed) and `E1` (23 passed) all green, so the app I drove is the one that ships.

Scope: this is a refactor (tests retired and re-homed, two decisions pulled out into plain functions). The visible claims are REQ-2's "DOM writers behave as before" (the masthead model-week select and the restart confirm's body), REQ-4 (Updates section `aria-busy`), and the display claims REQ-3/REQ-5 move into browser tests (banner `.neutral`, confirm closing when the daemon goes down, masthead word-only rewrite). REQ-1 and REQ-3's test-log citations are statements about the tests, so they belong to `review-work`.

## Matrix

| Req | Host | State | Claim | Result | Evidence |
|-----|------|-------|-------|--------|----------|
| REQ-2 model-week options | focus | data (Fable 61, Opus 20) | options = list, value = pref, enabled | pass | opts `["Fable","Opus"]`, value Fable, enabled, `.num` "61%"; `/api/state` modelScoped [Fable 61, Opus 20], pref Fable |
| REQ-2 model-week options | tiles | data | same | pass | same values as focus |
| REQ-2 model-week options | terminal | data | same | pass | same values as focus |
| REQ-2 placed | focus / tiles / terminal | data | select inside masthead | pass | select 721,16–759,30 inside masthead 0,0–1280,46; container 721–921 |
| REQ-2 placeholder | focus | data (list lacks pref) | disabled placeholder prepended, value kept, percent unknown | pass | opts `["Fable(disabled)","Opus"]`, value Fable, `.num` "unknown"; oracle modelScoped [Opus], pref Fable |
| REQ-2 placeholder | tiles | data (list lacks pref) | same | pass | same |
| REQ-2 no windows | tiles | data (`limits: []`) | select disabled, single option = pref | pass | opts `["Fable"]`, disabled, computed opacity 0.7, `.num` "unknown"; oracle modelScoped [] |
| REQ-2 no windows | focus | no data | select shows pref, unknown | N/A — `/api/state` has modelScoped only after the first fetch; the no-windows path (same branch, `hasWindows` false) is measured in the row above | |
| REQ-2 stale | tiles | data (401) | `.stale` class + title = error | pass | cls `usage-readout stale`, title "unauthorized"; oracle modelScopedError "unauthorized" |
| REQ-2 stale | terminal | data (401) | same | pass | same |
| REQ-2 stale cleared | terminal | data (200 after 401) | class and title removed | pass | cls `usage-readout`, title null, "61%" |
| REQ-2 select reuse + keeps focus | focus | data | keyboard focus (Shift+Tab from Refresh) on select survives ≥1.2 s tick, same node | pass | activeElement === tagged select after 1200 ms |
| REQ-2 select reuse + keeps focus | tiles | data | same | pass | same |
| REQ-2 select reuse + keeps focus | terminal | data | same | pass | same |
| REQ-2 operable | focus / tiles / terminal | data | typeahead "O" picks Opus, readout and pref follow, focus and node kept | pass | value Opus, `.num` "20%", `/api/state` pref Opus, same tagged node focused 1200 ms later; "F" restored Fable |
| REQ-2 model-week | any | daemon-down | readout after SIGTERM | pass (unchanged) | opts `["Fable"]`, "61%", no stale class; banner shown (row below). See Note 2 |
| REQ-2 restart body | focus | no shells | "No plain-terminal shells are open. …" | pass | text === oracle built from `GET /api/update/restart-impact` `{shells:[],globalShell:false}` |
| REQ-2 restart body | tiles | no shells | same | pass | same |
| REQ-2 restart body | focus | one shell | "1 plain-terminal shell will close: probe-a. …" | pass | matches oracle `{shells:[probe-a]}` |
| REQ-2 restart body | tiles | two shells, one untitled | "2 plain-terminal shells will close: probe-a, untitled. …" | pass | oracle shells `[probe-a, null]` |
| REQ-2 restart body | terminal / focus / tiles | Terminal + two shells | "3 plain-terminal shells will close: Terminal, probe-a, untitled. …" (Terminal first, counted) | pass | oracle `globalShell:true` + 2 shells; identical in all three hosts |
| REQ-2 restart body | any | Terminal alone | "1 … shell will close: Terminal." | N/A — not driven; the Terminal-first row exercises the same branch, and `updateview.test.ts` tables this case | |
| REQ-2 confirm placed/visible | focus / tiles / terminal | data | dialog in viewport, visible | pass | dialog 420,272–860,448 in 1280×720; display block, visibility visible, opacity 1; body 421–859 inside it |
| REQ-2 confirm keeps focus | focus / tiles / terminal | data | Tab to Restart button holds across a tick | pass | activeElement `#update-restart-confirm`, same element after 1200 ms, 7 opens |
| REQ-2 confirm cancel | all | data | Cancel closes it | pass | `dialog.open` false after each Cancel |
| REQ-3 confirm closes on daemon down | focus | daemon-down | open confirm, SIGTERM → closed | pass | `#update-restart-dialog.open` false; Settings dialog also closed (`app.on("status")`, pre-existing) |
| REQ-4 aria-busy | tiles | data, apply held | Updates section `aria-busy="true"` while downloading, still after a tick | pass | Enter on focused Update → status "Downloading v0.2.0…", `#settings-update` aria-busy "true", still "true" 1200 ms later |
| REQ-4 aria-busy cleared | tiles | data, apply done | cleared once settled | pass | after release: "Updated to v0.2.0. Restart musterd to finish.", aria-busy null 1200 ms later; section 197,436–1083,602 inside dialog 180,53–1100,668 |
| REQ-4 aria-busy | focus | data | same | N/A — the Settings dialog is one modal over every view (same box in focus and tiles in the confirm rows); one apply per daemon | |
| REQ-3 banner `.neutral` | page after restart | data | the "Updated to v…" confirmation carries `.neutral`, then hides | pass | post-reload observer: t=90 ms `cls=banner neutral` bg rgb(23,26,36) "Updated to v0.2.0."; t=3122 ms `hidden=true display=none` |
| §6.7 updating banner | page | restart in flight | "Updating musterd to v0.2.0 — restarting; hook output … not session failure." | pass | banner 0,46–1280,78, display block, visible, not neutral |
| §6.7 daemon-down banner | focus | daemon-down | loud and prominent | pass | banner 0,46–1280,78 full width under masthead, display block, opacity 1, "musterd unreachable — hook output in open panes is Muster's absence, not session failure." |
| REQ-5 status word reuse | masthead | daemon-down | only the word and attributes rewritten, the node kept | pass | MutationObserver on `#connection-status`: one childList (text "reconnecting…"), `data-health` → down, title → "musterd unreachable — reconnecting…"; first child node identical |
| Hidden banner | page | recovered | `[hidden]` banner has `display:none` | pass | hidden true, computed display none after reconnect and after restart |
| any | pop-out (`/doc.html`) | — | — | N/A — the pop-out has no masthead, Settings dialog or banner (`doc.html` has no masthead markup) | |
| §7 terminal rules | — | — | — | N/A — the plan touches no terminal surface | |

## Issues

### Critical

None.

### Major

None.

### Minor

None.

### Notes

1. **[note]** I did not drive the rebuild case where the list keeps its names but drops the placeholder (`["Fable","Opus"]` placeholder → real). `e2e/usage-model.spec.ts` "a model dropped from the list and later restored…" drives it with real keys and passed in the gate run. The placeholder rows and the 200-after-401 rows above do show the select rebuilt to the right option set.
2. **[note]** Outside this plan's change: while the daemon is down the model-week readout keeps its last-good "61%" with no `.stale` class and no age. The full-width banner explains the outage, so this is not filed as a §6.8 violation here. The code path is the same one main runs (the extraction preserves `modelWeekStale`'s input), but I did not measure a main build. If the developer wants usage readouts aged while the daemon is down, that belongs in a TODO entry, not in this refactor.
3. **[note]** Daemon-down closes the Settings dialog together with the restart confirm (`features/settings.ts:49`, `app.on("status")`). That is existing behaviour and is consistent with the confirm closing. I record it only because it means the Updates section cannot be seen in the down state.

## Maintainability review

# Maintainability review: sweep-2026-12-13-2

**Plan**: sweep-2026-12-13-2
**Part verdict**: approved
**Cycle**: 1
**Pack**: kb: pack 18002 words (budget 30000)
**Scope**: 5 files from `git diff main...HEAD -- cmd internal web/src ':!*_test.go' ':!*.test.ts'` (79 insertions, 41 deletions; no Go change)

## Files

| File | Siblings opened | design: line | Size warnings | Result |
|------|-----------------|--------------|---------------|--------|
| web/src/sessions/usage.ts | context.ts, card.ts (exemplar named in sessions/CLAUDE.md), sections.ts, locationpanel.ts, format.ts | yes (first `design:` line) | none (`21-size.log`: `size-warn: 0 hits`) | pass |
| web/src/render/masthead.ts | update.ts, confirm.ts (render/CLAUDE.md exemplar), restartpanel.ts | yes (first `design:` line) | none | pass |
| web/src/features/updateview.ts | update.ts, updaterestart.ts, restartplan.ts, restartnotice.ts | yes (second `design:` line) | none | pass |
| web/src/features/update.ts | updateview.ts, updaterestart.ts | yes (second `design:` line) | none | pass |
| web/src/render/update.ts | confirm.ts, restartdialog.ts, masthead.ts | yes (second `design:` line) | none | pass |

### Per-file answers

- **Does it already exist?** I searched for each new function and for any shared array-equality helper:
  - `rg -n "re-adopted|plain-terminal" web/src --glob '!*.test.ts'` finds only `features/updateview.ts:142,145` among code. `restartImpactText` is the old `renderRestartImpact` body moved, not a second copy, and `render/update.ts` no longer has the old function.
  - `rg -n "Equal\(|every\(\(\w+, i\) => …\[i\]\)|some\(…\)" web/src --glob '!*.test.ts'` finds only `features/diffreviewui.ts:19` and `render/restartpanel.ts:49`. Both inline their element-wise comparison over DOM nodes or rows, and both were there before this branch. No shared `namesEqual`/`arraysEqual` helper exists for `selectNeedsRebuild` to have reused. The private `namesEqual` it replaces is deleted.
  - `rg -n "modelWeek|selectNeedsRebuild|restartImpactText|ModelWeekBuilt"`: each name has one definition and one caller.
- **Does it match its siblings?** `restartImpactText` has the same shape as `features/restartplan.ts`'s pure string producers (`restartConfirmLabel(now, queued): string`, `sessionsRunOlder(count): string`). `initRestartConfirm.open(bodyText: string)` now takes the computed value, which is what `render/CLAUDE.md` asks for ("a builder takes the computed value, never the raw data"). `render/masthead.ts` calling into `sessions/usage.ts` follows the pattern it already used for `buildUsageBucketViewModel`.
- **Shared state:** none was added. JS runs on one thread, and the model-week refs are still held by the caller (`features/usage.ts:40`), as the render-state rule in `render/CLAUDE.md` requires.
- **Layers:** `render/update.ts` drops its `../api/update` import and has no `../features` import. `render/masthead.ts` now imports fewer protocol types (`ModelWindow` is gone). No composition root is touched.
- **Patterns:** no factory, registry or strategy was introduced.
- **Diagram:** no new module or dependency edge. `render → sessions`, `features → api` and `features → render` all existed before this branch.

## Issues

### Critical

### Major

### Minor

### Notes

1. **[note]** In `web/src/sessions/usage.ts`, the single model-week readout gets three derive functions (`modelWeekOptions`, `selectNeedsRebuild`, `modelWeekStale`) and two types. The exemplar named in `sessions/CLAUDE.md` is "one view-model type, one derive function". The `design:` line gives its reason for keeping `modelWeekStale` separate ("different input: the fetch error"), so per the review rules this divergence is acceptable. A reader may still notice that both inputs come from the same `usage` object at the one call site (`render/masthead.ts:244,273`). They may also notice that `modelWeekStale`'s `stale` is just `title !== null`, so its two outputs carry one bit. `selectNeedsRebuild` is a different kind of function (it compares previous and next state), so keeping it separate is natural. No change is requested.
2. **[note]** In `web/src/sessions/usage.ts:88`, `modelWeekStale` declares its return type inline (`{ stale: boolean; title: string | null }`). Its neighbours in the same file name theirs (`UsageBucketViewModel`, `ModelWeekOptions`). This is a matter of taste and no change is requested.
3. **[note]** The `size` gate printed `NOTE node or web/node_modules/.bin/jscpd missing — TypeScript dupl skipped (npm ci in web/)`. TypeScript duplication was therefore not machine-checked this cycle. I did the duplication check by hand with the searches listed above.
4. **[note]** `render/masthead.ts`'s `renderUsageModelWeek` still takes the raw `Usage` protocol object and calls the `sessions/` helpers itself, rather than receiving a computed model. This was already the case before this branch, and the diff reduces the protocol surface there. No change is requested.
