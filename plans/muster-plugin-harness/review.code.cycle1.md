# Correctness review: Muster plugin harness

**Plan**: muster-plugin-harness
**Verdict**: needs-changes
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
