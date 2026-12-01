# Daemon Implementation: cli-wrapper

**Plan**: cli-wrapper
**Mode**: initial
**Pack**: kb: pack 10320 words (budget 30000)

## Changes

| File | Action | What and Why |
|------|--------|--------------|
| `internal/cli/cli.go` | created | `Run`, command registry, longest-path resolve, group word handling (REQ-1, REQ-3) |
| `internal/cli/parse.go` | created | Flag/positional parser; unknown dash tokens stay positional; `--` ends flags; `-h` anywhere |
| `internal/cli/client.go` | created | Reads `tokens.json`, port-named cookie, one HTTP call, envelope/version-hint errors (REQ-2, REQ-5) |
| `internal/cli/call.go`, `state.go`, `errors.go` | created | Per-run helpers: text sources (arg / `-file` / stdin `-`), id parsing, output (`emit`, batch `failed` -> exit 1), exit codes 0/1/2/3 |
| `internal/cli/cmd_session.go`, `cmd_group.go`, `cmd_terminal.go`, `cmd_diff.go` (diff, update, issue), `cmd_misc.go` (status, state, past, usage, prefs, models, repos, docs) | created | The command table, one `command` row per form with its `routes` (REQ-3, REQ-4, REQ-6, REQ-9) |
| `internal/cli/help.go` | created | `musterd help`, group listing, per-command help shared by `help <cmd>` and `<cmd> -h` (REQ-7) |
| `internal/cli/routes.go` | created | `CoveredRoutes()` and `LeftOutRoutes()` for the coverage guard (REQ-8) |
| `cmd/musterd/main.go` | modified | `run` dispatches a command word to `cli.Run` before any daemon step, else `runDaemon` (the old `run`); `errExit` carries exit codes 2/3; positional after flags is a usage error; `-h` says commands exist; data-dir default from `cli.DefaultDataDir` (REQ-1, REQ-7) |
| `README.md` | modified | "Command line" section (REQ-7) |

## Decisions

- Pasted greps: `rg -n "tokens.json|authCookie|func .*[Cc]ookie" internal --glob '!*_test.go' -l` found `internal/server/auth.go` (cookie name rule), `internal/server/renderfix.go`, `cmd/musterd/tokens.go` (writer of tokens.json). The client may not import `server` (D19), so the cookie name rule is restated in `internal/cli/client.go` (`cookieName`); D3's test against the real guard pins the two together.
- design: `internal/cli` is one package, a table of `command` rows (path, use, summary, flags, routes, run) split per resource across `cmd_*.go`. The same table drives dispatch, help and the coverage guard, so a command's route list, its help and its behaviour have one home. Nearest sibling shape: `cmd/musterd` `run(args, stdin, stdout, stderr)`; `cli.Run(ctx, args, Streams)` matches it so tests run commands in process. Package-level tables are read-only data (as `restoredSessionFields` in `internal/session/writeorder.go`).
- design: own tiny parser instead of `flag.FlagSet` — stdlib `flag` stops at the first positional, but the table puts flags after positionals (`diff tick <id> -add K`, `session order <id>… -pinned N`). `rg -n "flag.NewFlagSet" internal cmd` finds only the daemon's flags in `cmd/musterd/main.go`, which share nothing with a per-command parse.
- design: an unknown `-x` token is a positional, not a flag error, so text beginning with `-` can be an argument (D8); a misspelt flag then surfaces as a surplus or missing argument. `--` is accepted too.
- design: `call.emit(reply, human)` is the one output path: `-json` writes the daemon's body unchanged, otherwise `human`. Multi-request commands (`terminal new -name`) print the creating call's body. `emitFailing` (batch end/remove/restart, `group delete`) always prints the daemon's body and exits 1 if top-level or nested `sessions.failed` is non-empty.
- design: `DefaultDataDir()` now lives in `internal/cli` and `parseFlags` calls it (one owner of the default, REQ-2 "same default as the daemon's").
- design: no shared state; the client is single-goroutine and keeps nothing between runs. Size: `main.go` was already over 500 lines and `parseFlags` over funlen before this change; no new warning in `internal/cli`.
- Text output: `session note`, `session pane`, `docs read` print the text raw with no added newline; `session title`, ids, URL, status end with a newline. `issue capture` prints the id line then the markdown.
- `docs list` prints absolute paths (plan, then directory files joined to the session directory, then scratchpad files) so a line can be passed back to `docs read`; `-json` gives the daemon's body.
- `prefs set`: `true`/`false` are sent as booleans, anything else as a string (the daemon refuses a wrong type).
- Client-side rejections, all shaping only: non-numeric id, `on|off`, missing/surplus argument, `session launch` without `-model`/`-mode` (unless `-resume`), `session order` without `-pinned`, `issue file` without `-title`, `-clear` combined with text, `key=value` shape. Everything else goes to the daemon.
- `session launch -group N | -new-group NAME` ride the launch request's `groupId`/`newGroup` (documented in the protocol), not a second call.
- `session title <id>` / `note <id>` for an id absent from state print `unknown session id` and exit 1 (the client's own check, since no daemon route is hit).
- doc-delta: `internal/cli` exports `CoveredRoutes()` and `LeftOutRoutes()`; the cli spec's `go:` frontmatter (empty at approval) should list `internal/cli/**`.
- Measured against a scratch daemon (tmux `-S` socket in a scratch dir, killed and removed afterwards): `status`, `session list`, `group create/list/delete`, `prefs`, `prefs set` (refusal printed with exit 1), `models`, `session end 1 2` (batch, exit 0), `update check` (daemon message, exit 1) all worked with the cookie from `tokens.json`; stopped daemon gave `musterd is not running at 127.0.0.1:55736`, exit 3; `musterd foo` and `musterd -port 9 state` exit 2; `ls -lT data | md5` identical before and after a command; the UI token is absent from `state` output (`grep -c` = 0).
- No REQ deliberately skipped. REQ-9: `-mode` value sent as typed, no warning.

## Handoff

**Build status**: `go build ./...` exits 0; `make lint` 0 issues; `go vet` clean; `go test -race ./cmd/musterd/` passes; D19 grep clean.

Test files: None needed from me. New tests (all test agents'): `internal/cli/*_test.go` for D3-D16, D21 and the coverage guard, which may import `internal/server` and read route literals from `internal/server/*.go` against `cli.CoveredRoutes()` + `cli.LeftOutRoutes()`.

## Fix Attempt 1 (pre-review fix)

**Failures addressed**: `make check-kb` red: README.md:99 `musterd -mode` / `musterd -model` flag refs missing.
**Changes made**: README "Command line" example reworded to `musterd session launch` with no client flags in the backticked token. `make check-kb` now: `kb: 735 records, 31 features, 0 problem(s)` / `kb: all checks pass`.
**Decisions**: none.

## Fix Attempt 1 (review cycle 1)

**Failures addressed**: Maintainability Major 1 (tokens file twice), Major 2 (cookie rule copied), Minor 1 (cause discarded), Minor 2 (resource in wrong file), Minor 3 (help table twice), Minor 4 (runStatus reads cache).

**Changes made**
- New `internal/clientauth/clientauth.go`: `TokensFileName`, `TokensFile` (dashboardUrl, uiToken, ingestToken), `CookieBaseName`, `CookieName(host)`. Imports only `net`.
- `cmd/musterd/tokens.go`: `writeTokensFile` uses `clientauth.TokensFile`/`TokensFileName`. `internal/server/auth.go`: `authCookieNameForHost` delegates to `clientauth.CookieName`; `cookieBaseName` aliases the shared const (still read by `requireCookie`'s legacy path, `renderfix.go` and tests). `internal/cli/client.go`: `locate` uses both; local copies deleted.
- `exitError` now holds `err error` with `Unwrap`; constructors build it with `fmt.Errorf`, so `%w` in a format keeps the cause. Sites wrapping a cause: client.go ReadFile, Unmarshal, NewRequest, unreachable (x2); call.go body marshal, Abs, ReadFile, two stdin reads. Exit codes unchanged; the bare `exitError{code: ExitRefused}` still prints nothing.
- Files: `cmd_update.go`, `cmd_issue.go` (from cmd_diff.go), `cmd_docs.go` (from cmd_misc.go); each resource's table and run functions now sit in a file named for it.
- `help.go`: `writeCommandList` is the one label/summary layout, used by `overallHelp` and `groupHelp`.
- `runStatus` resolves the host via `c.daemon()` before sending.

**Blast radius**: `rg 'cookieBaseName|authCookieNameForHost'` consumers (auth.go requireCookie, renderfix.go, server tests) behave identically; server tests pass (`go test -race ./internal/server` ok). Repro greps now: `"tokens.json"`/`type tokensFile` only in clientauth; `muster_auth` only in clientauth.

**Decisions**
- design: new package `internal/clientauth` because server, cmd/musterd and cli all need one definition and cli may not import server (D19); `rg 'package.*auth' internal` found nothing to reuse. Server keeps `cookieBaseName` as an alias, not a second definition.
- design: kept `exitError`'s shape, added cause/Unwrap rather than a new error type.
- doc-delta: new package `internal/clientauth` needs a feature glob (cli, connection) and a node plus edges on kb:diagram/daemon-components (cmd/musterd, internal/server, internal/cli -> clientauth). New files `internal/cli/cmd_update.go`, `cmd_issue.go`, `cmd_docs.go` fall under the cli glob.
- Error text for the missing-tokens case gains a trailing `(open ...: no such file or directory)`.

## Handoff (fix 1)
Build exits 0. Sanctioned test breaks (symbols moved to clientauth): `internal/cli/errors_test.go` (`tokensFileName` line 47, 98; `cookieName` lines 55-57 -> `clientauth.CookieName`) and `internal/cli/helpers_test.go` (`tokensFileName` line 89 -> `clientauth.TokensFileName`). Possibly messages asserted on exitError `.msg` field if any test touches it. `golangci-lint run --tests=false ./...` reports only `internal/claudecode/interpret_transcript.go:37 scanInterrupt unused`, in a file I did not touch.

## Fix Attempt 2 (review cycle 2)

**Failures addressed**: Correctness Minor 1, a present but unreadable `tokens.json` reported as never run.
**Changes made**: `locate` in `internal/cli/client.go` uses the "has not run" wording only when the read error is `fs.ErrNotExist`; any other read failure reports `cannot read tokens.json in <dir>: <cause>`. Both stay exit 3 (the only caller of the changed branch is `locate`).
**Repro, built binary, mode-0 tokens.json**: `cannot read tokens.json in …: open …/tokens.json: permission denied`, exit 3. Missing file: `no tokens.json in …: Muster has not run with that data directory (… no such file or directory)`, exit 3. `go build ./...` exit 0; `make lint`: 0 issues.
**Decisions**: none.
