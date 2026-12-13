# Doc Reconcile: sweep-2026-12-13-b-1

**Verdict**: reconciled
**Pack**: kb: pack 21475 words (budget 30000)
**Features derived**: none changed (changed files under cmd/musterd, internal/cli, internal/clientauth, internal/claudecode, internal/tmux, internal/server, tools/plugin-eval) (plan header: not compared)

## Claims

| Feature | Claim | Verified against | Action |
|---------|-------|------------------|--------|
| cli | Spec sentences (tokens file name, exit-3 causes) stay true | `docs/features/cli/spec.md` | unchanged |
| cmd/musterd | "rewritten and re-chmodded 0600 on every startup" stays true | `cmd/musterd/CLAUDE.md:17`, `internal/clientauth/clientauth.go:WriteTokens` | unchanged |
| daemon-components | clientauth imports atomicfile | `internal/clientauth/clientauth.go` | added edge |
| daemon-components | claudecode imports clientauth for MUSTER_SESSION | `internal/claudecode/settings.go` | added edge |
| daemon-components | tmux and server take both variable names from clientauth | `internal/tmux/tmux.go`, `internal/server/launcher.go` | edge labels updated |
| daemon-components | cmd takes default data dir from clientauth | `cmd/musterd/main.go:parseFlags` | moved off the cmd to cli edge |
| daemon-components | cli no longer imports claudecode | `internal/cli/*.go` imports | deleted edge |

## Diagrams

| Diagram | Depicts (changed files) | Action |
|---------|-------------------------|--------|
| kb:diagram/daemon-components | `cmd/musterd/**`, `internal/**` | edges and clientauth description updated; prose trimmed to the 300-word budget |
| kb:diagram/containers | `cmd/musterd/main.go` | unchanged: tokens.json in the data directory, written by musterd and read by client commands, is still true |
| kb:diagram/one-launch-end-to-end | `internal/server/launcher.go` | unchanged: the launch still sets MUSTER_SESSION and MUSTER_DATA_DIR; only the name's owner moved |

## Contradictions
None

## For the orchestrator
None

## Checks
`make gen-kb && make check-kb`: kb: 841 records, 34 features, 0 problem(s); all checks pass. `doc-checks.py` prints no `kb:diagram/` line. No spec touched, so no word counts.
