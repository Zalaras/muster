# Plan: sweep-2026-12-01-1

**Status**: completed
**Shape**: fix
**Work Type**: daemon
**E2E Scope**: none
**Fixture plan**: none
**Render fixtures**: none
**Features**: connection, cli
**Touches**: update
**Description**: Stopping or restarting musterd no longer waits five seconds on a connection that has not sent a complete request header; such a connection is closed a quarter of a second into the stop, and a request already in progress keeps its full time. *Amended 2026-12-02:* the batch also carries the repair of `main`'s red CLI route check — the three Terminal-view routes each get a left-out reason.

## Symptom

### e1 — Stopping musterd waits up to five seconds on a connection that never sent a request

- [ ] **Stopping musterd waits up to five seconds on a connection that never sent a request** —
  stopping or restarting musterd within a few seconds of a dashboard page load takes up to five
  seconds; the E2E harness force-kills its scratch daemon at that mark in about one test in ten, and
  a full sweep takes 17–19 minutes where it took 6–7. Expected: musterd stops promptly when all that
  holds it is a connection that has sent nothing, after a grace of about a quarter of a second; a
  request already in progress still gets its full time to finish. From `plans/gate-run-cost/`.

No issue link.

## Findings

From `plans/sweep-2026-12-01/research/e1.md`, measured on `main` at `76e95114`, go1.27.4, against a
scratch `musterd` built from that commit (own data dir, own tmux socket, stub `claude`,
`-on-exit leave`), SIGTERM to exit:

```
none             SIGTERM->exit     17 ms  exit code 0
idle:0           SIGTERM->exit   5283 ms  exit code 0      bare TCP connection, nothing sent
idle:3000        SIGTERM->exit   3192 ms  exit code 0      the same, 3 s old at SIGTERM
idle:6000        SIGTERM->exit     17 ms  exit code 0
partial:0        SIGTERM->exit   5782 ms  exit code 0      request line + one header, block unfinished
keepalive:0      SIGTERM->exit     19 ms  exit code 0      one completed request, connection left open
heldbody:1500    response "HTTP/1.1 204 No Content"  SIGTERM->exit   1617 ms   header complete, body withheld 1.5 s
```

**Cause.** `cmd/musterd/onexit.go:94` (stop, in `shutdownGracefully`) and `cmd/musterd/main.go:552`
(in-place restart, in `stopForRestart`) both call `httpServer.Shutdown` with the 10 s
`shutdownTimeout`, on a server built at `cmd/musterd/main.go:312` with only a `Handler`. The
standard library's `Shutdown` polls until every tracked connection is idle; a connection in
`StateNew` (accepted, first request header not yet read in full) counts as idle only once that
state is more than five whole seconds old (`net/http/server.go:3336-3341`, go1.27.4). So a
connection that sent nothing, or half a header, holds `Shutdown` for 5–6 s from when it was opened.
musterd sets no `ConnState` hook and no `ReadHeaderTimeout`.

**What did not hold / is not part of this.** A kept-alive connection that completed a request is
closed at once today (19 ms). Hijacked connections (`/ws`, terminal WebSockets) leave the server's
tracking at `StateHijacked`, so `Shutdown` never waits on them; `srv.Shutdown`
(`internal/server/server.go:340-342`) closes them afterwards. `ReadHeaderTimeout` is not the fix: it
would also close unused connections during normal serving.

**The mechanism, checked standalone** (stdlib `http.Server`, `go run -race`): a `ConnState` hook
tracking connections in `StateNew`, and a 250 ms timer started with `Shutdown` that closes the ones
still tracked:

```
timer     unused connection            shutdown   276 ms  err=<nil>
timer     half-sent header             shutdown   267 ms  err=<nil>
timer     in-flight request            shutdown  1600 ms  err=<nil>  client got 200 "done"
timer     hijacked (websocket-like)    shutdown     0 ms  err=<nil>  client still open after shutdown
```

Worst case about 560 ms if the close lands just after a poll (the poll backs off to 500 ms plus
10 % jitter).

**Not measured by the research**: that a Chromium page load leaves one such unused connection, and
the one-in-ten SIGKILL and 17–19 minute sweep figures. The fix does not depend on them.

**The developer's answers** (2026-12-01): on a harness-only change versus the daemon fix — "Ok lets
make the daemon fix now". The stop was waived ("If there are no questions just run it"); research
raised no question. One default the research took and did not put to the developer: a connection
that has sent part of a request header is closed at the same 250 ms grace as one that sent nothing —
the Go server already treats the two alike, and telling them apart would mean wrapping every
connection to count bytes. The grace is the entry's "about a quarter of a second": 250 ms, a
constant, no flag.

**Final Validation finding, and the developer's answer (2026-12-02).** The batch's first Final
Validation (`gates.sh sweep-2026-12-01-1 --no-e2e`) was red on one line, `make test-race`, in
`internal/cli` only — a failure `main` carried before the sweep started (`7d3d2e42` added the route
check, `29670ecb` added three routes; kb:lesson/sweep-ran-on-a-main-two-lands-left-red):

```
--- FAIL: TestEveryMountedRouteHasACommandOrAReason
--- FAIL: TestCoverageGuardFailsOnAnUnownedRoute
        	            	extra elements in list B:
        	            	 (string) (len=20) "GET /ws/global-shell",
        	            	 (string) (len=22) "POST /api/global-shell",
        	            	 (string) (len=19) "POST /api/open-path"
FAIL	github.com/Zalaras/muster/internal/cli
```

The batch wrote it out as a question; the developer answered in the research file's § Answers,
verbatim: "1. This run can repair you slowest have context. 2. Does it need a command? I know we've
left some out and they will be added with the LLM control work". Recorded there as **(B)**: this
batch carries the repair and widens to the `cli` feature; none of the three routes gets a CLI
command now, each gets a left-out reason in `internal/cli/routes.go`:

- `GET /ws/global-shell` — "attaching a live terminal is held for later", the reason the two
  terminal streams already carry.
- `POST /api/global-shell` — left out; a command comes later with the work that lets a client drive
  a terminal.
- `POST /api/open-path` — left out; it serves a terminal link's click, and a shell runs `open`.

The wording of the last two is the main session's, in the style of the existing entries ("the
launch dialog's folder listing; a shell lists folders"); the batch may tighten it.

## Requirements

### Must Have

- **REQ-1**: On SIGTERM, a musterd whose only open HTTP connection has sent nothing exits with
  code 0 in well under the standard library's five-second floor — about 250 ms of grace plus at
  most one `Shutdown` poll. (e1)
- **REQ-2**: The same holds when the connection has sent part of a request header but not the
  whole header block. (e1)
- **REQ-3**: A request whose header has been received in full when the signal arrives is not closed
  by the grace: it keeps the unchanged `shutdownTimeout`, receives its response, and the daemon
  exits 0 after it. (e1)
- **REQ-4**: Stop (`shutdownGracefully`) and in-place restart (`stopForRestart`) both stop the HTTP
  server through one helper, so the two paths cannot drift. (e1)
- **REQ-5**: Nothing changes while the daemon is serving: no connection is closed for being unused
  before a stop begins (no `ReadHeaderTimeout`, no idle reaper), and hijacked WebSocket connections
  are closed by `srv.Shutdown` exactly as today. (e1)

- **REQ-6** *(added 2026-12-02, the developer's answer (B) above)*: `GET /ws/global-shell`,
  `POST /api/global-shell` and `POST /api/open-path` each have a left-out reason in the CLI's route
  list, so the check that every mounted dashboard route has a command or a reason passes; no CLI
  command is added and no existing command or reason changes. (e1, Final Validation)

## Affected Files

### Daemon (daemon-impl)

- `cmd/musterd/httpstop.go` (new; the name is the implementer's) — REQ-1, REQ-2, REQ-3, REQ-4: a
  small tracker fed by `http.Server.ConnState` that adds a connection on `StateNew` and drops it on
  any other state; the 250 ms grace constant; the one stop helper, which starts a timer that closes
  whatever is still tracked at the grace, shuts the server down under the caller's unchanged
  `shutdownTimeout` context, and stops the timer.
- `cmd/musterd/main.go` — REQ-1, REQ-4: the server at `:312` is built with the `ConnState` hook;
  `stopForRestart` (`:552`) calls the helper in place of the bare `httpServer.Shutdown`.
- `cmd/musterd/onexit.go` — REQ-4: `shutdownGracefully` (`:94`) calls the helper in place of the
  bare `httpServer.Shutdown`.

- `internal/cli/routes.go` — REQ-6: three entries added to the left-out list, one per route, with
  the reasons § Findings records; nothing else in the package changes.

No new package, no new import between packages, no flag.

### Daemon tests (daemon-tests)

- `cmd/musterd/shutdown_conn_test.go` (new) — the two Proof tests, reusing `spawnDaemon`,
  `authCookie` and `signalAndWaitExit` from `cmd/musterd/onexit_test.go` (already 504 lines, over
  the 500-line warning — hence a new file).

### Existing tests this breaks

- none

## Proof

- **e1, red today and green after** — `TestShutdown_UnusedConnectionDoesNotHoldExit` in
  `cmd/musterd/shutdown_conn_test.go`, written by **daemon-tests**. A table with two rows, "nothing
  sent" and "half a request header sent". Each: `spawnDaemon(t, "leave", nil)`; complete one
  `GET /healthz` on a client with keep-alives disabled (see the note below); `net.Dial` the daemon,
  send what the row says, keep the connection open; SIGTERM at once; time the exit with
  `signalAndWaitExit(t, syscall.SIGTERM, 15*time.Second)`. Failing assertion:
  `assert.Less(t, elapsed, 3*time.Second)` — 5283 ms and 5782 ms measured today, never under 5 s by
  the standard library's rule; the exit code stays 0. The bound, with its arithmetic
  (kb:lesson/wait-bound-below-sanctioned-blocking): after the fix the stop is 250 ms grace + at
  most ~560 ms of `Shutdown` poll + the rest of teardown (17 ms measured with no connection) —
  under 1 s; 3 s leaves 2 s for a loaded machine and sits 2 s below the 5 s floor of the bug.
- **e1, pin, green today and after** — `TestShutdown_RequestInProgressStillCompletes`, same file,
  written by **daemon-tests**. Raw TCP: send the complete header of `PUT /api/prefs`
  (`Host: 127.0.0.1:<port>`, the `muster_auth_<port>` cookie from `authCookie`,
  `Content-Length: 16`, `Expect: 100-continue`, `Connection: close`) and no body; read
  `HTTP/1.1 100 Continue` — the handler is now inside the request, with no sleep; SIGTERM; hold 1 s
  (four graces — a stays-unchanged check); assert the process has not exited; send
  `{"theme":"dark"}`; assert the response starts `HTTP/1.1 204` and the exit code is 0. Measured
  today: 204, exit at 1617 ms with a 1.5 s hold. It goes red under a fix that closes every
  connection at the grace or calls `http.Server.Close`. Being a pin, it is expected **green** at
  the red-first step; only the first test is the red one.

- **REQ-6, red today and green after** — `TestEveryMountedRouteHasACommandOrAReason` and
  `TestCoverageGuardFailsOnAnUnownedRoute` in `internal/cli/guard_test.go`. Both exist on `main`
  (written by the `cli-wrapper` plan) and are red on this tree with the output § Findings pastes;
  no test agent writes anything. `TestNoStaleRouteInTheTableOrTheLeftOutList`, same file, is the
  pin: it fails on a left-out entry whose route is not mounted, whose reason is empty, or which a
  command also covers.

Note for the test author: `spawnDaemon` returns when `tokens.json` exists, which is before `run()`
reaches `signal.Notify` (`cmd/musterd/main.go:303`). A SIGTERM in that window kills the process by
signal in a few milliseconds and looks like a prompt exit (seen in the research probe's first run:
6 ms, exit by signal). Each test must finish one request before signalling; the existing
`TestOnExit_*` tests do so by launching a session.

The restart path has no cheap red test: an in-place restart needs a signed release from a fake
release host, which only `web/e2e/update.spec.ts` sets up. Its proof is structural — both paths
call the one helper (REQ-4, Reviewer-Verified) — and `E1` runs that spec as a regression.

## Edge Cases

1. The connection has sent half a request header, not nothing → D1
2. A request whose header is complete and whose body is still pending when the signal arrives → D2
3. A connection opened more than five seconds before the signal (already idle to the standard
   library) → untested: unchanged path, 17 ms measured today; the grace timer only closes it sooner
4. Hijacked WebSocket connections (`/ws`, terminals) at stop → untested: never in `StateNew` once
   hijacked, so never in the tracker; closed by `srv.Shutdown` as today, and every E2E spec's
   teardown exercises it
5. In-place restart with an unused connection open → E1 for the restart still working;
   untested for the timing: the red test would need a signed release from a fake release host
6. A connection that leaves `StateNew` during the 250 ms grace (its header completed, or it was
   hijacked or closed) is no longer tracked, so the grace timer does not close it → untested at
   red-first: a subprocess test would race the signal against the grace; the post-green
   daemon-tests pass covers the tracker rule in-process
   (`TestStoppableServer_GraceSparesConnectionThatLeftStateNew`). *Amended after the post-green
   pass:* measured on go1.27.4, the standard library itself drops a request whose header completes
   after `Shutdown` has begun (`plans/sweep-2026-12-01-1/daemon-tests.md` § Notes), so no claim is
   made that such a request gets a response — only that the grace is not what closes it

7. A left-out entry that names a route the daemon does not mount (a typo in one of the three
   patterns) → D4 (`TestNoStaleRouteInTheTableOrTheLeftOutList` runs in the same package)

## Acceptance Criteria

### Automated Checks

```checks
D1 go test -count=1 -run 'TestShutdown_UnusedConnectionDoesNotHoldExit' ./cmd/musterd/
D2 go test -count=1 -run 'TestShutdown_RequestInProgressStillCompletes' ./cmd/musterd/
D3 make lint
D4 go test -count=1 ./internal/cli/
E1 make e2e SPECS='e2e/update.spec.ts'
```

### Reviewer-Verified

- `shutdownGracefully` and `stopForRestart` both call the one helper; no bare
  `httpServer.Shutdown` call remains in `cmd/musterd` outside it (REQ-4).
- The tracker holds a connection only while it is in `StateNew`, and nothing closes a connection
  before a stop begins (REQ-5).
- The `shutdownTimeout` context the helper passes to `Shutdown` is unchanged (REQ-3).
- The three new left-out reasons say what § Findings records, and no CLI command was added (REQ-6).

## Doc Delta

No doc change.

No feature spec states a stop time: `docs/features/update/spec.md:47` ("stops its listeners and
store gracefully") and `docs/features/lifecycle/spec.md:143-157` stay true, and `docs/protocol.md`
has no wire change. The decision itself is recorded as an ADR by the orchestrator (feature
`connection`): a connection that has not sent a complete request header is closed 250 ms into a
stop or restart.

REQ-6 changes no sentence either: `docs/features/cli/spec.md` says "Every dashboard API route has a
command or a named reason it has none (`internal/cli/routes.go`)" and "The client does not attach to
a terminal" — both stay true, and the spec lists no route by name.

## Out of scope

- Re-measuring the full E2E sweep time and the harness's force-kill rate after this lands — the
  research did not measure them (they need a browser), and this batch proves only the daemon's exit
  time.
- A CLI command for `POST /api/global-shell`, `GET /ws/global-shell` or `POST /api/open-path` — the
  developer: "they will be added with the LLM control work".
