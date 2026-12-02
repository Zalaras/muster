# Daemon Tests: sweep-2026-12-01-1

**Plan**: sweep-2026-12-01-1
**Verdict**: pass
**Pack**: kb: pack 13100 words (budget 30000)

## Summary

Red-first. Tests created: 3 (two table rows + one pin) | Red as intended: 2 | Green pin: 1 | Unexpected green: 0

## Tests

| File | Test Name | What It Tests | Status |
|------|-----------|---------------|--------|
| `cmd/musterd/shutdown_conn_test.go` | TestShutdown_UnusedConnectionDoesNotHoldExit/nothing_sent | SIGTERM with a bare TCP connection exits < 3 s, code 0 | red (5.84 s) |
| `cmd/musterd/shutdown_conn_test.go` | TestShutdown_UnusedConnectionDoesNotHoldExit/half_a_request_header_sent | same, half a header sent | red (5.85 s) |
| `cmd/musterd/shutdown_conn_test.go` | TestShutdown_RequestInProgressStillCompletes | header complete, body pending: not cut off, 204, exit 0 | green (pin, expected) |

## Handoff Received

None (red-first).

## Notes

Exit code stays 0 in the red rows; only the elapsed assertion fails. Helpers `hostPort` and `completeOneRequest` added in the new file; `spawnDaemon`, `authCookie`, `signalAndWaitExit` reused. `go build ./...` and `make lint` are clean (0 issues).

## Test Run Output

```
--- FAIL: TestShutdown_UnusedConnectionDoesNotHoldExit (13.20s)
    --- FAIL: .../nothing_sent (7.21s)
        Error: "5.837153899s" is not less than "3s"
    --- FAIL: .../half_a_request_header_sent (5.99s)
        Error: "5.846519535s" is not less than "3s"
--- PASS: TestShutdown_RequestInProgressStillCompletes (1.22s)
```

---

## Post-green pass

Handoff Received (impl log): "None" - no sanctioned-broken test files.

New file `cmd/musterd/httpstop_test.go`, in-process against `stoppableServer` (loopback listener, raw TCP clients). `go build ./...` ok; `go test -race -count=1 ./cmd/musterd/` ok (72 s); `make lint` 0 issues.

| File | Test | What it tests | Status |
|------|------|---------------|--------|
| `httpstop_test.go` | TestStoppableServer_GraceSparesConnectionThatLeftStateNew/{active,idle,hijacked,closed} | Edge Case 6: a conn that left StateNew before the grace is not closed by `closeFresh`; a conn still New is (control) | pass |
| `httpstop_test.go` | TestStoppableServer_UnusedConnectionSurvivesServingPastGrace | REQ-5 first half: bare conn, no stop, idle 500 ms (2x grace), then a request gets 200 | pass |
| `httpstop_test.go` | TestStoppableServer_StopLeavesHijackedConnectionOpen | REQ-5 second half: a held request keeps `Shutdown` running past the grace; a bare control conn is closed (grace fired), the hijacked conn still carries a server-to-client write; held request then gets 200, `stop` returns nil | pass |

### Falsification (go test -overlay with a mutated copy of httpstop.go in a temp dir; no tracked file touched)

- Mutation A/C, `trackConn` never deletes on a non-New state (`delete(s.fresh, c)` removed; C additionally re-adds on StateHijacked): red - GraceSpares... all four rows, and StopLeavesHijackedConnectionOpen (0.30 s).
- Mutation B, grace timer armed in `newStoppableServer` instead of in `stop`: red - UnusedConnectionSurvivesServingPastGrace.
- Hijack test also goes red for any change that makes `stop` close hijacked conns, because the control bare conn proves the grace fired before the hijacked conn is probed.

### Notes

- **Edge Case 6 cannot be asserted over the wire as the plan words it ("gets its response").** Measured: with this Go (1.27.4) `conn.serve` does `if c.server.shuttingDown() { return }` right after `readRequest`, so a header completing after `Shutdown` began is dropped by the stdlib whether or not the grace spares it (my first attempt, header completed at grace/3, never reached the handler). That is platform behaviour, not a defect in `httpstop.go`; the plan sentence is over-promised. What Muster owns is the tracker rule, so the test drives `trackConn`/`closeFresh` directly. REQ-3 (header complete before the signal) is covered by `TestShutdown_RequestInProgressStillCompletes`.
- The grace timer being armed by `stop` and stopped on return is covered by the red-first subprocess tests, not re-covered here.
- **Pre-existing failure, not from this batch:** `make test` fails in `internal/cli` (`TestEveryMountedRouteHasACommandOrAReason`, `TestCoverageGuardFailsOnAnUnownedRoute`): `GET /ws/global-shell`, `POST /api/global-shell`, `POST /api/open-path` have no CLI command or reason. This diff does not touch `internal/cli` or those routes. The orchestrator should route it separately; it is outside this plan's tests.
- No `dupl` repetition kept on purpose.

### Test Run Output (post-green)

```
ok  github.com/Zalaras/muster/cmd/musterd  72.029s   (go test -race -count=1)
golangci-lint run: 0 issues.
make test: FAIL only in internal/cli (pre-existing, above)
```
