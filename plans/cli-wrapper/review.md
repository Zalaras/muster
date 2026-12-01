# Review: cli-wrapper

**Plan**: cli-wrapper
**Verdict**: approved
**Cycle**: 2
**Gates**: 0 failed
**Parts**: code, maintainability | skipped: browser
**Part verdicts**: code approved, maintainability approved

_Merged by orch-state.py merge-review; the verdict is computed from the parts and the gate run, never edited by hand._

## Correctness review

# Correctness review: cli-wrapper

**Plan**: cli-wrapper
**Part verdict**: approved
**Cycle**: 2
**Pack**: kb: pack 22565 words (budget 30000)
**Scope**: delta `git diff 5f2c771d..HEAD`: `internal/clientauth` (new), `cmd/musterd/tokens.go`, `internal/server/auth.go`, `internal/cli/{client,call,errors,help,cmd_misc}.go`, the pure moves into `cmd_update.go`, `cmd_issue.go` and `cmd_docs.go`, the tests `errors_test.go`, `guard_test.go`, `helpers_test.go` and `clientauth_test.go`, the `kb:diagram/daemon-components` node and edges, and the connection `go:` glob.

## Requirements

| Req | Implemented | Tested | Status |
|-----|-------------|--------|--------|
| REQ-1 Dispatch | Yes (not touched by the delta) | Yes (D1, D2) | pass |
| REQ-2 Finding the daemon | Yes. `locate` now takes the file name, the JSON shape and the cookie rule from `internal/clientauth`, which `writeTokensFile` and `authCookieNameForHost` also use. | Yes. `TestRealAuthGuardAcceptsTheClientCookie` against the real `server.New` guard, `TestTwoDaemonsGetTheirOwnCookie`, and `clientauth_test.go` (`TestCookieName` and `TestTokensFileKeys` pin the file name and the three JSON keys). | pass |
| REQ-3 Command table | Yes. The `update`, `issue` and `docs` rows moved without change. I checked the moved hunks line for line, and the only edit is `runStatus` resolving the host through `c.daemon()`. | Yes (`TestCommandTable`, D10) | pass |
| REQ-4 Output | Yes (not touched) | Yes (D11) | pass |
| REQ-5 Errors | Yes. The exit-code mapping is unchanged. Messages now carry their cause on one line, for example `musterd is not running at 127.0.0.1:1: Get "http://127.0.0.1:1/api/state": dial tcp 127.0.0.1:1: connect: connection refused` (exit 3, measured). | Yes. D4–D7, plus `TestExitErrorKeepsItsCause`: each constructor keeps its code and its `errors.Is` cause, and a bare `exitError` prints nothing. | pass (see Minor 1) |
| REQ-6 Text and paths | Yes. The `readSource`, `flagText` and `absDir` failures now wrap their cause. | Yes (D8, D12) | pass |
| REQ-7 Help | Yes. `writeCommandList` is now the only layout code, shared by `overallHelp` and `groupHelp`. I ran the built binary: `musterd help`, `musterd update` and `musterd issue file -h` print the same columns as in cycle 1 and exit 0. | Yes (D13, D21) | pass |
| REQ-8 Coverage guard | Yes. `scanMounts` now also reports any `mux.Handle`/`HandleFunc` whose pattern it cannot read. The `"/"` static mount and `ingest.go` are the two named exceptions. | Yes. `TestEveryMountedRouteHasACommandOrAReason` asserts that nothing is unreadable today, and `TestScanFlagsAMountItCannotRead` shows that a concatenated pattern and a variable pattern are both flagged. | pass |
| REQ-9 Bypass | Yes (not touched) | Yes | pass |
| INV-1 client only | Yes. `internal/cli` now imports `internal/clientauth`, which imports only `net`, and no package that D19 bans. | Yes (D16, D2) | pass |
| INV-2 token private | Yes. The wrapped causes cannot carry a token. The request URL holds the base, the path and the user's query, never the cookie. The `url.Parse` error that would echo `dashboardUrl` is deliberately left unwrapped. `json` errors quote at most one character. | Yes. D15 is now met as written: `TestNoTokenInNonEnvelopeAnswers` covers the D6 branch (4 bodies × 2 commands × with and without `-json`), and `TestNoTokenInMalformedTokensFiles` covers six malformed files, each with and without `-json`. | pass |
| INV-3 one owner per rule | Yes (no validation changed) | Yes | pass |
| INV-4 everything covered | Yes. The guard now fails on a mount it cannot read, not only on a literal it has no owner for. | Yes | pass |
| DIAG | `kb:diagram/daemon-components`: the new `internal/clientauth` node sits in "Shared primitives", with edges cmd→clientauth ("writes the tokens file"), cli→clientauth and server→clientauth. Each edge matches an import in `tokens.go`, `client.go` and `auth.go`, and no other import exists (`rg clientauth --glob '!*_test.go'`). `kb:diagram/containers` and `kb:diagram/context` are unaffected. | — | pass |

## Build & Tests

E2E tests: pass (22, scoped to 5 files: auth, claude-version, embedded, masthead-update-dot, resilience; `claude-version.spec.ts` is green this run) · Daemon tests (race): pass (D20 `go test -race -count=1 ./...`, every package ok, `internal/clientauth` included) · Daemon tests: pass (`02-test.log`: cmd/musterd, internal/cli, internal/clientauth, internal/server ok; full `./...` inside D17) · Web tests: pass (3520 in 123 files) · Render tests: pass (565) · Daemon build: pass · Web build: pass · Lint: pass (golangci-lint 0 issues; web lint clean) · kb check: pass (735 records, 0 problems) · contrast, versions, render fixtures, e2e-lint, render-lint, features-scope (cli in Features, connection in Touches), comments, comment ledger: pass · Size: WARN only (`parseFlags`, `runDaemon`, `TestCommandTable`, `main.go` 572 lines; these are `review-maintainability`'s) — all read from $GATES_LOG_DIR (0 failed lines)

## Acceptance Checks

| ID | Command | Result |
|----|---------|--------|
| D17 | `make check` | pass (`23-D17.log`: go test ./... every package ok incl. `internal/clientauth`, lint 0 issues, vitest 3520 passed, contrast/e2e-lint/render-lint/versions/render fixtures clean, kb all checks pass, python suites OK) |
| D18 | `go build ./...` | pass (deduped to the gates' build line; `01-build.log` empty, exit 0) |
| D19 | `! rg -n '"github.com/Zalaras/muster/internal/(tmux\|store\|session\|server\|claudecode)"' internal -g '**/internal/cli/*.go' -g '!*_test.go'` | pass (`24-D19.log` empty; the new `internal/clientauth` import is outside the banned set) |
| D20 | `make test-race` | pass (`25-D20.log`, `go test -race -count=1 ./...`, every package ok) |
| DOC | doc upkeep + Doc Delta vs what shipped | pass. The plan closes no backlog entry. The seven `proposed` cli ADRs with `refs: plan:cli-wrapper` still describe what shipped, and the cookie and tokens-file ADR holds word for word, now with one definition behind it. Neither log has a `deviation:` line. The fix log's `doc-delta:` line (clientauth glob, diagram node and edges) is applied in `317ff269` (connection `go:` glob, `daemon-components` node and three edges). Every Doc Delta sentence still holds against the code. `proposed-backlog.md` carries cycle 1's flake note. |

## Reviewer-Verified Criteria

| ID | Criterion | Result | Evidence |
|----|-----------|--------|----------|
| V1 | The client validates nothing the daemon validates (INV-3) | pass | The delta adds no client-side refusal. `runIssueFile`/`runIssueCapture`/`runUpdate*`/`runDocs*` are byte-identical moves, as the `cmd_diff.go`/`cmd_misc.go` removals against the `cmd_issue.go`/`cmd_update.go`/`cmd_docs.go` additions show. The only other `run*` change is `runStatus` calling `c.daemon()`. Cycle 1's reading of every `run*` stands. |
| V2 | `musterd help` and each group's listing read clearly to someone who has not seen the API | pass | I rebuilt the binary and read `musterd help`, `musterd update` and `musterd issue file -h`. The output is unchanged from cycle 1: aligned label and summary, a group summary line, flag descriptions and exit codes. |
| V3 | No Claude-Code-format knowledge and no tmux call in the client | pass | `rg -n 'tmux\|hook_event\|rate_limits\|permission_mode\|session_id\|settings\.json\|settings\.local\|CLAUDE_CONFIG\|exec\.Command\|capture-pane\|transcript' internal/cli internal/clientauth --glob '!*_test.go'` → only `help.go:32` (prose "sessions running in tmux"). `internal/clientauth` holds Muster's own tokens file and cookie, not Claude Code's format. |

## Hard-Rule Checklist

| # | Rule | Result |
|---|------|--------|
| 1 | Adapter boundary | pass. `internal/clientauth` knows only Muster's `tokens.json` and `muster_auth_<port>`, with no Claude Code format. |
| 2 | Terminal-output state parsing | pass (not touched) |
| 3 | Blocking hook handler | pass. No hook path is touched, and `ingest.go` is unchanged. |
| 4 | Bare tmux | pass. The delta has no tmux invocation. |
| 5 | Payload logging | pass. The client logs nothing, and the wrapped causes carry no request body. |
| 6 | Empty-gauge dishonesty | pass (not touched) |
| 7 | Session identity on `session_id` | pass (not touched) |
| 8 | Settings trespass | pass |
| 9 | Real `claude` outside canary/probes | pass. The new tests use `httptest`, temp dirs and the real server guard, and launch no binary. |

## Delta

| Prior issue (id) | Status | Fix commit | Verified how |
|---|---|---|---|
| none | — | — | Cycle 1's correctness part had no Critical or Major. Its two Minors (the D15 token sweep and non-literal mounts) are for the orchestrator to check. For what it is worth, both are addressed in `ce3fdc12`; see the INV-2 and INV-4 rows. |

No `counter:`/`refute:` was carried in the prompt.

## Issues

### Critical

None.

### Major

None.

### Minor

1. **[daemon-impl]** A `tokens.json` that exists but cannot be read is still reported as never having run. `locate` (`internal/cli/client.go:38-40`) wraps every `os.ReadFile` failure in `"no %s in %s: Muster has not run with that data directory (%w)"`. Measured on this tree with a mode-0 `tokens.json`:
   ```
   $ musterd state -data-dir …/perm
   no tokens.json in …/perm: Muster has not run with that data directory (open …/perm/tokens.json: permission denied)
   exit 3
   ```
   The cause now reaches stderr, which is what cycle 1's maintainability Minor asked for. But the line both states that the file is absent and quotes a cause saying it is present. A fix must make true: the "has not run" wording appears only when the cause is `fs.ErrNotExist`, and any other read failure names the file and its cause without claiming Muster never ran there. Exit 3 stays.
   id: internal/cli/client.go:locate:permission denied reads never-run | confidence: 95
2. **[daemon-tests]** The subtest title `TestExitErrorKeepsItsCause/unreadable tokens file is not reported as never run` (`internal/cli/errors_test.go`) claims a property its body never asserts. The body checks `ErrorIs(fs.ErrPermission)`, `NotErrorIs(fs.ErrNotExist)` and that stderr contains `permission denied`, but it never checks that stderr lacks `has not run`. The output above shows that it does contain it, and the test is green. A fix must make true: the subtest asserts `NotContains(res.stderr, "has not run")`, which goes red until Minor 1 lands.
   id: internal/cli/errors_test.go:TestExitErrorKeepsItsCause:title asserts unchecked claim | confidence: 95

### Notes

1. **[note]** `connection` stays under **Touches**, and I think that is right. The delta moves the cookie rule and the tokens-file shape into `internal/clientauth`, under connection's `go:` glob, and `internal/server/auth.go` now delegates to it. Behaviour is byte-identical: the same names and keys, and `TestCookieName` and `TestTokensFileKeys` pin them. The only connection doc change is frontmatter. No promotion to Features is asked for.
2. **[note]** The accepted `kb:adr/connection-auth-cookie-named-by-port` lists `files: [internal/server/auth.go]`. The rule's one definition is now `internal/clientauth/clientauth.go`, so `kb for internal/clientauth/clientauth.go` does not surface that ADR. `auth.go` still applies the rule, so the record is not false. This is doc-reconcile's call if it wants the governed-files list to follow.
3. **[note]** The guard's `ingest.go` exception covers the whole file. A future non-literal dashboard route added to `ingest.go` would escape the unreadable-mount check, although a literal one would still be caught by `mountedRoute`. The plan scopes out only `/ingest/`, so a per-line exception for the two `claudecode.Ingest*Path` mounts would be tighter. The guard as written meets INV-4 for today's tree.
4. **[note]** `proposed-backlog.md`'s flake entry says "this branch does not touch … the server code it exercises". As of `c3d7ba50` the branch does touch `internal/server/auth.go`, which every E2E spec passes through. The change only delegates the name rule, and the spec was green in this cycle's run, so the entry still holds as a pre-existing flake. Only that wording is now slightly out of date.

## Maintainability review

# Maintainability review: cli-wrapper

**Plan**: cli-wrapper
**Part verdict**: approved
**Cycle**: 2
**Pack**: kb: pack 8659 words (budget 30000)
**Scope**: delta, `git diff 5f2c771d..HEAD -- cmd internal web/src ':!*_test.go' ':!*.test.ts'`: 12 non-test files (cmd/musterd/tokens.go, internal/clientauth/clientauth.go (new), internal/server/auth.go, internal/cli/{call,client,errors,help,cmd_diff,cmd_misc,cmd_docs (new),cmd_issue (new),cmd_update (new)}.go)

## Delta

| Prior issue | Fix commit | Verified how |
|-------------|------------|--------------|
| Major 1: `tokens.json` name and shape had two owners (`cmd/musterd/tokens.go:54`, `internal/cli/client.go:37`) | c3d7ba50 | `rg -n '"tokens.json"\|type tokensFile\|dashboardUrl"' cmd internal web/src` (non-test) now gives only `internal/clientauth/clientauth.go:6` and `:11`. `writeTokensFile` builds `clientauth.TokensFile` and joins `clientauth.TokensFileName` (`cmd/musterd/tokens.go:59,69`). `locate` reads both (`internal/cli/client.go:38,42`). Renaming either now changes the writer and the reader together. Fixed. |
| Major 2: cookie base name and host-to-name rule copied into the client | c3d7ba50 | `rg -n 'muster_auth' cmd internal web/src` (non-test) now finds one literal, at `internal/clientauth/clientauth.go:7`, plus a comment in `server/auth.go:21`. `net.SplitHostPort`-to-`_<port>` exists only in `clientauth.CookieName`. Server `authCookieNameForHost` returns `clientauth.CookieName(host)` and server `cookieBaseName = clientauth.CookieBaseName`. Client uses `clientauth.CookieName(u.Host)` (`client.go:56`). `clientauth` imports only `net`, so `internal/cli` still imports no D19-banned package (`24-D19.log` gate green). The new package is in the connection glob and on `kb:diagram/daemon-components` (node at line 80, and edges from cmd, cli and server at lines 93, 94 and 113). Fixed. |

Prior Minors 1–4 are the orchestrator's to check. In brief, for its convenience: Minor 1 (cause kept, `exitError.err` + `Unwrap`), Minor 2 (`cmd_update.go`, `cmd_issue.go`, `cmd_docs.go`, a pure move: a sorted diff of the removed and added lines differs only in package/import headers and the one `runStatus` line), Minor 3 (`writeCommandList` in `help.go`) and Minor 4 (`runStatus` takes `d` from `c.daemon()`) all appear to be done.

## Files

| File | Siblings opened | design: line | Size warnings | Result |
|------|-----------------|--------------|---------------|--------|
| internal/clientauth/clientauth.go | internal/atomicfile/atomicfile.go, internal/evict/evict.go (small single-concept packages); internal/server/auth.go | yes (Fix Attempt 1: "new package … cli may not import server (D19); `rg 'package.*auth' internal` found nothing to reuse") | none | pass (Notes 1, 2) |
| internal/server/auth.go | renderfix.go (caller of both aliases) | yes ("Server keeps `cookieBaseName` as an alias, not a second definition") | none | pass (Note 1) |
| cmd/musterd/tokens.go | main.go, update.go | yes (Fix Attempt 1) | none | pass |
| internal/cli/client.go | call.go, errors.go | yes | none | pass |
| internal/cli/errors.go | client.go, call.go callers | yes ("kept `exitError`'s shape, added cause/Unwrap rather than a new error type") | none | pass (Note 3) |
| internal/cli/call.go | client.go, cmd_*.go | yes | none | pass |
| internal/cli/help.go | cli.go | covered by the table design line | none | pass |
| internal/cli/cmd_update.go | cmd_session.go, cmd_group.go, cmd_issue.go | yes ("split per resource"), now true | none | pass |
| internal/cli/cmd_issue.go | cmd_diff.go, cmd_update.go | yes | none | pass |
| internal/cli/cmd_docs.go | cmd_misc.go, cmd_update.go, cmd_issue.go | yes | none | pass (Note 4) |
| internal/cli/cmd_diff.go | cmd_issue.go, cmd_session.go | yes | none | pass |
| internal/cli/cmd_misc.go | call.go (`c.daemon()`), cmd_docs.go | yes | none | pass |

The size log (`20-size.log`) has 4 hits: `parseFlags`, `runDaemon`, `TestCommandTable` and `main.go` length. None is in a delta-touched file, and cycle 1 judged all of them (reason holds).

## Issues

### Critical

None.

### Major

None.

### Minor

None.

### Notes

1. **[note]** `internal/server/auth.go` keeps two server-local names for the shared rule: `const cookieBaseName = clientauth.CookieBaseName` (`:13`) and `authCookieNameForHost`, which is now a one-line forward to `clientauth.CookieName` (`:23`). The `design:` line gives the reason for the const: it saves rewriting about 12 test call sites and `renderfix.go:247`. Both are aliases, not second definitions, so the Major 2 concern is gone. The function forward has only two production callers (`auth.go:18`, `renderfix.go:439`), so a later cleanup could call `clientauth.CookieName` directly and leave one name for the rule.
2. **[note]** Every sibling package under `internal/` opens with a `// Package x …` doc comment (`rg -n '^// Package' internal` lists 23). `internal/clientauth` has none, and neither has `internal/cli`. The comment pass strips comments the branch adds (`18-comments.log`: clean), so this is a pipeline outcome, not an implementer's omission. The name `clientauth` is a slight misnomer, since the server reads it too. The diagram label ("The tokens file's name and shape, and the auth cookie's name rule") is the clearest statement of what it owns.
3. **[note]** `exitError`'s messages now end with the raw Go error text, for example "musterd is not running at 127.0.0.1:N: Get …: dial tcp …: connection refused" (`client.go:112`) and "… Muster has not run with that data directory (open …: no such file or directory)" (`client.go:40`). Whether that wording is right for users is `review-work`'s call (stderr wording, any test pinning it), not a shape issue.
4. **[note]** `cmd_docs.go` puts the helper `readerPaths` (`:8`) above `var docsCommands` (`:50`). Every other `cmd_*.go` starts with its command table. This is a by-product of the move and harmless.
