# Doc delta: sweep-2026-12-13-b-1

Seeded from plan.md § Doc Delta; the implementation log carries no `doc-delta:` line.


No feature spec sentence changes: `docs/features/cli/spec.md` names the file and the exit-3 causes,
which stay true; `cmd/musterd/CLAUDE.md:17` ("rewritten and re-chmodded 0600 on every startup")
stays true.

**diagram** (`docs/diagrams/daemon-components.md`, kb:diagram/daemon-components) — becomes true:
`internal/clientauth` owns the tokens file's name, shape, default data dir, atomic write and read,
the auth cookie's name rule, and the two pane variable names; it imports `internal/atomicfile`
(new edge); `internal/claudecode` imports `internal/clientauth` for the `MUSTER_SESSION` name (new
edge); `internal/tmux` and `internal/server` take both variable names from it. Stops being true:
the `cmd → cli` edge's "default data dir" (the edge keeps "runs a command word"); the
`cli → claudecode` edge (`Rel(cli, cc, …)`), which no longer exists.


## Diagrams

kb:diagram/containers: unchanged — it draws the tokens file as `tokens.json` in the data directory, written by musterd and read by the client commands; the code still does that, only the owning package moved.
kb:diagram/one-launch-end-to-end: unchanged — the launch step still sets MUSTER_SESSION and MUSTER_DATA_DIR in the pane env; `launcher.go` only takes the name from `clientauth.SessionEnvVar`.
