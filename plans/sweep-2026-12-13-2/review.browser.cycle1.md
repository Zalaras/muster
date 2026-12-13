# Browser review: sweep-2026-12-13-2

**Plan**: sweep-2026-12-13-2
**Verdict**: approved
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
