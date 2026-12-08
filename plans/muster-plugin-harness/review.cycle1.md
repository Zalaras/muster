# Review: muster-plugin-harness

**Plan**: muster-plugin-harness
**Verdict**: needs-changes
**Cycle**: 1
**Gates**: 0 failed
**Parts**: code, browser, maintainability
**Part verdicts**: code needs-changes, browser needs-changes, maintainability needs-changes

_Merged by orch-state.py merge-review; the verdict is computed from the parts and the gate run, never edited by hand._

## Correctness review

# Correctness review: Muster plugin harness

**Plan**: muster-plugin-harness
**Part verdict**: needs-changes
**Cycle**: 1
**Pack**: kb: pack 77749 words (budget 30000)

## Requirements

| Req | Implemented | Tested | Status |
|-----|-------------|--------|--------|
| REQ-1 | Yes — `claudecode.WritePlugin` (`all:plugin` embed, RemoveAll then walk) called in `prepareServing` | D1/D2 `plugin_test.go`; E2E "writes the embedded plugin…" | pass |
| REQ-2 | Yes — `BuildArgv` appends both flags when `PluginDataDir` set; launcher passes absolute data dir | D3 (space-bearing dir), E1 | pass |
| REQ-3 | Yes — `pluginDataDir(false)` is "" | D4, E1 off | pass |
| REQ-4 | Yes — `session.plugin` column, `Session.Plugin`, `sessionWire.Plugin` (no omitempty) | D5, `session.test.ts` | pass |
| REQ-5 | Yes — `ResumeLocked` passes `l.pluginDataDir(sess.Plugin)` | D6 (after manager rebuild), E2E ended-resume after `daemon.restart()` | pass |
| REQ-6 | Yes — restart rides `ResumeLocked` | D7, E2 | pass |
| REQ-7 | Yes — `launchResume` flags + `CreateParams.Plugin` | D8, E2E "changed before Resume" | pass |
| REQ-8 | Yes — `UpsertRepo` and `TouchRepo` both write `last_plugin` | D9, E1, E3 | pass |
| REQ-9 | Yes — `#launch-plugin` row at the end of `.fields`, fixed New hint | R1 | pass |
| REQ-10 | At open, yes (`repoRestore` → `lastPlugin ?? false`, touched-guarded); after a Resume visit, no — see Major 1 | E3, R9 | **partial — Major 1** |
| REQ-11 | Yes — `plugin: plugin.checked()` in both request forms | W1 (api), E1, E2E resume form | pass |
| REQ-12 | Yes — `plugin.place("resume")` appends into `#group-resume-slot` after the Group row | R2 | pass |
| REQ-13 | Yes — `pluginForPick` known → checked, kept hint | E4, `launchpluginchoice.test.ts` | pass |
| REQ-14 | Yes — null pick → `folderLastPlugin() ?? false`, folder hint | E5 | pass |
| REQ-15 | Yes — `Manager.PluginByClaudeSessionID` (newest `CreatedAt`, ties by id), `*bool` on the wire | D10, E2E resumed-more-than-once | pass |
| REQ-16 | Yes — `.form-stack` height pinned on `activate()` | R3, R10, E8 | pass |
| REQ-17 | Yes — `.resume-pane` overflow hidden, `#past-sessions` `minmax(0,1fr)` | R4, R10, E8 | pass |
| REQ-18 | Yes — panels share one grid cell, hidden one `visibility:hidden` | R5 | pass |
| REQ-19 | Yes — `launchEnv` adds `MUSTER_DATA_DIR` | D11, E2E env test | pass |
| REQ-20 | Yes — `shellRegistry.shellEnv()` on both spawn paths | D12, E2E env test, global-terminal client test | pass |
| REQ-21 | Yes — `-data-dir` > `MUSTER_DATA_DIR` > default in `call.daemon()` | D13, E6, exit-3 test | pass |
| REQ-22 | Yes — flag default untouched; tmux client env scrubs the variable | D14, tmux real-socket test, E2E inherited-env test | pass |
| REQ-23 | Yes — `ErrNotIdle` before any write; 409 after 404 | D15 (every non-idle state) | pass |
| REQ-24 | Yes | D16, E2E | pass |
| REQ-25 | Yes — every positional session id goes through `sessionID(s)` | D17, E2E | pass |
| REQ-26 | Yes — empty/unset → usage error (exit 2) | D18, E2E | pass |
| REQ-27 | Yes — `diffCommentDetails` | D19 | pass |
| REQ-28 | Yes — `diffTickDetails` | D20 | pass |
| REQ-29 | Yes — `runVersion`, no routes, no daemon | D21 | pass |
| REQ-30 | Yes — `appendNote`/`joinNote` | D22, E7 | pass |
| REQ-31 | Yes — `-plugin` bool flag in both forms | D23, E2E | pass |
| REQ-32 | Yes — skill names `this`, `version`, `-append`; allow `Bash(musterd version:*)` | D24 (`TestEveryCommandHasOnePermissionDecision`) | pass |
| REQ-33 | Yes — runs Q–S take flags from `BuildArgv(...)[1:]`, plugin from `WritePlugin` | D25: vet under `-tags canary` only (launches real claude; read by hand) | pass |
| REQ-34 | Yes (no code: `setSessionUnread` failures already silent) | W2 `actionsunread.test.ts` | pass |

## Build & Tests

E2E tests: pass (355 passed, scoped to 35 files incl. `plugin-launch.spec.ts`, `cli-plugin.spec.ts`; full sweep at Completion) · Daemon tests: pass (`go test -count=1` scoped, then `make test` whole as D100; race runs at Final Validation) · Web tests: pass (3919 / 140 files) · Render tests: pass (663) · Daemon build: pass · Web build: pass · Lint: pass (golangci 0 issues, Biome clean, e2e-lint, render-lint) · contrast, kb check, versions, features-scope, comment checks: pass — all read from `$GATES_LOG_DIR` (0 failed lines). `WARN size` lines are review-maintainability's.

## Acceptance Checks

| ID | Command | Result |
|----|---------|--------|
| D100 | `make test` | pass (`27-D100.log`, every package ok) |
| D101 | `go build ./...` | pass (deduped to the gates' build line, `01-build.log` empty = exit 0) |
| D102 | `make lint` | pass (deduped to `02-lint.log`, 0 issues) |
| D103 | `make check-render-fixtures` | pass (`24-render-fixtures.log`, 144 scenarios up to date) |
| W100 | `make web-build` | pass (deduped to `03-web-build.log`) |
| W101 | `make web-test` | pass (deduped to `04-web-test.log`, 3919 passed) |
| R100 | `make render-test` | pass (`25-render-test.log`, 663 passed) |
| E100 | `make e2e` | pass, scoped (`26-e2e.log`, 355 passed over the plan's 35 scoped specs) |
| DOC | doc upkeep + Doc Delta vs what shipped | pass — TODO entries (#125, six CLI gaps, #130) moved to `docs/history/todo-done.md`; nine proposed ADRs, each `refs: plan:muster-plugin-harness`; both `deviation:` lines carry an existing ADR; `canary-plugin-runs-take-argv-from-buildargv` supersedes the canary ADR it ends; both `doc-delta:` lines folded into `doc-delta.md`. One Doc Delta sentence ("otherwise the folder's last choice") is false after a Resume visit — carried as Major 1, tagged to the code |

## Reviewer-Verified Criteria

| ID | Criterion | Result | Evidence |
|----|-----------|--------|----------|
| V1 | Plugin row and fixed-size dialogs match `mockups/resume-and-size.html` (control A) | pass (structure) | Markup matches the mockup's `lab` + `plugin-row` + `plugin-hint`, under Start in on New and under the Group row on Resume; hint texts verbatim from the Testable UI Elements table (the mockup's "(it had the plugin)" suffix was dropped by the plan's pinned text). How it looks on screen is review-browser's |
| V2 | No Claude Code flag name or settings layout outside `internal/claudecode`; tests outside it take the names from that package | pass for production code; tests partly — Minor 2 | `rg` over non-doc Go/TS: flag names and `plugin/settings.json` appear in production only in `internal/claudecode`. `internal/server/plugin_harness_test.go:35-42` names `--plugin-dir`/`--settings` literally (no exported constant exists; existing server tests name `--resume`/`--effort` the same way) and hand-builds the `plugin/settings.json` layout although `claudecode.PluginDir`/`PluginSettingsPath` exist. E2E (TypeScript) cannot import the Go names; its handoff declares the plan text as the oracle |
| V3 | The skill stays a short index pointing at `musterd help <command>` | pass | `SKILL.md` is 642 words; the diff adds three clauses, no flag manual |

## Hard-Rule Checklist

| # | Rule | Result |
|---|------|--------|
| 1 | Adapter boundary | pass — flags and plugin layout only in `internal/claudecode`; `MUSTER_DATA_DIR` lives in `clientauth`, a Muster name |
| 2 | No terminal-output state parsing | pass |
| 3 | Non-blocking hook handler | pass — no hook path touched |
| 4 | tmux via dedicated socket / sizing | pass — new Go tests use `newTestSocket`, E2E helpers use `-S daemon.tmuxSocket` |
| 5 | No payload logging | pass — the new warn logs only the data dir |
| 6 | Empty-gauge honesty | pass — n/a; `lastPlugin`/`plugin` nulls carried as null on the wire |
| 7 | Identity on tmux target | pass — `PluginByClaudeSessionID` is a listing lookup, not identity |
| 8 | No settings trespass | pass — `--settings` points into the data dir; E2E client runs with HOME moved away |
| 9 | No real `claude` outside canary | pass — canary runs Q–S keep their existing model choice; E2E uses the stub |

## Delta (delta re-review only)

n/a — cycle 1.

## Issues

### Critical

None.

### Major

1. **[web-impl]** Opening the Resume tab overwrites the New tab's plugin switch, and returning to New keeps the overwritten value. `launchresume.ts` `activate()` → `fetchList()` fires `onPickChange(null)` at once (switch set to the folder's choice, wiping a switch the user turned on on New), then the default pick fires `onPickChange(pick)` (switch set to that past session's `plugin`); `switchToNew()`/`plugin.place("new")` (`launchplugin.ts:38-46`) only move the node and re-render the hint. So: folder `lastPlugin` false, glance at Resume whose newest entry ran with the plugin, back to New → New shows the switch on with the New hint and Launch sends `plugin: true` for a new session that has nothing to do with that past one; and a New switch the user turned on is silently turned off by a glance at a Resume list whose newest entry ran without it. This contradicts REQ-10, the standing case "follows `lastPlugin` unless the user changed it first" and the Doc Delta's "off for a folder with no remembered choice and otherwise the folder's last choice". A fix must make true: whenever the New tab shows, its switch holds the user's own New-tab choice if they changed it there, else the folder's `lastPlugin` (off when null), whatever the Resume tab picked or toggled; Resume keeps deriving from its pick as now.
   id: web/src/features/launchresume.ts:activate:resume pick leaks to New | confidence: 85
2. **[render-tests]** No test asserts the New tab's switch value after a visit to Resume: E8 goes back to New and checks only the switch count and height, R2 checks only the hint/placement, the focus E2E toggles each tab independently. A test at the render level (`launch-plugin-remembered` plus a routed past-sessions list with a known `plugin` opposite to the folder's) must show New → Resume → New keeps the folder's choice untouched, and keeps a user-changed New value, falsifying Major 1.
   id: web/render/launch-plugin.spec.ts:New after Resume:switch value uncovered | confidence: 85

### Minor

1. **[e2e-specs]** `web/e2e/plugin-launch.spec.ts:744` is titled "…even a known off against a folder on" but seeds the folder off (`seedResumeFolder(page, daemon, false)`), so the case its title names is not in it (Repairs row 4 says so). Retitle it to what it asserts; the known-off-against-folder-on case is exercised by the E5 test at :774.
   id: web/e2e/plugin-launch.spec.ts:picking a past session that ran in Muster:title overclaims | confidence: 90
2. **[daemon-tests]** `internal/server/plugin_harness_test.go:37` builds the plugin layout as `filepath.Join(dataDir, "plugin")` / `"plugin", "settings.json"` instead of `claudecode.PluginDir`/`PluginSettingsPath`, against V2 ("tests outside it take the names from that package"). The layout itself is pinned inside `internal/claudecode` by `TestBuildArgv_Plugin`. Flag names stay literal: there is no exported constant and the neighbouring server tests do the same.
   id: internal/server/plugin_harness_test.go:hasPluginFlags:layout literal outside claudecode | confidence: 80
3. **[orchestrator]** `rail` and `canary` stay under `**Touches**` although this plan changes their behaviour: rail's `PUT …/unread` now answers `409 not_idle` (its own `doc-delta` line, `kb:adr/rail-unread-on-busy-session-refused` features rail), and canary runs Q–S change their argv source under `kb:adr/canary-plugin-runs-take-argv-from-buildargv` (features canary). Promote both to Features.
   id: plans/muster-plugin-harness/plan.md:Touches:rail and canary changed | confidence: 85

### Notes

1. **[note]** Repairs row 4 (orchestrator item 1): accepted. The dropped "folder hint before any pick" check described a state the Resume tab cannot reach with a non-empty list, because the default pick is older than this plan (`defaultSelection`). The no-pick folder hint is still asserted where it can happen: R2 (empty list, nothing picked), E8 at :907-908 (the filter hides the pick, folder hint shown and kept hint hidden), and E5 (an unknown-plugin pick gets the folder hint). The kept hint for a known on and a known off is still asserted in E4. No vacuous pass.
2. **[note]** `plugin: null` is accepted as false (`pluginOn`, pinned by the "plugin null reads as false" subtest), while the protocol says "present and not a boolean → 400". That matches the sibling pointer fields (`effort`), where null reads as absent; doc-reconcile can word it "null or absent = false".
3. **[note]** `musterd issue -session` still takes a number only. Its value is a flag, not an `<id>` argument, and daemon-impl recorded leaving it alone on purpose; it is outside REQ-25's literal scope.
4. **[note]** `internal/cli/call.go` now imports `internal/claudecode` (for `MusterSessionEnvVar`), a new cli → adapter edge; the import direction is review-maintainability's.
5. **[note]** For doc-reconcile: `test/CLAUDE.md:24` still says "Q–S append `--plugin-dir` and `--settings`", which stopped being true with the canary change.

## Browser review

# Browser review: Muster plugin harness

**Plan**: muster-plugin-harness
**Part verdict**: needs-changes
**Cycle**: 1
**Pack**: kb: pack 13931 words (budget 30000)
**Rig**: `bin/musterd` built at e7f9ade5 (`make web-build build` under `bin/gatelock`); one scratch daemon per test from `web/e2e/helpers/fixtures.ts` (data dir `…/T/muster e2e-4c61d8fb-*`, space-bearing; private `-S` tmux socket inside it, `kill-server` + `rm` on teardown); E2E stub `claude` (`muster e2e-stub-953c0b15a8cc21d6/claude`); headless Chromium through two throwaway specs, deleted. Gates log `gates-mph-c1`: 0 failed lines (web-build and e2e green, 355 passed).

## Matrix

Hosts: the launch dialog and the Settings dialog are opened the same way from Focus and Tiles (the plan rules "other-hosts" n/a), and I drove both anyway. Smallest host is 520x480 (the render tier's smallest viewport); 800x560 is also measured. The note pop-out is `/note.html`. Heights are `getBoundingClientRect().height` of the `<dialog>`.

| Req | Host | State | Claim | Result | Evidence |
|-----|------|-------|-------|--------|----------|
| REQ-9 | focus | no choice | switch under Start in, off, New hint shown | pass | switch 381,667 (30x16) under Start in radiogroup 631–656; unchecked; hint 381,688–983,719 inside dialog 280–1000; hint computed display block, visibility visible, opacity 1; 1 visible `role=switch` |
| REQ-9 | tiles | data | same row | pass | from Tiles: switch at the same box, 1 visible switch, New hint |
| REQ-9 | focus | smallest-host 520x480 | hint wraps inside, row reachable | pass | hint 117,590–487,636 inside dialog 16–504; dialog body `overflow-y:auto`, sh 681 > ch 442; switch scrolled into view at y 330 |
| REQ-9 | focus | daemon-down | row shows and toggles (R6) | pass | banner visible "musterd unreachable — …"; switch click false→true |
| REQ-9 | focus | keyboard | reachable by Tab, Space toggles, keeps focus over a tick | pass | Tab from Title reaches `#plugin-switch`; Space → checked, Space → unchecked; `activeElement` identical after 1.3 s |
| REQ-10 | focus | data | reopen on same folder shows last choice | pass | after a plugin-on launch, reopen: checked true; `/api/repos` `lastPlugin` true |
| REQ-10 | focus | no-data (repos held) | off until repos answer, then folder's choice | pass | `/api/repos` held by route: unchecked; released: checked (folder `lastPlugin` true) |
| REQ-10 | focus | data, after a Resume visit | New shows the folder's `lastPlugin` | **FAIL** | folder `lastPlugin` false; New unchecked → Resume (default pick, plugin true) → back to New: checked true, and Launch sent `plugin: true` (Major 1) |
| REQ-11 | focus | data | pointer on → `plugin:true` → both flags; off → neither | pass | body `plugin:true`; argv `--plugin-dir "…/muster e2e-…/plugin" --settings "…/plugin/settings.json"`; wire `plugin:true`. Off: body `plugin:false`, argv without either, wire `false` |
| REQ-11 | tiles | data | Resume submit carries the switch | pass | keyboard Space turned the folder-choice on → off; body `{plugin:false, resumeSessionId:"claude-plugin-never"}`; new row `plugin:false`, argv `--resume claude-plugin-never --permission-mode default`, no plugin flag |
| REQ-12 | focus | data | Resume: same switch under Group | pass | group select 642–672, plugin row 683–699, hint 704–719, all inside slot 628–734 above footer 734; switch parent `#group-resume-slot`; 1 visible switch |
| REQ-12 | tiles | data | same | pass | switch parent `#group-resume-slot`, same boxes |
| REQ-12 | focus | daemon-down | fetch-error line, switch toggles | pass | "Couldn't read sessions — try again" in pane; switch true→false |
| REQ-12 | focus | smallest-host | slot stays reachable, list shrinks first | pass | 520x480: list 138 px scrolls (sh 1353); switch reached by scroll at y 361 |
| REQ-13 | focus | data | known pick sets switch, kept hint | pass | default pick (plugin on): checked, "Kept from this session's earlier Muster launch."; "Plugin off session": unchecked, kept hint |
| REQ-14 | focus | data | unknown pick takes folder choice, folder hint | pass | "Never in Muster" with folder false: unchecked + "This folder's last choice."; on tiles with folder true: checked + folder hint |
| REQ-14 | focus | no-data (list held) | folder hint before list answers | pass | list "Loading sessions…": checked (folder true), folder hint; after load: kept hint |
| REQ-14 | focus | emptied | filtered-away pick drops to folder hint | pass | filter "zzz-nothing": "No sessions match", folder hint |
| REQ-16 | focus | data, 33 rows | one height New/Resume | pass | 667.59 / 667.59 / 667.59 (New→Resume→New), filter-to-none 667.59, filter cleared 667.59 |
| REQ-16 | tiles | data, 33 rows | one height | pass | 667.59 / 667.59 |
| REQ-16 | focus | smallest-host | one height | pass | 800x560: 524/524/524; 520x480: 444/444/444 |
| REQ-16 | focus | no-data | one height while list loads | pass | 667.59 loading, 667.59 loaded |
| REQ-16 | focus | daemon-down | one height, fetch error | pass on open | New 689.59 (with "Could not reach musterd."), Resume 689.59, New 689.59 |
| REQ-16 | focus | daemon-down, after a failed Launch | one height | **FAIL** | New 711.59 after Launch's error, Resume 689.59 (Minor 1) |
| REQ-16 | focus | data, error on New after a Resume visit | one height | pass | "Enter a name for the new group." on New: 689.59, Resume 689.59, New 689.59 |
| REQ-16 | focus | resize mid-dialog | one height | pass | resized 1280→640 on Resume and back: 667.59 on every tab at both widths |
| REQ-17 | focus | data | list fills spare height and scrolls | pass | list 281,493–999,627 between head and slot; `overflow-y:auto`, sh 1353 > ch 133; real mouse wheel: scrollTop 1219 of max 1220; dialog height unchanged |
| REQ-17 | tiles | data | same | pass | sh 1353 > ch 133, `auto` |
| REQ-18 | focus | data | Settings one height | pass | General 615, Notifications 615, General 615 |
| REQ-18 | tiles | data | same | pass | 615 / 615 |
| REQ-18 | focus | daemon-down | same | pass | 615 / 615 |
| REQ-18 | focus | smallest-host | same, body scrolls | pass | 800x560: 524/524 (sh 955 > ch 522); 520x480: 444/444 (sh 989 > ch 442) |
| REQ-18 | focus | hidden panel | hidden panel unseen, unreachable | pass | hidden `#settings-notifications`: visibility hidden, 0 visible descendants; 40 Tab presses from General never landed in it |
| REQ-30 / E7 | focus note panel | data | `-append` text shown after the note | pass, see decision 1 | CLI exit 0; panel innerText `first line second line` |
| REQ-30 / E7 | pop-out `/note.html` | data | same, live | pass, see decision 1 | `first line second line third line` after a second `-append` |
| REQ-34 | focus | data (working session) | Mark as unread → 409 shows nothing | pass | right-click → "Mark as unread" (pointer): 409 `not_idle`; `#action-error`, `#banner`, `#launch-error` hidden; no visible `role=alert`, no toast; card stays `s-work`, wire `unread:false` |
| REQ-34 | tiles | — | | N/A — the card menu lives on the rail card; the Tiles view uses the same handler | |
| REQ-1–8, 15, 19–33 | — | — | | N/A — daemon/CLI behaviour with no display of its own; argv checked above as the oracle for REQ-2/3/7/11 | |
| §6 honesty | focus | daemon-down | daemon-down surfaced loudly | pass | `#banner` display block with the pane-noise sentence |
| §6 / §7 other rules | — | — | | N/A — the plan touches no gauge, mode, state word, cost or terminal surface | |

## Issues

### Critical

None.

### Major

1. **[web-impl]** A pick on the Resume tab changes the New tab's switch. Folder `lastPlugin` false: New shows the switch off; open Resume (its default pick ran with the plugin) and the switch turns on with the kept hint; go back to New and the switch is still on under the New hint, and Launch sends `plugin: true`. The user never touched the switch on New, so this launches a session with the plugin loaded (and its allow list in force) from a choice the New tab never offered. REQ-10 / Testable UI Elements say the New tab's switch shows the folder's `lastPlugin` (or the user's own change). A fix must make true: returning to New shows the folder's last choice, or the value the user set on New, never the Resume pick's value. — `web/src/features/launch.ts` (`onPickChange` → `plugin.set`), `web/src/features/launchplugin.ts` (one node, one checked state for both tabs)
   id: web/src/features/launch.ts:onPickChange:resume pick leaks to New | confidence: 95

   The e2e specs did not catch this: E4/E5/E8 never go back to New after a pick and then check the switch or the request. **[e2e-specs]** should add that journey (switch state on New after a Resume pick, and the `plugin` value sent).

### Minor

1. **[web-impl]** Daemon-down, after a failed Launch, the launch dialog is 22 px taller on New than on Resume. Sequence: daemon killed, open dialog ("Could not reach musterd." shows, New 689.59), Resume (689.59), New (689.59), click Launch ("Choose a directory to launch into."): New 711.59; Resume 689.59. The stack's `min-height` floor kept from the first Resume visit already counts the first error's 22 px, and the second error adds 22 px below it. A fix must make true: INV-4 holds in the daemon-down state after a failed Launch (one height on both tabs). — `web/src/features/launchresume.ts` (`activate` holds fields + `#launch-error` height; `deactivate` keeps `min-height`)
   id: web/src/features/launchresume.ts:activate:error height double counted | confidence: 90

### Decisions

1. **[orchestrator:decision]** `session note -append` puts a single `\n` before the text, and notes are rendered as markdown, so the panel and the `/note.html` pop-out show the appended text on the same line as the old note (`first line second line third line`). REQ-30 says "on a new line", which the raw note has but the display does not show. E7's spec regex (`/E7 existing note\s+E7 appended line/`) passes on a space either way.
   - **Option A — blank-line separator**: `-append` inserts `\n\n` (one newline when the note already ends with one). Shows up as a new paragraph in the panel, pop-out and peek. Cost: the raw note gets blank lines between appends; a daemon-impl change plus D22/E7 expectations.
   - **Option B — keep a single newline**: no change. The raw text is line-separated (good for an agent reading it back with `session note`), but a person reading the dashboard sees one run-on paragraph unless the appended text starts with markdown (a `- ` list item, a heading).

### Notes

1. **[note]** The Settings dialog hides its inactive panel with `visibility: hidden` instead of `display: none` (`#settings-form[hidden]`, `.notify-settings[hidden]`), so `[hidden]` computes to `display: grid` there. This is deliberate (one grid cell, the taller panel sets the height). Measured harmless: no descendant computes `visible`, and Tab never reaches the hidden panel.
2. **[note]** The card menu offers "Mark as unread" on a working session, and clicking it does nothing visible (409, silent, as REQ-34 asks). Not a defect against this plan. Flagging only that the item can be clicked to no effect.
3. **[note]** Outside this plan: daemon-down, Launch on New shows "Choose a directory to launch into." instead of a reachability message. That behaviour comes from before this plan (the browse root never loaded), and the plan's standing case says only "Launch fails as it does today".
4. **[note]** Not measured: Settings after a viewport resize, and the plugin row with a custom model row open. The one-height rule was measured instead on resize (launch dialog) and after a New-tab error.

## Maintainability review

# Maintainability review: Muster plugin harness

**Plan**: muster-plugin-harness
**Part verdict**: needs-changes
**Cycle**: 1
**Pack**: kb: pack 20785 words (budget 30000)
**Scope**: 48 files from `git diff main...HEAD -- cmd internal web/src ':!*_test.go' ':!*.test.ts'`

## Files

| File | Siblings opened | design: line | Size warnings | Result |
|------|-----------------|--------------|---------------|--------|
| cmd/musterd/main.go | main.go's own prepareServing/buildServerConfig; internal/cli/call.go `absDir` | n/a (wiring) | funlen parseFlags, runDaemon (untouched, pre-existing); filelen 573→585, no reason | Minor 6 |
| internal/claudecode/CLAUDE.md | — (doc) | n/a | — | pass |
| internal/claudecode/launch.go | BuildArgv's other flag appends | yes (via plugin line) | — | pass |
| internal/claudecode/plugin.go | settings.go `WriteWrapperScripts`/`writeScriptAtomically`; kb:adr/ingest-wrapper-scripts-replaced-atomically | yes | — | Major 3 |
| internal/claudecode/plugin/settings.json | — (plugin text) | n/a | — | pass |
| internal/claudecode/plugin/skills/cli/SKILL.md | — (plugin text) | n/a | — | pass |
| internal/cli/call.go | `number`/`numbers`/`groupRef`/`absDir` in the same file; client.go | yes | — | Major 1, Minor 1 |
| internal/cli/cli.go | help.go, cmd_*.go command tables | yes | — | Minor 1 |
| internal/cli/cmd_diff.go | cmd_session.go, cmd_misc.go tables | yes | — | pass |
| internal/cli/cmd_group.go | cmd_session.go | yes | — | pass (uses the duplicated helper, Major 1) |
| internal/cli/cmd_misc.go | `runStatus` (same file), call.go `emit` | yes | — | pass |
| internal/cli/cmd_session.go | `runTextField`/`showTextField` (same file), call.go `flagText` | yes | — | pass |
| internal/cli/cmd_terminal.go | cmd_session.go | yes | — | pass |
| internal/cli/help.go | cli.go | yes | — | pass |
| internal/cli/state.go | call.go | yes | — | pass |
| internal/clientauth/clientauth.go | its own `TokensFileName`/`CookieBaseName` consts | yes | — | pass |
| internal/server/launcher.go | launchergroup.go, launcherrors.go, nullable.go, launcherpast.go | yes (RawMessage line) | funlen Launch 57→61 (crossed here), ResumeLocked (pre-existing, gocyclo split reason holds); filelen 629→693, no reason | Major 2, Minor 4, Minor 6 |
| internal/server/launcherpast.go | launcher.go, launchergroup.go | yes | funlen launchResume (pre-existing, +3) | Major 2 |
| internal/server/launcherpastlist.go | session/manager.go `AliveByClaudeSessionID` | yes | — | pass |
| internal/server/rail.go | its other handlers' error switches | n/a | — | pass |
| internal/server/renderfix.go | renderfix_scenarios*.go | n/a | filelen 557→566, no reason | Minor 6 |
| internal/server/renderfix_scenarios_launch.go | renderfix_scenarios_tiles.go, _notify.go | n/a | — | pass |
| internal/server/renderfix_scenarios_misc.go | renderfix_scenarios_tiles.go (`empty-tiles` noop driver), _notify.go | n/a | — | pass |
| internal/server/repos.go | sessionwire.go | n/a | — | pass |
| internal/server/server.go | its other `register`/post-construction lines (`claudeVersion.onChanged`, `usageFeat.onSnapshot`) | yes | funlen New (pre-existing, +1) | note |
| internal/server/sessionwire.go | repos.go | n/a | funlen toWireSession (pre-existing, +1) | pass |
| internal/server/shellregistry.go | launcher.go `launchEnv` | yes | — | note |
| internal/session/CLAUDE.md | — (generated trailer) | n/a | — | pass |
| internal/session/manager.go | `AliveByClaudeSessionID` (same file) | yes | filelen, reason holds | pass |
| internal/session/manager_rail.go | `MarkSeen` (same file) | n/a | — | pass |
| internal/session/row.go | itself (field mapping) | n/a | — | pass |
| internal/session/session.go | itself | n/a | — | pass |
| internal/session/writeorder.go | itself | n/a | funlen restoreChangedFields (untouched) | pass |
| internal/store/migrations/0023_plugin.sql | 0021, 0022 | n/a | — | pass |
| internal/store/repo.go | `UpsertRepo`/`TouchRepo`/`scanRepo` (same file) | n/a | — | pass |
| internal/store/session.go | itself | yes (size) | filelen + funlen UpdateSession/scanSession, reason holds | pass |
| internal/tmux/tmux.go | itself | yes (size) | filelen, reason holds | note |
| web/src/api/launch.ts | web/src/protocol/decode.ts, api/*.ts | n/a | — | Minor 2 |
| web/src/features/CLAUDE.md | — (doc) | n/a | — | pass |
| web/src/features/launch.ts | launchgroup.ts, launchresume.ts, launchrestore.ts | yes | filelen 880, reason holds | note |
| web/src/features/launchplugin.ts | launchgroup.ts | yes | — | pass |
| web/src/features/launchpluginchoice.ts | launchgroupchoice.ts, sessions/permission.ts | yes | — | Minor 3 |
| web/src/features/launchrestore.ts | itself | yes (touched line) | — | pass |
| web/src/features/launchresume.ts | launchgroup.ts, launch.ts | yes (fix attempts) | — | note |
| web/src/protocol/session.ts | its other boolean fields | n/a | — | pass |
| web/src/protocol/wirefixtures.ts | itself | n/a | — | pass |
| web/src/sessions/testfixtures.ts | itself | n/a | — | pass |
| web/src/style.css | `.group-slot`, `#launch-group`, `#past-sessions` rules | yes (web Decisions) | — | Minor 5 |

## Issues

### Critical

None.

### Major

1. **[daemon-impl]** `internal/cli/call.go:182` `sessionIDs` is a second copy of `numbers` (`call.go:140`): the same make/loop/append/early-return body, differing only in the per-element parser. Conventions § Design "Reuse before add … What it finds is reused or generalised, never copied". `rg -n "func number|func numbers|func sessionIDs" -A11 internal/cli/call.go` shows the two bodies line for line:
   ```
   func numbers(list []string, what string) ([]int, error) {      func sessionIDs(list []string) ([]int, error) {
   	out := make([]int, 0, len(list))                                	out := make([]int, 0, len(list))
   	for _, s := range list {                                        	for _, s := range list {
   		n, err := number(s, what)                                     		n, err := sessionID(s)
   		if err != nil { return nil, err }                             		if err != nil { return nil, err }
   		out = append(out, n)                                          		out = append(out, n)
   ```
   `numbers` now has one caller left (`cmd_group.go:137`, group ids). What a fix must make true: one list-parsing loop in `internal/cli`, with the per-element parse (`number` for group ids, `sessionID` for session ids) as its only difference.
   id: internal/cli/call.go:sessionIDs:copy of numbers | confidence: 90

2. **[daemon-impl]** `internal/server/launcher.go:96` `createSessionRequest.pluginOn` re-implements the package's `decodeNullable` (`internal/server/nullable.go:5`) for a `json.RawMessage` field, and the request is then decoded again at three sites that drop the error: `launcher.go:323` (`on, _ := req.pluginOn()`), `launcher.go:371` (`plugin, _ := req.pluginOn()`), `launcherpast.go:72` (`plugin, _ := req.pluginOn()`), plus the two validating calls at `launcher.go:227` and `launcherpast.go:28`. The sibling `json.RawMessage` field on the same struct, `GroupID`, is decoded once with `decodeNullable[int64]` in `launchergroup.go:29` and the result is carried down as `launchGroup`. `rg -n "decodeNullable\[" internal/server --glob '!*_test.go'` finds five callers already (note.go:51, launchergroup.go:29, groups.go:133, rename.go:59, rail.go:120). `errPluginNotBoolean` (`launcher.go:94`) is a sentinel that nobody branches on. Its only use is `.Error()` into `invalidRequest`, which conventions § Go rules out: "sentinel errors only where a caller genuinely branches on them". The design line ("`json.RawMessage` (sibling: `GroupID`)") names the sibling, but the code does not follow it. What a fix must make true: `plugin` is decoded by the existing `decodeNullable`, once per request on each path (launch and resume-from-list), and the decoded value is what later steps read. No call site discards a decode error. No sentinel is left that no caller branches on.
   id: internal/server/launcher.go:pluginOn:reimplements decodeNullable | confidence: 85

### Minor

1. **[daemon-impl]** `internal/cli/call.go:32` `call.version` is a second copy of `Streams.Version`. `call` already holds `io Streams` (`call.go:28`), and `dispatch` copies `streams.Version` into it (`cli.go:73`). Conventions § Design "One owner per concept". What a fix must make true: the binary version has one field on the call path, read by `runVersion`.
   id: internal/cli/call.go:call.version:duplicates Streams.Version | confidence: 90

2. **[web-impl]** `web/src/api/launch.ts:93` declares a local `isNullableBoolean`. `web/src/protocol/decode.ts:1-5` says that module owns how "a JSON primitive … and 'null or one of these' are recognised", and that "Every module under `web/src/protocol/` and `web/src/api/` imports from here". Its `isNullableString` (decode.ts:31) and `isBoolean` (decode.ts:35) sit there. `rg -n "isNullableBoolean|=== null \|\| typeof" web/src` finds only this one and decode.ts's string guard. What a fix must make true: the nullable-boolean guard lives in `protocol/decode.ts` beside its siblings, and `api/launch.ts` imports it.
   id: web/src/api/launch.ts:isNullableBoolean:guard outside decode.ts | confidence: 80

3. **[web-impl]** `web/src/features/launchpluginchoice.ts:8` `export type PluginTab = "new" | "resume"` duplicates `web/src/sessions/permission.ts:37` `export type LaunchTab = "new" | "resume"`. `rg -n '"new" \| "resume"' web/src --glob '!*.test.ts'` returns these two plus `launchgroup.ts:40`'s inline union. Conventions § Design "Reuse before add". What a fix must make true: the plugin row's tab parameter uses the existing `LaunchTab`.
   id: web/src/features/launchpluginchoice.ts:PluginTab:duplicates LaunchTab | confidence: 85

4. **[daemon-impl]** `internal/server/launcher.go:107` `pluginMissing()` is a `*launchError` constructor declared in launcher.go. Every sibling constructor (`invalidRequest`, `launchFailed`, `notFound`, `notResumable`, `directoryMissing`, `unknownGroup`) lives in `internal/server/launcherrors.go:47-80`, whose fixed 500 message is a named const (`msgLaunchFailed`, launcherrors.go:43). Conventions § Design "Match the siblings". No design line covers it. What a fix must make true: the plugin-missing error sits with its siblings in launcherrors.go, shaped like them.
   id: internal/server/launcher.go:pluginMissing:outside launcherrors.go | confidence: 80

5. **[web-impl]** `web/src/style.css:4973` adds a second `.group-slot { flex: none; }` rule block directly after the existing `.group-slot { display: grid; … }` block (style.css:4960) and its `:empty` rule. A reader now finds the selector's properties split across two blocks three rules apart. What a fix must make true: `.group-slot` has one rule block.
   id: web/src/style.css:.group-slot:split rule block | confidence: 95

6. **[daemon-impl]** Size warnings on files this branch grew carry no reason in `daemon-implementation.md` § Decisions. The Decisions "Size:" line names only `store/session.go`, `session/manager.go` and `tmux/tmux.go`. Measured against `main`:
   - `internal/server/launcher.go`: 629 → 693 lines (filelen).
   - `Launch`: crossed funlen on this branch (≈57 → 61).
   - `internal/server/renderfix.go`: 557 → 566.
   - `cmd/musterd/main.go`: 573 → 585.

   kb:adr/process-size-linters-warn-never-fail asks for a reason or a restructure. What a fix must make true: each of these has either a reason in Decisions that holds, or a real restructure. Moving the plugin-error constructor (Minor 4) and decoding `plugin` once (Major 2) remove some of launcher.go's growth. A split that only silences the warning is not a fix.
   id: internal/server/launcher.go:Launch:size warning without reason | confidence: 85

### Notes

1. **[note]** `internal/server/server.go:220` sets `shells.dataDir = cfg.Launch.DataDir` after construction instead of passing it to `newShellRegistry`. The design line gives a reason (test call sites), and the root already sets fields after construction (`claudeVersion.onChanged`, `usageFeat.onSnapshot`). It is wiring, not logic, so it is not a composition-root finding. A newcomer will still ask why this one dependency is not a constructor argument.
2. **[note]** Two places add `MUSTER_DATA_DIR` to a pane's environment: `launcher.go` `launchEnv` and `shellregistry.go` `shellEnv`, each with its own `!= ""` rule. They agree today. Muster's own pane variable names are now spread over three packages: `MUSTER_SESSION` in `claudecode/settings.go:26` and `tmux/tmux.go:26` (pre-existing duplication, acknowledged in Decisions), and `MUSTER_DATA_DIR` in `clientauth`. `internal/cli` now imports `internal/claudecode` only for `MusterSessionEnvVar`.
3. **[note]** For doc-reconcile: `kb:diagram/daemon-components` gains import edges it does not draw: `cli → claudecode` (MusterSessionEnvVar), `tmux → clientauth` (DataDirEnvVar), and `server → clientauth` for the env var (the drawn edge says only "names the auth cookie"). The diagram's prose says `internal/tmux` imports "no domain or server package". `clientauth` is a leaf, so that sentence still holds, but the edge is new.
4. **[note]** The data directory reaches `server.LaunchConfig.DataDir` made absolute (`main.go` `absDataDir`), while `claudecode.WritePlugin(f.dataDir)` and the tokens and wrapper writers in the same function get the flag's value as given. The same folder therefore has two spellings in one daemon. They agree only while the working directory does not change.
5. **[note]** `web/src/features/launch.ts:200` `folderLastPlugin` looks up "the recent for the listed directory" in `reposLoaded ? repos : knownRepos`. `renderFooter` (`launch.ts:379`) does the same lookup in `repos` alone. Two lookups of one concept now differ in their source.
6. **[note]** `launchresume.ts` now measures `.fields` and `#launch-error` and pins `.form-stack`'s height (fix attempts 1–2). Two consequences:
   - The dialog-height rule is owned by the Resume sub-controller, which holds a read-only second handle (`errorEl`) on the node `launch.ts` owns as `launchError`.
   - The CSS for that rule (`.form-stack`/`.resume-pane`, style.css:3619) sits ~300 lines from `#past-sessions` (3927) and ~1350 from `.group-slot` (4960), which it lays out together.
7. **[note]** `#group-resume-slot`/`.group-slot` now hosts the Plugin row as well as the Group row (launch.ts:851, 858). Its name still says group.
8. **[note]** `web/src/features/launch.ts` (880 lines): the design line's reason, ~35 lines of wiring with the row itself split out to `launchplugin.ts` the way `launchgroup.ts` was, holds against the diff. The `store/session.go`, `session/manager.go` and `tmux/tmux.go` file-length reasons hold too (+18, +25, +3 lines), as does `ResumeLocked`'s gocyclo split into `checkResumeInputs`.
9. **[note]** `Manager.PluginByClaudeSessionID` takes `AliveByClaudeSessionID`'s shape (empty-id early return, `m.mu` held, scan of `m.sessions`). It reads `Session.Plugin`, which `writeorder.go` lists as immutable. I found no unguarded shared state on this branch.
10. **[note]** For review-work: `runVersion` (`cmd_misc.go:94`) writes plain text whatever `-json` says, while `runStatus` goes through `c.emit`. Whether `version -json` should print JSON is a contract question, not a shape one.

## Below threshold

_Confidence under review-scale.md's bar; not routed. The orchestrator carries each to proposed-backlog.md._

- maintainability Major: 3. **[daemon-impl]** `internal/claudecode/plugin.go:30` `WritePlugin` does `os.RemoveAll` on `<data-dir>/plugin/` and then rewrites every file non-atomically on every daemon start. Its sibling writer in the same package, `WriteWrapperScripts` → `writeScriptAtomically` (`settings.go:367-373`, `atomicfile.Write`), replaces atomically and skips an unchanged write. kb:adr/ingest-wrapper-scripts-replaced-atomically gives the reason: live Claude sessions outlive a daemon restart and read those files while it rewrites them (#54). The design line's reason ("the daemon is the folder's only writer and runs it once before serving") is about writers. The sibling's reason is about readers, and that reason applies here. A plugin-on session re-adopted across a restart or update holds `--plugin-dir`/`--settings` pointing at this folder. Between the `RemoveAll` and the rewrite, `settings.json` and `skills/cli/SKILL.md` are absent or partly written. Whether Claude Code re-reads either file mid-session (a skill body on invocation, a settings file on change) is an inference I have not measured, hence the confidence. What a fix must make true: a running session that reads the plugin folder during a daemon start sees a complete old or new copy of each file. An unchanged plugin is not rewritten. Alternatively, Decisions states why this folder's readers differ from the wrapper scripts'.
