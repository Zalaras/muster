# Daemon Implementation: Grouped Tiles view

**Plan**: grouped-tile-view
**Mode**: initial
**Pack**: kb: pack 52765 words (budget 30000)

## Changes

| File | Action | What and Why |
|------|--------|--------------|
| `internal/server/prefs.go` | modified | REQ-21: `hideEnded` accepted, validated (400 `hideEnded must be a boolean`), default false, persisted, echoed; no-field message lists it |
| `internal/server/renderfix_scenarios_tilegroups.go` | created | six new render scenarios (tiles-groups, -3x2, tiles-over-limit, -3x2, hide-ended, hide-ended-all-ended) |
| `internal/server/renderfix_scenarios_focus.go` | modified | `bindWarnedSession` returns the session; `bindWarned` wraps it |
| `web/render/fixtures/*.json` | regenerated | every fixture gains `hideEnded: false`; six new |

## Decisions

design: `hideEnded` is a `json.RawMessage` in `prefsRequest` and `storedPrefs` (parsed by `parseJSONBool`) so a non-boolean yields the contract's 400 message and a bad stored value loads false without failing the blob (a `*bool` would fail the whole decode). Grep: `rg "\*bool" internal/server/prefs.go` found only updateCheck, whose failure mode is wrong here. Siblings matched: prefsFields table (appended a closure entry) and the notifications RawMessage null handling.
design: tilegroups scenarios file follows renderfix_scenarios_groups.go (init append, reuse createGroup/endedTitled/idleSession/reportAddedDirs).
- JSON `null` for hideEnded is treated as absent, as notifications does.
- The plan's `density`/`railDensity` doc-comment rewording: corrected in review cycle 1: `PrefsInfo` still said "rail/Tiles-strip card density" (see Fix Attempt 2).

## Handoff

**Build status**: `go build ./...` exits 0; `make lint` 0 issues; gofmt clean. `golangci-lint run --tests=false` reports only `scanInterrupt unused` in internal/claudecode/interpret_transcript.go (pre-existing, used only by a test).

Sanctioned breakage (Protocol Contract delta, `hideEnded` in the prefs echo), tests compile but fail on assertions:
- `internal/server/state_test.go` TestBuildSnapshot_M0Shape (whole snapshot literal)
- `internal/server/prefs_test.go` TestHandlePutPrefs_PersistsToKVUnderOneJSONKey, _PersistsRailDensityAndRailActivityToKV, _UsageModelPersistsToKVAlongsideViewAndDensity, _ThemePersistsToKV (pinned stored blob)

Tests still to add: D1-D4.

## Fix Attempt 1 (pre-review fix, render-tests Handoff)

**Failures addressed**: `tiles-groups` had `charlie-added` with `claudeLocation: null` and added dirs `repo: null`; no Focus-view hide-ended scenario; no empty-group scenario.
**Changes made**:
- `internal/server/renderfix.go`: `repoTick` now delegates to `repoTickOnly(ctx, only)`. Cause found: the tick inside `addedDirsMoved` was undone by the later `endedTitled` calls (`LoadAll` drops the in-memory repo state). Ticking again at the end of `driveTilesGroups` would give every session whose Stop posted no cwd a `↳ /private/tmp`, so the final tick is for `charlie[1]` alone.
- `internal/server/renderfix_scenarios_tilegroups.go`: final `repoTickOnly` for charlie-added; new scenarios `hide-ended-focus` (driveTilesGroups, view focus, hideEnded), `hide-ended-focus-ended` (driveAllEndedGroup, view focus: every card ended, so the default focus is an ended card), `tiles-empty-group` (one loose session plus group "Empty" with no members). Group creation order was a map iteration (fixtures flapped between runs); now a fixed Alpha, Bravo, Charlie order.
- `web/render/fixtures/` regenerated; `renderfix check` is up to date (141 scenarios) on two consecutive runs.
**Decisions**:
- design: `repoTickOnly` extends `repoTick` with an id filter rather than a second loop; `rg repoTick` found 6 callers, all pass through unchanged (only=0).
- Focus-ended variant uses the all-ended group because the default focus is the first displayed card, else the first card of the rail (`defaultFocusId`); no focus pref exists to record.

## Fix Attempt 2 (review cycle 1)

**Failures addressed**: maintainability Minor 1, 2, 9; correctness note on the `PrefsInfo` comment.
**Changes made**:
- `internal/server/prefs.go`: `hideEnded` is now one `prefsFields` entry (present/valid/msg/apply) after `railActivity`; the inline pre-validation and append are gone. New `isJSONNull` is the single null test, used by `parseJSONBool`, the hideEnded `present` and the notifications null check. `PrefsInfo` comment no longer says "Tiles-strip".
- `internal/server/renderfix_scenarios_tilegroups.go`: title-keyed `groupMembers` replaced by `alphaMembers`, naming each member state like `bravoMembers`/`charlieMembers`; member order unchanged.
**Paths to the defects**: hideEnded validation had one path (handlePutPrefs); the null test had three sites (parseJSONBool, hideEnded, notifications), all now `isJSONNull`; `groupMembers` had one caller.
**Blast radius**: `rg parseJSONBool` consumers are loadPrefs (unchanged) and the new table entry; `rg groupMembers` only driveTilesGroups.
**Repro**: `go test -race -run Prefs|Render|Fixture ./internal/server/` ok (D3 400 and message tests included); `make check-render-fixtures` up to date (141 scenarios); `make lint` 0 issues.
**Decisions**:
- Ordering change: an invalid `hideEnded` used to be reported before every other field and before notifications; it now reports last in the table (after railActivity) and after a notifications error. A request invalid in hideEnded and another field now reports the other field message. No test pins the old order; D3 single-bad-field and valid-sibling cases still return "hideEnded must be a boolean".
- design: no new type; matched the sibling `prefsFields` entries. `rg "bytes.Equal\(.*null"` found three inline null tests, now one helper.
- size: `renderfix.go` stays at 557 (was 550): the +7 lines generalise `repoTick` into `repoTickOnly` so one scenario can tick one session; a second loop would duplicate it, and moving the pair out only to silence the warning is what conventions forbid.

## Fix Attempt 3 (review cycle 1, render-tests handoff)

**Failures addressed**: render-tests needs-scenario `hide-ended-all-ended-shown`; optional `tiles-ended-in-grid`.
**Changes made**: `internal/server/renderfix_scenarios_tilegroups.go` registers `hide-ended-all-ended-shown` (driveAllEndedGroup, `view: tiles`, `hideEnded: false`); `web/render/fixtures/hide-ended-all-ended-shown.json` generated. `make check-render-fixtures` stable across two runs (142 scenarios).
**Decisions**: design: reused driveAllEndedGroup and withPrefs, sibling of `hide-ended-all-ended`. `tiles-ended-in-grid` not built: which sessions are on screen is per-window client state the daemon cannot record, so no fixture can hold it.
**Handoff**: orchestrator updates plan.md Render fixtures header with `hide-ended-all-ended-shown`.
