# Doc Reconcile: sweep-2026-12-13-b-6

**Verdict**: reconciled
**Pack**: kb: pack 30070 words (budget 30000)
**Features derived**: reader, card-location, plus touched update, launch, past-sessions, ingest, connection, focus, canary (plan header: reader, card-location; touches the rest)

## Claims

| Feature | Claim | Verified against | Action |
|---------|-------|------------------|--------|
| (none) | Delta states no spec sentence changes; reader confinement and card-location elsewhere rules stay true | `internal/pathutil/pathutil.go:Under`, `internal/reader/reader.go` | none needed |

## Diagrams

| Diagram | Depicts (changed files) | Action |
|---------|-------------------------|--------|
| kb:diagram/daemon-components | `internal/pathutil`, its seven importers | added the pathutil component and its edges; dropped the "nothing imports internal/triage" sentence to stay in the 300-word budget |
| kb:diagram/containers | `cmd/musterd/main.go` | unchanged — inline EvalSymlinks became pathutil.Resolve |
| kb:diagram/one-launch-end-to-end | `internal/gitutil/gitutil.go` | unchanged — private resolveFrom became pathutil.ResolveFrom |

## Contradictions
None

## For the orchestrator
None

## Checks
make gen-kb: all fresh; make check-kb: 841 records, 0 problems; doc-checks.py prints no kb:diagram/ line. Commit eb391acd.
