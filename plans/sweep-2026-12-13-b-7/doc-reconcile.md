# Doc Reconcile: sweep-2026-12-13-b-7

**Verdict**: reconciled
**Pack**: not run
**Features derived**: notes, connection, terminal-links (plan header: same)

## Claims

| Feature | Claim | Verified against | Action |
|---------|-------|------------------|--------|
| notes | note body bounded at 20 MiB, the note route's own bound | `internal/server/note.go:maxNoteBodyBytes` | edited docs/protocol.md § sessions.note |
| notes | bound is "the ingest ceiling" | — | deleted |
| connection, terminal-links | no spec sentence changes | `internal/opener/opener.go`, `cmd/musterd/open.go`, `internal/server/openpath.go` | none |

## Diagrams

| Diagram | Depicts | Action |
|---------|---------|--------|
| kb:diagram/daemon-components | `internal/opener`, `cmd/musterd/*` | added opener component, two edges, prose (trimmed to 300 words) |
| kb:diagram/containers | `cmd/musterd/main.go` | unchanged — recorded in doc-delta |

## Contradictions
None

## For the orchestrator
- Edits are UNCOMMITTED: the pre-commit guard fails on `docs/features/notes/contract.md: stale`, which needs `make gen-kb` (I was told not to run it). Run `make gen-kb`, then commit as `docs(sweep-2026-12-13-b-7): reconcile notes spec with what shipped` (docs/protocol.md + generated) and `... reconcile diagrams with what shipped` (docs/diagrams, doc-delta.md).
- Flip kb:adr/notes-request-bounded-at-ingest-ceiling to superseded with the new ADR's acceptance.

## Checks
`go tool kb check`: only the stale notes contract.md remains. doc-checks.py prints no `kb:diagram/` line.
