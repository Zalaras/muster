# Doc Delta: cli-wrapper

Seeded from the plan's `## Doc Delta`, amended from the implementation logs and review cycles 1–2.

**cli** — becomes true (`docs/features/cli/spec.md`, which at approval still says Muster has no
command-line client):
- `musterd` followed by a command word is a client of a running daemon; it never starts one.
- The client finds the daemon and its UI token in the data dir's `tokens.json` and authenticates
  with the same cookie the dashboard uses; the daemon cannot tell the two apart.
- Every dashboard API route has a command or a named reason it has none, and a test holds that;
  the test also fails on a server route whose pattern it cannot read.
- Output is lines with the id first, raw text, the daemon's JSON, a bare new id, or nothing; `-json`
  is always the daemon's body. Exit codes are 0, 1 (refused), 2 (usage), 3 (daemon not reachable).
- Exit 3 distinguishes its causes: no `tokens.json` (Muster has not run with that data directory),
  a `tokens.json` that cannot be read (named with its cause), and a daemon that does not answer
  (named with the address tried).
- Does not: attach to a terminal, wait on a session's state, validate values, or keep any state.

**cli** — stops being true:
- "Muster has no command-line client yet. Every `musterd` invocation starts the daemon, apart from
  the version and update flags, and an argument that is not a flag is ignored."

**cli** — frontmatter: `go: [internal/cli/**]` (already applied by the orchestrator, 16e99793).

**connection** — no behaviour change and no spec sentence changes. Frontmatter only:
`internal/clientauth/**` is under its `go:` glob (already applied). The tokens file's name and JSON
shape and the auth cookie's name rule are now defined once in `internal/clientauth`, used by
`cmd/musterd`, `internal/server/auth.go` and `internal/cli`. Review cycle 2 Correctness Note 2:
the accepted `kb:adr/connection-auth-cookie-named-by-port` lists `files: [internal/server/auth.go]`
only — your call whether its governed-files list follows the definition.

**protocol** — no change.
