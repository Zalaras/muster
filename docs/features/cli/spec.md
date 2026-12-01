---
id: cli
type: spec
status: active
date: 2026-12-01
summary: Client commands on the musterd binary that wrap the daemon's HTTP API — one command per dashboard route, run by a person from a shell.
features: [cli]
tags: [ux, auth]
go: [internal/cli/**]
web: []
e2e: []
protocol: []
refs: [plan:cli-wrapper, kb:adr/cli-commands-are-musterd-subcommands, kb:adr/cli-authenticates-with-ui-token-from-tokens-file, kb:adr/cli-every-ui-route-has-a-command-or-a-reason, kb:adr/cli-output-kinds-and-exit-codes, kb:adr/cli-validates-nothing-the-daemon-validates, kb:adr/cli-bypass-is-the-plain-mode-flag, kb:adr/cli-diff-prints-daemon-json]
---
`musterd` followed by a command word is a client of a running daemon; it never starts one. A first
argument that starts with `-` (or none) still starts the daemon.

The client finds the daemon address and its UI token in the data dir's `tokens.json` and sends the
same auth cookie the dashboard does, so the daemon cannot tell the two apart. The file's name and
shape and the cookie's name rule are defined once in `internal/clientauth`.

Every dashboard API route has a command or a named reason it has none (`internal/cli/routes.go`),
and a test holds that; the test also fails on a server route whose pattern it cannot read.

Output is one of: lines with the id first, raw text, the daemon's JSON, a bare new id, or nothing.
`-json` is always the daemon's body. Exit codes: 0 done, 1 refused by the daemon, 2 usage, 3 daemon
not reachable. Exit 3 names its cause: no `tokens.json` (Muster has not run with that data
directory), a `tokens.json` that cannot be read, or a daemon that does not answer (with the address
tried).

The client does not attach to a terminal, wait on a session's state, validate values (the daemon
does), or keep any state.
