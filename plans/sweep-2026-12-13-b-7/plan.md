# Plan: sweep-2026-12-13-b-7

**Format**: 2
**Status**: completed
**Shape**: refactor
**Work Type**: daemon
**E2E Scope**: none
**Fixture plan**: none
**Render fixtures**: none
**Features**: notes, connection, terminal-links
**Description**: The note save route bounds its request body with its own 20 MiB constant instead of ingest's; running the `-open-cmd` program gets one owner (`internal/opener`: one default, one timeout, one exec) that the dashboard auto-open and the open-path route both call.

## Symptom

### e11 — The note route borrows ingest's request-size cap

- [ ] **The note route borrows ingest's request-size cap** — the note save route limits its request body with the hook ingest's 20 MiB cap, so changing ingest's cap changes the note route's. Expected: each route owns its own cap, sized for what it accepts. From the isolation audit (`plans/_audit/isolation-2026-12/report.md`). Filed 2026-12-13.

No GitHub issue.

### e12 — Two ways to run the open command

- [ ] **Two ways to run the open command** — the daemon runs the `-open-cmd` program once to open the dashboard at startup and again, separately, for terminal links, each with its own timeout, and the default `open` is spelled in two places. Expected: one opener with one default that both use. From the isolation audit (`plans/_audit/isolation-2026-12/report.md`). Filed 2026-12-13.

No GitHub issue.

## Findings

Full research, `## Answers` included: `plans/sweep-2026-12-13-b/research/e11.md` and `e12.md`.
The agents read those files for the per-line detail; what binds is below.

### e11

**Reproduced** (this tree): D7's search without its ingest exclusion prints three lines — the
ingest route's body-cap constant declared at `internal/server/ingest.go:20`, read by ingest's own
`MaxBytesReader` call at `:323`, and read again at `internal/server/note.go:39`. With the
exclusion (D7 as written) it prints the `note.go:39` line: red today.

**Cause.** `internal/server/note.go:39` bounds the note body with the ingest feature's constant.
Every other bounded route owns its cap beside its handler (`maxDiffReviewBodyBytes`,
`maxLocateUploadBytes`, `maxOpenPathBody`).

**What did not hold.** The research found no decision record behind the borrowing. There is one:
kb:adr/notes-request-bounded-at-ingest-ceiling (accepted 2026-10-21, a user decision) says the
note body "is read through the same 20 MiB bound as ingest". The developer's answer below changes
that coupling and keeps everything else, so the orchestrator records it as a superseding ADR
(`notes-request-bounded-by-own-cap`, proposed on this branch); no agent writes it.

**Developer's answer (2026-12-13)**: go with the recommendation — keep the cap at 20 MiB; the
note route owns its own constant.

### e12

**Reproduced** (this tree): D5 prints four lines — a ten-second timeout constant and a
subprocess call in each of `cmd/musterd/open.go` (:13, :27) and `internal/server/openpath.go`
(:20, :44). D6 prints ten — the dashboard open's timeout (`open.go:11,13,24`), the flag default
spelled as a string literal (`cmd/musterd/main.go:176`), and the route's own default, timeout and
exec function with their uses (`openpath.go:19,20,43,55,58,104`). Both red today.

**Cause.** The open-path route was the second user of `-open-cmd`
(kb:adr/terminal-links-open-path-shares-open-cmd-flag) and got its own runner, timeout and
default instead of the capability being extracted (kb:adr/process-second-user-extracts-owner).

**What did not hold.** Two of the research's check lines: `! rg '"open"' cmd/musterd/main.go`
can never pass — the `-open` flag's own name is on line 175 — so the check below names the
default's spelling instead; and "`openpath_test.go` unchanged" — `TestHandleOpenPath_ExpandsTilde`
passes an empty command and asserts the recorder saw `open` ("an empty command defaults to
open"), which stops being the feature's behaviour once the fallback lives in the owner (Proof).

**Developer's answer (2026-12-13)**: go, with the recommendations — a new leaf package
`internal/opener` with one entry point both call; the fallback and the timeout live in it.

## Requirements

### Must Have

- **REQ-1**: The note save route bounds its request body with a constant of its own,
  `maxNoteBodyBytes = 20 << 20`, declared beside its handler in `internal/server/note.go`; nothing
  outside the ingest files reads the ingest route's body-cap constant. What a client observes is unchanged: a body
  over 20 MiB is `413 request_too_large` "note is too large to save" with the note untouched, and
  a multi-megabyte note under the bound is stored whole. (e11) → D4, D7
- **REQ-2**: `internal/opener` is the one owner of running the open program, a leaf package
  importing only the standard library: `const DefaultCmd = "open"`, a `Timeout` constant of ten
  seconds, and `Run(ctx context.Context, cmd string, args ...string) error`, which runs `cmd`
  (an empty `cmd` runs `DefaultCmd`) with `args`, bounded by `Timeout` under `ctx`, and returns the
  program's error. `Run` is the exported no-seam wrapper the testing convention names
  (`tmux.Preflight` → `preflighter`): it calls `newRunner().open(ctx, cmd, args...)`, where
  `runner` is an unexported struct whose one field, `run func(ctx context.Context, name string,
  args ...string) error`, is the subprocess seam `newRunner` sets to the real exec; the fallback
  and the timeout live in `open`. (e12) → D1
  *Amended (review cycle 1, maintainability Minor 1,
  `internal/opener/opener.go:9-12`): the ten-second bound is unexported — measured, no caller
  outside the package reads it, and the sibling it is modelled on keeps its bound unexported. The
  package's exported surface is `DefaultCmd` and `Run`.*
- **REQ-3**: Every copy is on the owner: `cmd/musterd/open.go` and `internal/server/openpath.go`
  hold no exec call, no timeout and no default of their own, and the `-open-cmd` flag's default is
  `opener.DefaultCmd`. (e12) → D5, D6
- **REQ-4**: Nothing a caller observes changes. The dashboard auto-open still runs on its own
  goroutine, still only warns on any failure (the warning never carries the URL), and a missing
  program still lets the daemon reach its serving state. The open-path route still opens or
  reveals as before, still maps a failed run to `500 open_failed` with its fixed message, and its
  run still outlives the request (`context.WithoutCancel`). The feature keeps its injectable run
  port (`openRunner`), now defaulting to `opener.Run`; `internal/server/server.go` is not edited.
  (e12) → D2, D3

## Affected Files

### Daemon (daemon-impl)

- `internal/server/note.go` — REQ-1: `maxNoteBodyBytes`, used at the `MaxBytesReader` call.
- `internal/opener/opener.go` — REQ-2: new. Its sibling leaf packages are `internal/pathutil`,
  `internal/atomicfile`, `internal/boundedwait` and `internal/keyedlock`; the seam's model is the
  tmux preflighter REQ-2 names.
- `cmd/musterd/open.go` — REQ-3, REQ-4: the dashboard open hands its run to the owner; its own
  timeout constant and its `os/exec` import go.
- `cmd/musterd/main.go` — REQ-3: the `-open-cmd` flag's default is `opener.DefaultCmd` (:176).
- `internal/server/openpath.go` — REQ-3, REQ-4: the route's own default, timeout constant and
  exec function, its empty-command fallback and the `context.WithTimeout` in `openPath` go; a nil
  `run` becomes `opener.Run`.

Already done by the orchestrator (not yours to redo): `docs/features/connection/spec.md`'s `go:`
frontmatter owns `internal/opener/**`.

### Tests (daemon-tests — not daemon-impl)

- `internal/opener/opener_test.go` — REQ-2: new, red-first (Proof).
- `internal/server/openpath_test.go` — `TestHandleOpenPath_ExpandsTilde` passes a named command
  and drops its "an empty command defaults to open" assertion, which the owner's table now holds
  (Proof).

## Proof

Two refactors. No display, wire or stored value changes, and the developer refuses kept tests
that only check something is gone, so each entry's proof is the behaviour its owner holds plus
its ownership check lines, run by the orchestrator before (quoted in Findings) and after.

- **e12, the owner, red today and green after** — written by **daemon-tests**, red-first, in
  `internal/opener/opener_test.go` (new, `package opener`, constructing `&runner{run: fake}` as
  REQ-2 pins it; red today because the package does not exist — the build failure is the red):
  - `TestOpen`, one table over a recording fake: an empty command runs the default
    (`assert.Equal(t, "open", got.name)` — the literal, so the default's value is pinned once) with
    its arguments passed through; a named command runs as given with its arguments in order; the
    program's error is returned to the caller (`assert.ErrorIs`).
  - `TestOpen_BoundedByTimeout`, inside `synctest.Test`: a fake that blocks until its context is
    done and returns the context's error; the call returns `context.DeadlineExceeded` after
    exactly ten seconds of the bubble's clock (asserted as a literal duration, never as the
    owner's constant, so the bound's value is pinned once). No subprocess, no wall-clock wait.

  In the same commit `TestHandleOpenPath_ExpandsTilde` (`internal/server/openpath_test.go`) passes
  a named command and loses its "an empty command defaults to open" assertion: `TestOpen`'s first
  row replaces it where the behaviour now lives, and the log names the pair. That edit is green
  today and after. (D1, D2)
- **e12, guards, unchanged** — `internal/server/openpath_test.go` (`TestHandleOpenPath_ClassifiesByTarget`,
  `_ErrorTable`: what is opened or revealed with which command and arguments, and the fixed 500),
  `cmd/musterd/open_test.go` (`TestOpen_*`: the real binary runs a stub `-open-cmd` once, never
  without a terminal, and a missing program still reaches the serving state), and the cycle gate's
  scoped E2E run over the features' specs (`terminal-links.spec.ts` drives the route through a
  recording `-open-cmd` program — the one test that crosses the feature's default run port). (D2, D3)
- **e12, ownership, red today and green after** — D5, D6; orchestrator-run.
- **e11** — a constant de-duplication at the same value has no behaviour a test could falsify.
  Its guard is `TestHandleSetNote_413OverTheBodyBound` (`internal/server/note_test.go`), unchanged
  and green before and after: it posts literal sizes (21 MiB → 413, a multi-megabyte note → 204),
  so it pins the note route's bound independently of ingest's constant (D4). Its ownership check
  is D7, red today on `internal/server/note.go:39`; orchestrator-run, no agent writes a test.

## Edge Cases

1. An empty command (a hand-built `server.Config`) runs the default → D1
2. The open program never exits: it is stopped at the bound and the error returned — the
   dashboard open warns, the open-path route answers `500 open_failed` → D1 (shared with edge
   case 1; the bound), D2 (the
   route's mapping, `_ErrorTable`'s "open command fails" row)
3. The open program does not exist: the daemon still reaches its serving state → D3
4. A note body over 20 MiB → D4

## Acceptance Criteria

### Automated Checks

```checks
D1 go test -count=1 ./internal/opener/
D2 go test -count=1 -run 'TestHandleOpenPath' ./internal/server/
D3 go test -count=1 -run 'TestOpen_' ./cmd/musterd/
D4 go test -count=1 -run 'TestHandleSetNote' ./internal/server/
D5 ! rg -n 'exec\.Command|10 \* time\.Second' cmd/musterd/open.go internal/server/openpath.go
D6 ! rg -n '"open-cmd", "open"|defaultOpenCmd|openCmdTimeout|openDashboardTimeout|execOpen' --type go cmd internal
D7 ! rg -n 'maxIngestBodyBytes' --type go internal cmd -g '!internal/server/ingest*.go'
D8 make lint
```

### Reviewer-Verified

- `internal/opener` imports only the standard library and has one exported entry point, `Run`.
- `openDashboard` keeps its goroutine and its warn-only log, and the log never carries the URL.
- The open-path handler still detaches the run from the request (`context.WithoutCancel`), and
  `internal/server/server.go` is unchanged.
- `maxNoteBodyBytes` is `20 << 20`, declared in `internal/server/note.go`.
- No kept test only checks that something is gone (the developer's standing ruling).

## Doc Delta

**notes** (`docs/protocol.md` § `sessions.note`) — becomes true: the note request body is bounded
at 20 MiB, the note route's own bound, as a transport guard. Stops being true: that the bound is
"the ingest ceiling". Status, code, message and threshold are unchanged; no protocol shape
changes, so no version bump.

**diagram** (`docs/diagrams/daemon-components.md`, kb:diagram/daemon-components) — becomes true:
`internal/opener` is a shared primitive (running the `-open-cmd` program: its default, its
timeout, its exec) beside `pathutil`, `atomicfile`, `boundedwait` and `keyedlock`, imported by
`cmd/musterd` and `internal/server`. Stops being true: nothing.

No feature spec sentence changes for connection or terminal-links.

## Out of scope

- `tools/runs/main.go:57` runs `open` on the runs page's URL through its own exec helper. It is a
  dev tool outside the binary (`tools/CLAUDE.md`); whether it should call `opener.Run` is the
  developer's to file.
