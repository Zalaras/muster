# Maintainability review: cli-wrapper

**Plan**: cli-wrapper
**Verdict**: approved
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
