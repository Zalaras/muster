# Correctness review: cli-wrapper

**Plan**: cli-wrapper
**Verdict**: approved
**Cycle**: 1
**Pack**: kb: pack 22529 words (budget 30000)

## Requirements

| Req | Implemented | Tested | Status |
|-----|-------------|--------|--------|
| REQ-1 Dispatch | Yes — `cmd/musterd/main.go` `run` sends a non-dash first argument to `cli.Run` before `runDaemon`; positional after flags is `errExit{2}` from `parseFlags` before preflight; unknown word → `usagef` exit 2 | Yes — `dispatch_test.go` (D1, D2: no data dir created, exit 2/3, `-version` still reaches the daemon path) | pass |
| REQ-2 Finding the daemon | Yes — `client.go` `locate` reads `tokens.json` under `-data-dir` (default `cli.DefaultDataDir()`, now shared with `parseFlags`), cookie `muster_auth_<port>` | Yes — `TestRealAuthGuardAcceptsTheClientCookie` against a real `server.New` handler, `TestTwoDaemonsGetTheirOwnCookie` | pass |
| REQ-3 Command table | Yes — every row present; each body/query/path read against `docs/protocol.md` (sessions.create both forms + group keys, end/remove single and batch, restart, title/note null clear, pin/unread, sessions.group/order, groups.create/update/order/collapsed/delete, shell/shells/name/delete, reader + reader/file, diff ×6, models repeated `model`, prefs, update ×3, issue ×2) | Yes — `TestCommandTable`, a row per form (D10) | pass |
| REQ-4 Output | Yes — `call.emit` / `emitFailing`; `-json` writes the body unchanged | Yes — D11 in `TestCommandTable` (every row re-run with `-json`) | pass |
| REQ-5 Errors | Yes — envelope `message` → stderr exit 1; non-envelope → status + version hint exit 1; batch `failed` (top-level or `sessions.failed`) exit 1; usage exit 2; unreachable exit 3 | Yes — D4–D7, `TestUsageErrorsExit2WithOneLineAndNoRequest` | pass |
| REQ-6 Text and paths | Yes — `absDir`; `textArg`/`readSource` for argument, `-file`, stdin `-` | Yes — D8 `TestTextSources`, D12 | pass (see Note 3 on `issue file`) |
| REQ-7 Help | Yes — `help.go`; `help <cmd>` and `<cmd> -h` share `commandHelp`; group word alone lists the group; `musterd -h` usage mentions commands | Yes — D13, D21, `TestUsageTextMentionsCommands` | pass |
| REQ-8 Coverage guard | Yes — `routes.go` + `guard_test.go` scanning `internal/server/*.go` | Yes — D14 (passes today, fails on an added unowned route, no stale entry) | pass (see Minor 2) |
| REQ-9 Bypass | Yes — `-mode` sent as typed, no extra flag, nothing on stderr | Yes — table row "session launch new group and bypass sent as typed" asserts empty stderr | pass |
| INV-1 client only | Yes — no internal imports in `internal/cli` (D19 clean), reads only | Yes — D16 `TestACommandLeavesTheDataDirUntouched`, D2 | pass |
| INV-2 token private | Yes — no message formats the token or the dashboard URL | Yes — D15 (partial, see Minor 1) | pass |
| INV-3 one owner per rule | Yes — see V1 | Yes — `TestClientValidatesNothingTheDaemonValidates` | pass |
| INV-4 everything covered | Yes | Yes — over every literal mount | pass (see Minor 2) |
| DIAG | `kb:diagram/daemon-components` (cmd → cli; cli imports no internal package — true), `kb:diagram/containers` (cli container, cli → musterd HTTP, cli reads tokens.json — true), `kb:diagram/context` (shell as a second way in — true) | — | pass |

## Build & Tests

E2E tests: pass (22, scoped to 5 files: auth, claude-version, embedded, masthead-update-dot, resilience — the cycle's first run had one red `claude-version.spec.ts:57`, the re-run on the identical tree is green, see Note 1) · Daemon tests (race): pass (D20 `make test-race`, every package ok) · Daemon tests: pass (`go test ./cmd/musterd ./internal/cli` and the full `./...` inside D17) · Web tests: pass (3520 in 123 files) · Render tests: pass (565) · Daemon build: pass · Web build: pass · Lint: pass (golangci-lint 0 issues, web lint clean) · kb check: pass (735 records, 0 problems) · contrast, versions, render fixtures, e2e-lint, render-lint, features-scope, comments, comment ledger: pass · Size: WARN only (`parseFlags`, `runDaemon`, `TestCommandTable`, `main.go` 572 lines — `review-maintainability`'s) — all read from $GATES_LOG_DIR

## Acceptance Checks

| ID | Command | Result |
|----|---------|--------|
| D17 | `make check` | pass (`23-D17.log`: go test ./... ok, lint 0 issues, vitest 3520 passed, kb all checks pass, python suites OK) |
| D18 | `go build ./...` | pass (deduped to the gates' build line, `01-build.log` empty, exit 0) |
| D19 | `! rg -n '"github.com/Zalaras/muster/internal/(tmux\|store\|session\|server\|claudecode)"' internal -g '**/internal/cli/*.go' -g '!*_test.go'` | pass (`24-D19.log` empty) |
| D20 | `make test-race` | pass (`25-D20.log`, every package ok) |
| DOC | doc upkeep + Doc Delta vs what shipped | pass — plan closes no backlog entry (states so); the two Out-of-scope items are filed in `TODO.md` § Enhancements; seven `proposed` ADRs with `refs: plan:cli-wrapper` match what shipped; no `deviation:` lines; the log's one `doc-delta:` line (cli spec `go:` frontmatter) is applied (`16e99793`); each Doc Delta sentence holds against the code (Note 4) |

## Reviewer-Verified Criteria

| ID | Criterion | Result | Evidence |
|----|-----------|--------|----------|
| V1 | The client validates nothing the daemon validates (INV-3) | pass | Read every `run*` in `cmd_*.go`. Client-side refusals: argument count, non-numeric id/n/group/`-to`/`-pinned`/`-session`, `on\|off`, `none` only where the route takes null, `key=value` shape, `-clear` with text, `-file` with an argument, and the required `-model`/`-mode` (unless `-resume`), `-pinned`, `-title` — the last three are the table's non-bracketed flags, and `kb:adr/cli-validates-nothing-the-daemon-validates` names the launch pair explicitly. Model, mode, effort, scope, `-sessions`, prefs values, names, titles and comment JSON go through unchanged (`TestClientValidatesNothingTheDaemonValidates`). `session title/note <id>` reading an absent id prints `unknown session id` — no route is hit there, so there is no daemon message to defer to. |
| V2 | `musterd help` and each group's listing read clearly to someone who has not seen the API | pass | Built the binary and read `musterd help`, `musterd session`, `musterd session launch -h`, `musterd group delete -h`: one line per command with its positional shape, a group summary line, per-flag descriptions, the `-data-dir`/`-json`/`-h` sentence and the exit codes. Required flags are said to be required in their flag line, not in the usage line (Note 5). |
| V3 | No Claude-Code-format knowledge and no tmux call in the client | pass | `rg -n 'tmux\|hook_event\|rate_limits\|permission_mode\|session_id\|settings\.json\|settings\.local\|CLAUDE_CONFIG\|exec\.Command\|capture-pane\|transcript' internal/cli` → only `help.go:32`, the prose "sessions running in tmux". D19 clean; `internal/cli` imports stdlib only. |

## Hard-Rule Checklist

| # | Rule | Result |
|---|------|--------|
| 1 | Adapter boundary | pass — no Claude Code format in `internal/cli` or the `main.go` change; `permissionMode`/`resumeSessionId` are Muster protocol keys |
| 2 | Terminal-output state parsing | pass — `session pane` prints the daemon's display snapshot; nothing derives state |
| 3 | Blocking hook handler | pass — no hook path touched |
| 4 | Bare tmux | pass — no tmux invocation; preflight order in `runDaemon` unchanged, the positional check runs before it |
| 5 | Payload logging | pass — the client logs nothing |
| 6 | Empty-gauge dishonesty | pass — `usage` prints the daemon's object verbatim; null titles/branches print empty fields, not invented values |
| 7 | Session identity on `session_id` | pass — ids are Muster session ids |
| 8 | Settings trespass | pass |
| 9 | Real `claude` outside canary/probes | pass — tests use an `httptest` fake or the real server handler; no binary launched |

## Issues

### Critical

None.

### Major

None.

### Minor

1. **[daemon-tests]** D15 names "each error of D4 to D6", but `TestNoCommandOutputHoldsEitherToken` (`internal/cli/errors_test.go`) drives only envelope refusals (400/401/404/409), success, a missing `tokens.json` and a refused connection. The non-envelope branch (D6, `versionHint`) and the malformed-`tokens.json` branches are never checked for either token. A fix adds those answers (a non-envelope 404 body, and a `tokens.json` whose `dashboardUrl` carries the token but no usable host) to the token sweep. The risk is low because `versionHint` formats only the status integer, but the criterion is not yet met as written.
   id: internal/cli/errors_test.go:TestNoCommandOutputHoldsEitherToken:D6 branch unchecked | confidence: 88
2. **[daemon-tests]** The coverage guard sees only mounts whose pattern is a string literal. `mountedRoute` (`internal/cli/guard_test.go:16`) matches `mux.Handle("METHOD /…"`, and the ingest mounts (`internal/server/ingest.go:295-296`, `"POST "+claudecode.IngestHookPath(…)`) already slip past it. A future dashboard route built the same way would get no command and no failing test, which goes against INV-4's "over every mounted route, not a sample". A fix makes the scan fail when any `mux.Handle`/`mux.HandleFunc` call in `internal/server/*.go` has a pattern it cannot read, with the ingest file the one named exception (or the `"/"` static mount and ingest listed explicitly).
   id: internal/cli/guard_test.go:mountedRoute:non-literal mounts escape | confidence: 85

### Notes

1. **[note]** The cycle's first gate run failed `web/e2e/claude-version.spec.ts:57` (snapshot `claudeCode.status` was `"unknown"`, expected `"below"`); the re-run on the identical tree passed. This plan changed no server code, and its `main.go` change only touches dispatch, the default data dir and the positional check. The spec clicks the issue button right after `waitForHello`, while the version check runs after the daemon starts serving (`kb:adr/connection-claude-version-watched-and-pushed`). So the capture can race the check. That flake predates this plan, and no `TODO.md` entry names it; it is a candidate for the proposed backlog.
2. **[note]** The flag-then-command message only suggests the first positional. `musterd -data-dir /x state` prints `as in musterd state`, which loses the data dir. `as in musterd state -data-dir /x` would be the command the user meant. It is still one line and still exits 2 per D2.
3. **[note]** `issue file` takes its note from `-note` / `-note -` / `-note-file PATH` and its title from `-title` / `-title -`. REQ-6's `-file <path>` wording fits the one-text commands (`session title`, `session note`, `diff comment`). Here two texts share one command, so a separate `-note-file` is the reasonable reading, and the title has no file form. Giving both `-title -` and `-note -` reads stdin twice, and the second read is empty.
4. **[note]** Doc Delta, line 4: "Output is lines with the id first, raw text, or the daemon's JSON" does not mention the `id` (a bare new id) and `none` kinds that REQ-4 and `kb:adr/cli-output-kinds-and-exit-codes` define. It is incomplete, not false. doc-reconcile may want the fuller list when it promotes the line.
5. **[note]** Required flags (`session launch -model/-mode`, `session order -pinned`, `issue file -title`) are marked "required" in their flag description but are missing from the usage line (`Usage: musterd session order <id>... [flags]`).
6. **[note]** `connection` is under **Touches**. `cmd/musterd/main.go` now refuses a stray positional that was ignored before, and `-h` mentions commands. The connection spec's Startup sentence ("tmux is checked before anything else") still holds for daemon startup, and no `deviation:`/`doc-delta:` names connection, so no promotion is asked for.
