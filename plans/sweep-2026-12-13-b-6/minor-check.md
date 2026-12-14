# Minor check: sweep-2026-12-13-b-6

Cycle 1 (review commit b13186b5). Two agent-tagged Minors; read against
`git diff b13186b5..HEAD -- internal/session/location.go plans/sweep-2026-12-13-b-6/daemon-implementation.md`.
The wave's gate (`gates.sh --wave 1`) ran green after it: 18 lines, 0 failed.

| Minor | Commit | Satisfied how |
|---|---|---|
| maintainability Minor 1, `internal/session/location.go:Elsewhere:redundant-equality-guard` | 46bf1395 | `Elsewhere`'s non-git branch is now `return !pathutil.Under(launchDir, claudeDir)`: the rule is stated once and matches what `Under` returns (inclusive of the directory itself). `TestElsewhere` passes unedited, its "same directory" rows included (D1 green in the wave gate). |
| maintainability Minor 2, `plans/sweep-2026-12-13-b-6/daemon-implementation.md:Decisions:size-reasons-missing` | 46bf1395 | `## Decisions` carries a `Size:` line for `cmd/musterd/main.go` (`parseFlags` is one flat run of flag declarations, `runDaemon` the ordered startup sequence; both over on `main`, shorter here) and one for `internal/server/renderfix.go` (one type, `renderRig`, shared by every scenario file). Log only; no restructure was asked for. |
