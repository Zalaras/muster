# Doc delta: sweep-2026-12-13-b-7

Seeded from plan.md § Doc Delta; the implementation log's one line is `doc-delta: none beyond
the plan's Doc Delta`.

**notes** (`docs/protocol.md` § `sessions.note`) — becomes true: the note request body is bounded
at 20 MiB, the note route's own bound, as a transport guard. Stops being true: that the bound is
"the ingest ceiling". Status, code, message and threshold are unchanged; no protocol shape
changes, so no version bump.

**diagram** (`docs/diagrams/daemon-components.md`, kb:diagram/daemon-components) — becomes true:
`internal/opener` is a shared primitive (running the `-open-cmd` program: its default, its
timeout, its exec) beside `pathutil`, `atomicfile`, `boundedwait` and `keyedlock`, imported by
`cmd/musterd` and `internal/server`. Stops being true: nothing.

No feature spec sentence changes for connection or terminal-links.

Already done by the orchestrator (not yours to redo): `docs/features/connection/spec.md`'s `go:`
frontmatter owns `internal/opener/**`; kb:adr/notes-request-bounded-by-own-cap records the
developer's decision and supersedes kb:adr/notes-request-bounded-at-ingest-ceiling (its status
flips with the new record's acceptance, after you).

## Diagrams

kb:diagram/containers: unchanged — compared its prose and boundaries against `cmd/musterd/main.go`; the daemon still runs `open` at startup, only the internal owner of that exec moved.
