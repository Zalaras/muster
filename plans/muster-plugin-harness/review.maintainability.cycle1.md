# Maintainability review: Muster plugin harness

**Plan**: muster-plugin-harness
**Verdict**: needs-changes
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

3. **[daemon-impl]** `internal/claudecode/plugin.go:30` `WritePlugin` does `os.RemoveAll` on `<data-dir>/plugin/` and then rewrites every file non-atomically on every daemon start. Its sibling writer in the same package, `WriteWrapperScripts` → `writeScriptAtomically` (`settings.go:367-373`, `atomicfile.Write`), replaces atomically and skips an unchanged write. kb:adr/ingest-wrapper-scripts-replaced-atomically gives the reason: live Claude sessions outlive a daemon restart and read those files while it rewrites them (#54). The design line's reason ("the daemon is the folder's only writer and runs it once before serving") is about writers. The sibling's reason is about readers, and that reason applies here. A plugin-on session re-adopted across a restart or update holds `--plugin-dir`/`--settings` pointing at this folder. Between the `RemoveAll` and the rewrite, `settings.json` and `skills/cli/SKILL.md` are absent or partly written. Whether Claude Code re-reads either file mid-session (a skill body on invocation, a settings file on change) is an inference I have not measured, hence the confidence. What a fix must make true: a running session that reads the plugin folder during a daemon start sees a complete old or new copy of each file. An unchanged plugin is not rewritten. Alternatively, Decisions states why this folder's readers differ from the wrapper scripts'.
   id: internal/claudecode/plugin.go:WritePlugin:non-atomic beside atomic sibling | confidence: 70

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
