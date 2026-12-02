---
id: connection-unused-connections-closed-at-stop-grace
type: decision
status: accepted
date: 2026-12-01
summary: A connection that has not sent a complete request header is closed 250 ms into a stop or restart; a request already in progress keeps the full shutdown timeout.
features: [connection]
tags: []
files: [cmd/musterd/httpstop.go, cmd/musterd/main.go, cmd/musterd/onexit.go]
tests: [TestShutdown_UnusedConnectionDoesNotHoldExit, TestShutdown_RequestInProgressStillCompletes, TestStoppableServer_GraceSparesConnectionThatLeftStateNew, TestStoppableServer_UnusedConnectionSurvivesServingPastGrace, TestStoppableServer_StopLeavesHijackedConnectionOpen]
refs: [plan:sweep-2026-12-01-1, kb:adr/lifecycle-shutdown-leaves-sessions-running, kb:adr/update-restart-is-in-place-reexec-not-shutdown]
supersedes: []
---
**Context.** Stopping or restarting musterd took five to six seconds whenever a client held a connection that had sent nothing, or only part of a request header. Go's `http.Server.Shutdown` waits for every tracked connection to be idle and counts one still in `StateNew` as idle only once it is more than five whole seconds old. Measured on go1.27.4: 5283 ms with a bare connection, 5782 ms with half a header, 17 ms with none. The E2E harness escalates to SIGKILL at five seconds, so a graceful stop was being force-killed with no defect behind it.

**Options.** (A) `ReadHeaderTimeout` on the server. (B) Close every connection at stop (`http.Server.Close`). (C) Track connections while they are in `StateNew` and close only those, a short grace after the stop begins. (D) Change only the test harness.

**Decision.** C, with a 250 ms grace, a constant and no flag. `stoppableServer` in `cmd/musterd` owns the tracker (fed by `ConnState`) and the one `stop` both the stop path and the in-place restart call. A reaps unused connections during normal serving too, which nothing asked for. B cuts off a request in progress. D leaves a real five-second stop for the developer's own daemon; the developer chose the daemon fix.

A connection that has sent part of a header is treated like one that sent nothing: the standard library already holds the two in the same state, and telling them apart would mean wrapping every connection to count bytes.

**Consequences.** A stop with only such connections open takes about 250 ms plus at most one `Shutdown` poll (about 560 ms with jitter). A request whose header arrived before the stop keeps the unchanged ten-second timeout. Hijacked WebSockets are never tracked; the server's own shutdown closes them as before. Nothing is closed while serving.
