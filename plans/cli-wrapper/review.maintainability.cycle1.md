# Maintainability review: cli-wrapper

**Plan**: cli-wrapper
**Verdict**: needs-changes
**Cycle**: 1
**Pack**: kb: pack 8623 words (budget 30000)
**Scope**: 14 files from `git diff main...HEAD -- cmd internal web/src ':!*_test.go' ':!*.test.ts'` (cmd/musterd/main.go + 13 new files in internal/cli)

## Files

| File | Siblings opened | design: line | Size warnings | Result |
|------|-----------------|--------------|---------------|--------|
| cmd/musterd/main.go | tokens.go, update.go (`errRestart`), main.go on `main` | yes (DefaultDataDir moved; size reason) | funlen `parseFlags` 58, `runDaemon` 48; filelen 572 — reason holds (pre-existing; `runDaemon` is the old `run` body unchanged) | pass (note) |
| internal/cli/cli.go | rest of internal/cli; `cmd/musterd/main.go` `run` | yes (command table) | none | pass |
| internal/cli/client.go | `cmd/musterd/tokens.go`, `internal/server/auth.go` | partial (cookie restatement explained; tokens shape not) | none | Major 1, Major 2, Minor 1 |
| internal/cli/errors.go | `cmd/musterd/main.go` error path | yes (exit codes, via `emit`/`emitFailing` line) | none | Minor 1 |
| internal/cli/call.go | cmd_*.go callers | yes (`call.emit` one output path) | none | Minor 1 |
| internal/cli/parse.go | `cmd/musterd/main.go` `flag.NewFlagSet` | yes (own parser, reason holds) | none | pass |
| internal/cli/routes.go | guard_test.go | yes (doc-delta line) | none | pass (note) |
| internal/cli/state.go | cmd_*.go callers | covered by table design line | none | pass |
| internal/cli/help.go | cli.go | covered by table design line | none | Minor 3 |
| internal/cli/cmd_session.go | cmd_group.go, cmd_terminal.go | yes (per-resource split) | none | pass |
| internal/cli/cmd_group.go | cmd_session.go | yes | none | pass |
| internal/cli/cmd_terminal.go | cmd_session.go | yes | none | pass |
| internal/cli/cmd_diff.go | cmd_session.go, cmd_misc.go | yes ("split per resource") — contradicted | none | Minor 2 |
| internal/cli/cmd_misc.go | cmd_diff.go, call.go | yes ("split per resource") — contradicted | none | Minor 2, Minor 4 |

## Issues

### Critical

None.

### Major

1. **[daemon-impl]** The `tokens.json` handoff now has two owners: its file name and JSON shape are declared once by the writer and again by the reader, and nothing ties them together. Cites `docs/conventions.md` § Design "One owner per concept" ("A piece of state, a wire shape, a rule has one home; everything else asks it. Two places that must agree will not.") and "Reuse before add". Decisions' pasted grep found `cmd/musterd/tokens.go` as the writer but gives no reason for restating its shape, and `cmd/musterd` already imports `internal/cli`, so no layering rule stands in the way of a single definition.
   ```
   $ rg -n '"tokens.json"|tokensFileName|type tokensFile' cmd internal --glob '!*_test.go'
   cmd/musterd/tokens.go:54:type tokensFile struct {
   cmd/musterd/tokens.go:74:	path := filepath.Join(dataDir, "tokens.json")
   internal/cli/client.go:18:	tokensFileName = "tokens.json"
   internal/cli/client.go:37:type tokensFile struct {
   ```
   Writer `cmd/musterd/tokens.go:54` `tokensFile{DashboardURL `json:"dashboardUrl"`; UIToken `json:"uiToken"`; IngestToken …}` and reader `internal/cli/client.go:37` `tokensFile{DashboardURL `json:"dashboardUrl"`; UIToken `json:"uiToken"`}`. A fix must make true: the tokens file's name and the JSON keys for the dashboard URL and UI token are declared in one place, and both `writeTokensFile` and `locate` use that declaration, so renaming a key or the file cannot leave the client reading a file the daemon no longer writes.
   id: internal/cli/client.go:tokensFile:second tokens file shape | confidence: 85

2. **[daemon-impl]** The auth cookie's name rule is copied word for word from the server into the client: `cookieBaseName = "muster_auth"` and the `net.SplitHostPort` → `_<port>` logic appear in both `internal/server/auth.go:12,22` (`func authCookieNameForHost(host string) string`) and `internal/cli/client.go:19,42` (`func cookieName(host string) string`). Cites `docs/conventions.md` § Design "Reuse before add" ("What it finds is reused or generalised, never copied, whatever Decisions says") and "One owner per concept". Decisions gives a real constraint (D19 bans `internal/cli` from importing `internal/server`) and says a D3 test keeps the two in line. That constraint rules out *importing the server*, not *one shared definition*. The convention names that case directly: generalise, don't copy. A test that catches the two drifting apart does not make the rule have one home.
   ```
   $ rg -n 'muster_auth|func .*[Cc]ookie|cookieName' internal cmd --glob '!*_test.go'
   internal/server/auth.go:12:const cookieBaseName = "muster_auth"
   internal/server/auth.go:22:func authCookieNameForHost(host string) string {
   internal/cli/client.go:19:	cookieBaseName = "muster_auth"
   internal/cli/client.go:42:func cookieName(host string) string {
   ```
   A fix must make true: there is exactly one definition of the cookie base name and the host→cookie-name rule. The server and the client both call it, and `internal/cli` still imports none of the packages D19 bans. If this adds a package, it must show up as a node and edges on `kb:diagram/daemon-components`, which is the doc owner's job.
   id: internal/cli/client.go:cookieName:copied cookie name rule | confidence: 80

### Minor

1. **[daemon-impl]** The client's error path throws away the underlying cause, unlike its siblings, which wrap with `%w`. Cites `docs/conventions.md` § Go "Errors: wrap with `fmt.Errorf("…: %w", err)`; no silent failures". `exitError` (`internal/cli/errors.go:15`) has no cause and no `Unwrap`, and every constructor site drops the `err` it was handed: `client.go:51` (any `os.ReadFile` failure, permission denied included, is reported as "no tokens.json … Muster has not run with that data directory"), `client.go:95`, `call.go:64`, `call.go:170`, `call.go:180`, `call.go:186`, `call.go:214`. Compare `cmd/musterd/tokens.go:76` `fmt.Errorf("writing %s: %w", path, err)`. A fix must make true: where a Go error caused the failure, its text reaches stderr (and `errors.Is`/`As` reach it), and the exit code mapping stays the same.
   id: internal/cli/errors.go:exitError:cause discarded | confidence: 80

2. **[daemon-impl]** File names in `internal/cli` no longer say what is inside them. `cmd_diff.go` holds `updateCommands` (`:143`) and `issueCommands` (`:200`) along with their run functions and `noteText`. `cmd_misc.go` holds `docsCommands` (`:274`) and `readerPaths` (`:232`). Decisions' `design:` line says the table is "split per resource across `cmd_*.go`", and `cmd_session.go`, `cmd_group.go` and `cmd_terminal.go` follow that. A newcomer looking for `musterd update apply` or `musterd issue file` would not open `cmd_diff.go`. Cites § Design "Match the siblings". A fix must make true: each resource's command table and its run functions live in a file named for that resource, or the `design:` line states the grouping that is actually used.
   id: internal/cli/cmd_diff.go:updateCommands:resource in wrong file | confidence: 90

3. **[daemon-impl]** `internal/cli/help.go` has the aligned command-list block twice: `overallHelp` (`:38-46`) and `groupHelp` (`:55-63`) each compute `width = max(width, len(cmd.name()+" "+cmd.use))` over a command slice and then print `"  %-*s  %s\n"` with the same label. Cites § Design "Reuse before add" (`rg -n 'width = max\(width' internal/cli` → `help.go:41`, `help.go:58`). A fix must make true: the label-and-summary column layout for a list of commands exists once, so the two help views cannot drift apart in format.
   id: internal/cli/help.go:overallHelp:duplicated command table | confidence: 85

4. **[daemon-impl]** `runStatus` (`internal/cli/cmd_misc.go:83`) reads `c.d.host` directly. It only works because `c.send` filled the cache as a side effect. Everywhere else the daemon is reached through `c.daemon()` (`call.go:39`), which is the one accessor that resolves it. Moving that line above the `send`, or reusing `runStatus`'s shape elsewhere, gives a nil dereference. Cites § Design "Match the siblings" (seam: one accessor). A fix must make true: the host comes from an accessor that does not depend on a request having been sent first.
   id: internal/cli/cmd_misc.go:runStatus:reads unset cache field | confidence: 75

### Notes

1. **[note]** Each command row names its route twice: once in `routes` (for the coverage guard and help) and once in the path that `run` builds (e.g. `cmd_session.go:36` `"POST /api/sessions/{id}/resume"` vs `:194` `sessionPath(…, "/resume")`). `TestCommandTable` pins what is sent. Nothing pins that the declared route is the one that gets sent, so the two can drift apart without anything failing. That makes the "one home" claim weaker than the `design:` line says. Whether this needs a test is `review-work`'s call.
2. **[note]** `DefaultDataDir()` (the daemon's own default) now lives in the client package `internal/cli/client.go:23`, and `cmd/musterd/main.go:159` calls it. The Decisions line gives the reason (one owner, and `cmd` → `cli` is the only direction possible). It holds, but someone looking for the daemon's data-dir default will be surprised to find it in the client.
3. **[note]** There are three readers for "text from an argument, a file flag or stdin": `textArg` (`call.go:193`, positional plus `-file`), `flagText` (`call.go:207`, a flag value of `-`), and `noteText` (`cmd_diff.go:282`, `-note` plus `-note-file`). All three go through `readSource`, so the logic is shared, but the user-facing flag spellings differ (`-file` vs `-note-file`). That is a product question, not a shape defect.
4. **[note]** `errExit` (`cmd/musterd/main.go:89`) has the same shape as its sibling `errRestart` (`cmd/musterd/update.go:21`), and `main` handles both the same way. Fine.
5. **[note]** Size: the `funlen` hits on `parseFlags` and `runDaemon` and `main.go`'s 572 lines were already there (`main` was 542 lines, and `runDaemon` is the old `run` body unchanged). The reason in Decisions holds. `TestCommandTable` (175 lines) is a table of rows, which § Design asks for in tests. No `dupl` hit on the branch.
6. **[note]** No shared state: the client runs on a single goroutine and the package-level command tables are read-only, as the `design:` line says. No guard is needed.
7. **[note]** `kb:diagram/daemon-components` already draws `internal/cli` and the `cmd → cli` edge. If the fix for Major 2 adds a package, that is a new node and edges. The DIAG row belongs to `review-work`.
