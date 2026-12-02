# Daemon Implementation: sweep-2026-12-01-1

**Plan**: sweep-2026-12-01-1
**Mode**: initial
**Pack**: kb: pack 16301 words (budget 30000)

## Changes

| File | Action | What and Why |
|------|--------|--------------|
| `cmd/musterd/httpstop.go` | created | `stoppableServer`: http.Server plus a ConnState tracker of StateNew conns; `stop` closes them after 250 ms grace while `Shutdown` runs under the caller's ctx (REQ-1..5) |
| `cmd/musterd/main.go` | modified | server built by `newStoppableServer`; `stopForRestart` calls `stop` |
| `cmd/musterd/onexit.go` | modified | `shutdownGracefully` calls `stop`; unused net/http import dropped |

## Decisions

design: `stoppableServer` embeds `*http.Server` so `Serve` is unchanged and the tracker and the stop helper travel with the server both stop paths already receive. `rg "ConnState|trackConn"` found nothing to reuse. Tracker guarded by one mutex; writers are the ConnState callback (server goroutines) and the grace timer's closeFresh.
design: tracker keeps a conn only while in StateNew, so nothing is closed before a stop begins and hijacked conns are untouched (REQ-5). shutdownTimeout ctx passed through unchanged (REQ-3).
No size warning introduced; main.go's existing warnings are pre-existing.

## Handoff

**Build status**: `go build ./...` exits 0; `make lint` 0 issues; `go test -race ./cmd/musterd/` ok (includes the three regression tests, green).
None

## Fix Attempt 1 (review cycle 2)

**Failures addressed**: Final Validation red in `internal/cli`: `TestEveryMountedRouteHasACommandOrAReason` and `TestCoverageGuardFailsOnAnUnownedRoute` (extra routes `GET /ws/global-shell`, `POST /api/global-shell`, `POST /api/open-path`). REQ-6.
**Changes made**: `internal/cli/routes.go` — three entries added to `LeftOutRoutes`, one per route; no command added, no existing entry or test touched.
**Paths to the defect**: the guard compares mounted routes to `CoveredRoutes()` plus `LeftOutRoutes()`; the three routes were in neither, and each now sits in the left-out list. The only consumers of `LeftOutRoutes` are the guard tests in `internal/cli` (reads the map, no behaviour change at runtime).
**Before**: `go test -count=1 ./internal/cli/` FAIL (output as in the brief).
**After**: `go test -count=1 ./internal/cli/` -> `ok  github.com/Zalaras/muster/internal/cli 1.727s`; `make lint` -> `0 issues.`; gofmt clean.
**Decisions**: none; no deviation, no doc-delta.
