# Doc delta: sweep-2026-12-13-b-6

Seeded from plan.md § Doc Delta; the implementation log's one line is `doc-delta: none beyond
the plan's diagram line`.


No feature spec sentence changes: `docs/features/reader/spec.md`'s confinement rule and
`docs/features/card-location/spec.md`'s elsewhere rule stay true as written.

**diagram** (`docs/diagrams/daemon-components.md`, kb:diagram/daemon-components) — becomes true:
`internal/pathutil` is a shared primitive (path containment and resolve-or-clean) beside
`atomicfile`, `boundedwait` and `keyedlock`, imported by `internal/reader`, `internal/selfupdate`,
`internal/claudecode`, `internal/session`, `internal/gitutil`, `internal/server` and
`cmd/musterd`. Stops being true: nothing.

Already done by the orchestrator (not yours to redo): `docs/features/reader/spec.md`'s `go:`
frontmatter owns `internal/pathutil/**`.

## Diagrams

kb:diagram/containers: unchanged — cmd/musterd/main.go only swaps an inline EvalSymlinks for pathutil.Resolve; no container, wire or protocol drawn changes.
kb:diagram/one-launch-end-to-end: unchanged — gitutil's same-repo comparison now calls pathutil.ResolveFrom instead of a private copy; the launch sequence and its gitutil participant are the same.
