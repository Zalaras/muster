# Daemon Implementation: Muster plugin harness

**Plan**: muster-plugin-harness
**Mode**: initial
**Pack**: kb: pack 42408 words (budget 30000)

## Changes

| File | Action | What and Why |
|------|--------|--------------|
| `internal/store/migrations/0023_plugin.sql` | created | `session.plugin`, `repo.last_plugin` (REQ-4, REQ-8) |
| `internal/store/session.go`, `repo.go` | modified | plugin written at insert only (never by UpdateSession, INV-2); `last_plugin` on both repo upserts |
| `internal/session/{session,row,manager,writeorder}.go` | modified | `Session.Plugin` (immutable field list), `CreateParams.Plugin`, `Manager.PluginByClaudeSessionID` |
| `internal/session/manager_rail.go` | modified | `SetUnread(true)` on non-idle returns `ErrNotIdle`, writes nothing (REQ-23) |
| `internal/claudecode/plugin.go` | created | embeds `plugin/` (`all:`), `WritePlugin`, `PluginDir`, `PluginSettingsPath`, `PluginPresent` (REQ-1) |
| `internal/claudecode/launch.go` | modified | `LaunchParams.PluginDataDir` adds `--plugin-dir`/`--settings` (REQ-2, REQ-3) |
| `internal/claudecode/plugin/{settings.json,skills/cli/SKILL.md}`, `CLAUDE.md` | modified | `musterd version` allowed; skill names `this`, `version`, `-append` (REQ-32) |
| `internal/clientauth/clientauth.go` | modified | `DataDirEnvVar` |
| `internal/server/launcher.go`, `launcherpast.go` | modified | `plugin` request field (RawMessage), validation, argv on launch/resume/restart/list-resume, row + repo writes, `launchEnv` carries `MUSTER_DATA_DIR`, `500 launch_failed` when the plugin folder is missing (REQ-2..8, 19, D27) |
| `internal/server/launcherpastlist.go`, `repos.go`, `sessionwire.go` | modified | `plugin` per past entry, `lastPlugin`, Session `plugin` (REQ-4, 8, 15) |
| `internal/server/shellregistry.go`, `server.go` | modified | session and global shells get `MUSTER_DATA_DIR` (REQ-20) |
| `internal/server/rail.go` | modified | `409 not_idle` (REQ-23) |
| `internal/tmux/tmux.go` | modified | scrubs `MUSTER_DATA_DIR` from the client env as `MUSTER_SESSION` is (REQ-19/20, edge 5) |
| `cmd/musterd/main.go` | modified | `WritePlugin` at start (warn on failure), absolute `DataDir` into `LaunchConfig`, `Version` into `cli.Streams`; the `-data-dir` default is untouched (REQ-1, REQ-22) |
| `internal/cli/call.go` | modified | `-data-dir` > `MUSTER_DATA_DIR` > default (REQ-21); `sessionID`/`sessionIDs` resolve `this` (REQ-25, 26) |
| `internal/cli/{cmd_session,cmd_group,cmd_terminal,state}.go` | modified | every session-id argument goes through `sessionID(s)`; `session note -append`; `session launch -plugin` (REQ-30, 31) |
| `internal/cli/cmd_misc.go`, `cli.go` | modified | `version` command, no route, no daemon (REQ-29) |
| `internal/cli/cmd_diff.go`, `help.go` | modified | `command.details` printed after flags; comment shape + example, tick key meaning + example (REQ-27, 28) |
| `internal/server/renderfix*.go` | modified | rig writes the plugin and sets `DataDir`; scenarios `launch-plugin-remembered`, `settings-tabs` |
| `web/render/fixtures/*.json` | regenerated | `make gen-render-fixtures` (Session `plugin`, repos `lastPlugin`, 2 new scenarios); `check` passes, 144 scenarios |

REQ-9..18, 34 are web-impl's. REQ-33 (canary runs Q to S): not done by me, see Handoff.

## Decisions

- design: plugin folder writer is `claudecode.WritePlugin` (remove then walk the embed), not `atomicfile` per file: the daemon is the folder's only writer and runs it once before serving; the plan's atomicfile hint dropped. `rg "go:embed" internal` found only `internal/webui`, which serves, not writes; matched no sibling.
- design: `MUSTER_DATA_DIR` name lives in `clientauth.DataDirEnvVar` (leaf package already shared by daemon and client, `rg "TokensFileName"`); tmux, server and cli import it. `MUSTER_SESSION` is declared twice (claudecode, tmux) today; I did not add a third.
- design: shell registry gets the data dir as a field `dataDir` set by `New` after construction instead of a constructor parameter, so the 10+ test call sites of `newShellRegistry` keep compiling. Writer: `New` before any request; readers: spawn paths; no guard needed (read-only after).
- design: `createSessionRequest.Plugin` is `json.RawMessage` (sibling: `GroupID`, kb:adr/connection-absent-vs-null-json-fields-decode-as-raw-message) to give the non-boolean its own message; `null` reads as false.
- design: `pastSessionsFeature`'s lookup interface renamed `claudeSessionLookup` and gained `PluginByClaudeSessionID`, answered from the in-memory registry (most recent `CreatedAt`, ties by id) rather than a SQL read per list; no store query was needed.
- design: `this` resolved in `sessionID` (cli/call.go) per argument, not by rewriting `c.p.pos`, because `this` is also valid note text. `-session` of `issue` is a flag, not an `<id>` argument: left alone.
- design: `command.details` field (cli.go) printed by `commandHelp`; matches `use`/`summary` being per-command strings. No sibling had a long help text.
- design: `Streams.Version` carries the binary version to `musterd version` (the ldflags var lives in `main`); a package global in `cli` would be shared mutable state.
- design: `session note -append` is client-side read (state) then PUT, as decided; `joinNote` separates the addition from an existing note by a blank line (`\n\n` after a note with no trailing newline, `\n` after one ending in one, nothing after a blank-line ending), and sets the text alone when the note is empty or whitespace.
- deviation: `musterd version` has no `routes`; `TestEveryCommandRowIsWellFormed` requires every command to have one. Sanctioned test change, see Handoff. → kb:adr/cli-version-needs-no-daemon-so-has-no-routes
- deviation: REQ-33 / D25 (canary runs Q to S use `BuildArgv`) not done: `test/canary/harness_plugin_test.go` is a test file, which the daemon-impl role may not edit; `BuildArgv` and `claudecode.PluginDir`/`PluginSettingsPath` are ready for it. → kb:adr/canary-plugin-runs-take-argv-from-buildargv
- Size: `internal/store/session.go` (567 lines), `internal/session/manager.go` (667) and `internal/tmux/tmux.go` were already past 500; I added 18, 25 and 3 lines. `ResumeLocked` tripped gocyclo 17 after the plugin check; split as `checkResumeInputs` (directory + plugin).
- `golangci-lint run --tests=false` reports only `scanInterrupt unused`, which is used by tests only (excluded by the flag), not by my diff.
- Edge 1/D27: the missing-plugin check runs in `checkLaunchRequest`/`checkResumeRequest` before the repo upsert, so nothing is written; a resume of an ended row checks in `ResumeLocked` before spawn.
- Verified by hand: scratch daemon wrote exactly the three plugin files under a data dir with a space (stale file removed by the rewrite is covered by `WritePlugin`'s remove, not probed); `musterd version` printed `musterd dev` with `MUSTER_DATA_DIR` set; `repos -json` showed `"lastPlugin":false` after launches without `-plugin`. A tmux session could not start in this sandbox (`no server running`), so argv/env/restart are not measured here; E1, E2, E6 and D3, D11, D12 carry them.
- doc-delta: protocol and launch spec already describe `plugin`; the cli spec should also say `musterd help diff comment|tick` show their shapes and `session launch -plugin` exists (REQ-27, 28, 31 are not in the Doc Delta). → delta: folded
- doc-delta: `internal/claudecode/CLAUDE.md`'s plugin gotcha is updated here (the plan's Doc upkeep item). → delta: folded

## Handoff

**Build status**: `go build ./...` exits 0; `go build -tags renderfix ./...` exits 0; `golangci-lint run --tests=false ./...` clean except the test-only `scanInterrupt unused` above; `go run -tags renderfix ./tools/renderfix check`: up to date (144 scenarios).

Test files the test agent must change (sanctioned breakage, not compiled or failing now):
- `internal/server/launcherpastlist_test.go`: `fakeAliveLookup` lacks `PluginByClaudeSessionID(string) (plugin, ok bool)`; the package's tests do not compile until it has it (and the `aliveClaudeSessionLookup` comments name the renamed `claudeSessionLookup`). Add D10 tests there.
- `internal/session/rail_unread_test.go` (`TestSetUnread_FromEveryReachableState`, set true from a non-idle state): the old clamp-to-clear is now `ErrNotIdle` (Protocol Contract, PUT unread, edge 12); and the `rail_test.go` neighbourhood pinning `204` for `unread: true` on a non-idle session now expects `409 not_idle`.
- `internal/cli/help_test.go` `TestEveryCommandRowIsWellFormed`: allow `version` an empty `routes`.
- `internal/cli/guard_test.go`: re-check; `version` adds no route.
- `test/canary/harness_plugin_test.go`: REQ-33/D25, take Q to S argv from `claudecode.BuildArgv(..., LaunchParams{PluginDataDir: f.dataDir})` and drop the hand-appended flags and the plugin copy (the daemon writes it via `claudecode.WritePlugin`).
- Wire-shaped fixtures built by hand in server tests (`sessionwire_test.go` etc.) now see `plugin` on the Session object.

## Fix Attempt 1 (pre-review)

**Failures addressed**: coordinator note: `internal/cli/call.go` cited a nonexistent `kb:adr/cli-this-names-the-session-a-command-runs-in`.
**Changes made**: citation corrected to `kb:adr/cli-this-names-the-current-session` (119aa470); `go tool kb check` and `kb refs` report 0 problems.
**Decisions**: no new `deviation:`, `design:` or `doc-delta:` line.
**Standing hand-back note**: `go vet ./internal/server` fails to compile its tests only because `fakeAliveLookup` in `internal/server/launcherpastlist_test.go` lacks `PluginByClaudeSessionID`; that is the sanctioned test-file break listed in Handoff, which the test agent repairs.

## Fix Attempt 1 (review cycle 1)

Commits: c921011b, d7f64bd5 (d36a905a carried only a log line).

**Failures addressed**: maintainability Major 1, Major 2, Minor 1, Minor 4, Minor 6; the developer's note-append decision, read from `plans/muster-plugin-harness/decisions/note-append-separator/decision.md` (kb:adr/cli-note-append-separated-by-blank-line); the stale `buildLaunchEnv` name in the `MusterSessionEnvVar` doc.

**Changes made**
- Major 1: `internal/cli/call.go` has one `parseList(list, parse)` loop; `numbers` and `sessionIDs` are one-line callers (`number` per group id, `sessionID` per session id). Signatures unchanged for every consumer.
- Major 2: `pluginOn`, `errPluginNotBoolean` and `checkPluginPresent` are gone. `decodePlugin(raw)` (absent key is false; else `decodeNullable[bool]`; a non-boolean is 400 "plugin must be a boolean") runs once per request, in `checkLaunchRequest` (launch) and `checkResumeRequest` (resume-from-list), right after `validate*Request`, so the error order is unchanged. Both return `(launchGroup, plugin bool, *launchError)` and `Launch`/`launchResume` read that value; no decode error is discarded. `validateLaunchRequest` and `validateResumeRequest` keep their signatures and no longer check `plugin`. The Resume action reads `sess.Plugin` from the row, unchanged. `rg 'pluginOn|errPluginNotBoolean|checkPluginPresent'` finds nothing.
- Minor 1: `call.version` removed from `internal/cli/call.go` and `cli.go`; `runVersion` reads `c.io.Version`.
- Minor 4: `pluginMissing` moved to `internal/server/launcherrors.go`, with a `msgPluginMissing` constant in the fixed-5xx block like its siblings.
- Note append: `joinNote` puts `\n\n` after a note with no trailing newline, `\n` after one ending in exactly one, nothing after one ending in a blank line, and the addition alone when there is no note.
- `internal/claudecode/settings.go`: doc names `(*sessionLauncher).launchEnv`.
- Usage string: `-append` help text in `internal/cli/cmd_session.go:80` now reads "add TEXT to the end of the note after a blank line"; `rg "on a new line"` finds no test pinning the old string. The CLI feature spec sentence is still for doc-reconcile.

**Repro**: `go test -race ./internal/server/` ok (plugin_harness_test.go's "plugin must be a boolean" on both paths); `golangci-lint run --tests=false ./...` reports only `scanInterrupt` unused in `internal/claudecode/interpret_transcript.go`, a file this branch does not touch.

**Decisions**
- design: `parseList` — `rg 'func (numbers|sessionIDs)' internal/cli` found the two loops themselves; matched `numbers`' shape with the parse func as the only difference.
- design: `decodePlugin` reuses `decodeNullable` (siblings `launchergroup.go` groupId, `note.go`); it sits in launcher.go beside `createSessionRequest`; the value travels as a return of the check functions, not a new request field, so there is no second copy to keep in sync.
- Minor 6 sizes: `launcher.go` 629 to 682: the growth is the plugin plumbing (`decodePlugin`, `requirePlugin`, `pluginDataDir`, `launchEnv` plugin args) that must sit beside the launch/resume bodies using it; moving `pluginMissing` and removing `pluginOn` cut 11 lines. `Launch` is back under funlen (the decode removed its extra statement); `ResumeLocked` funlen is pre-existing. `renderfix.go` 557 to 566: +9 lines for the scenario's one `plugin` option and the `WritePlugin` call its fixture daemon needs; a cohesive fixture builder. `cmd/musterd/main.go` 573 to 585: `WritePlugin` at start, `absDataDir`, and `Version` into `cli.Streams`, all composition-root wiring; a split would only move it.
- doc-delta: REQ-30 and the CLI feature spec say `-append` adds "on a new line"; shipped behaviour is a blank-line separator (kb:adr/cli-note-append-separated-by-blank-line). → delta: folded

**Handoff (sanctioned breakage)**: `internal/cli/plugin_harness_test.go` `TestNoteAppend` subtests `after a note ending without newline` (expects `old\nnew`, now `old\n\nnew`), `after a note ending in newline adds none` (one-newline note now gets one more `\n`; add a case for a blank-line ending adding none) and `text from standard input` (expects `old\npiped`, now `old\n\npiped`), per the decision file; E7 and D22 likewise assert the blank-line separator. These compile and fail by assertion; no test file fails to compile. Build: `go build ./...` exits 0.
