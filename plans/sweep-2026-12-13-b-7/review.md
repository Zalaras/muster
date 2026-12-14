# Review: sweep-2026-12-13-b-7

**Plan**: sweep-2026-12-13-b-7
**Verdict**: approved
**Cycle**: 1
**Gates**: 0 failed
**Parts**: code, maintainability | skipped: browser
**Part verdicts**: code approved, maintainability approved

_Merged by orch-state.py merge-review; the verdict is computed from the parts and the gate run, never edited by hand._

## Correctness review

# Correctness review: sweep-2026-12-13-b-7

**Plan**: sweep-2026-12-13-b-7
**Part verdict**: approved
**Cycle**: 1
**Pack**: kb: pack 27255 words (budget 30000)

## Requirements

| Req | Implemented | Tested | Status |
|-----|-------------|--------|--------|
| REQ-1 | Yes — `maxNoteBodyBytes = 20 << 20` in `internal/server/note.go:32`, used at the `MaxBytesReader` call (`:42`); D7 finds no reader of `maxIngestBodyBytes` outside `ingest*.go` | Yes — `TestHandleSetNote_413OverTheBodyBound` unchanged, posts literal sizes (D4) | pass |
| REQ-2 | Yes — `internal/opener/opener.go`: `DefaultCmd`, `Timeout = 10 * time.Second`, `Run` → `newRunner().open`, unexported `runner{run}` seam set to `exec.CommandContext(...).Run()`; fallback and `WithTimeout` live in `open`; imports `context`, `os/exec`, `time` only | Yes — `TestOpen` (default literal `"open"`, args in order, `ErrorIs` on the program error), `TestOpen_BoundedByTimeout` (synctest, literal `10*time.Second`, `require.ErrorIs` DeadlineExceeded) | pass |
| REQ-3 | Yes — `cmd/musterd/open.go` and `internal/server/openpath.go` hold no exec, timeout or default; `-open-cmd` default is `opener.DefaultCmd` (`main.go:177`) | D5, D6 (orchestrator-run, green) | pass |
| REQ-4 | Yes — `openDashboard` keeps its goroutine and warn-only log (no URL field); open-path keeps `context.WithoutCancel` (`openpath.go:65`), the fixed `500 open_failed`, and `openRunner` now defaulting to `opener.Run`; `server.go` not in the diff | Yes — `TestHandleOpenPath_*` (D2), `TestOpen_*` in `cmd/musterd` (D3), scoped E2E incl. `terminal-links.spec.ts` | pass |

## Build & Tests

E2E tests: pass (52, scoped to 7 files) · Daemon tests: pass (5 packages scoped: cmd/musterd, internal/cli, internal/opener, internal/server, tools/plugin-eval) · Web tests: pass (3664) · Render tests: pass (681) · Daemon build: pass · Web build: pass · Lint: pass (0 issues) — all read from $GATES_LOG_DIR (35 lines, 0 failed, 3 warn-only)

## Acceptance Checks

| ID | Command | Result |
|----|---------|--------|
| build | `go build ./...` | pass |
| lint | `make lint` | pass (0 issues) |
| web-build | `make web-build` | pass |
| web-test | `make web-test` | pass (3664) |
| renderfix-tag | `renderfix_tag` | pass |
| render-lint | `make render-lint` | pass |
| web-lint | `make web-lint` | pass |
| contrast | `make contrast` | pass |
| features-inventory | `features_inventory` | pass |
| versions | `make check-versions` | pass |
| e2e-honest | `! rg -n 'test\.(skip\|fixme\|only)\(' web/e2e` | pass |
| kb-check | `make check-kb` | pass (842 records, 0 problems) |
| e2e-lint | `make e2e-lint` | pass |
| features | `go tool kb scope --plan … --touch` | pass |
| comments | `comment-checks.py --gates` | pass |
| comment-ledger | `go run ./tools/commentpass verify …` | pass |
| behind-main | `behind_main 643198ef` | pass |
| criteria | `criteria-check.py` | pass |
| doc-checks | `doc-checks.py --skip-diagrams` | pass |
| suite-docs | `suite_docs_guard` | pass |
| size | `size-warn.sh --changed` | WARN (4) — review-maintainability's |
| e2e-level | `e2e-lint.sh --census` | WARN (8) — census only |
| test | `make test PKG=…` | pass |
| render-fixtures | `make check-render-fixtures` | pass |
| render-test | `make render-test` | pass (681) |
| e2e | `make e2e SPECS='…7 specs…'` | pass (52) |
| test-cost | `test-cost.py` | WARN (0 hits) |
| D1 | `go test -count=1 ./internal/opener/` | pass |
| D2 | `go test -count=1 -run 'TestHandleOpenPath' ./internal/server/` | pass |
| D3 | `go test -count=1 -run 'TestOpen_' ./cmd/musterd/` | pass |
| D4 | `go test -count=1 -run 'TestHandleSetNote' ./internal/server/` | pass |
| D5 | `! rg -n 'exec\.Command\|10 \* time\.Second' cmd/musterd/open.go internal/server/openpath.go` | pass |
| D6 | `! rg -n '"open-cmd", "open"\|defaultOpenCmd\|openCmdTimeout\|openDashboardTimeout\|execOpen' --type go cmd internal` | pass |
| D7 | `! rg -n 'maxIngestBodyBytes' --type go internal cmd -g '!internal/server/ingest*.go'` | pass |
| D8 | `make lint` | pass (deduped to the gates' lint line) |
| DOC | doc upkeep + Doc Delta vs what shipped | pass — no `deviation:` lines; the developer's e11 answer is recorded as `kb:adr/notes-request-bounded-by-own-cap` (`proposed`, `refs: plan:sweep-2026-12-13-b-7`, supersedes the ingest-ceiling record) and describes what shipped; `connection` spec `go:` owns `internal/opener/**`; TODO tick is the sweep loop's on `main`. Doc Delta: `docs/protocol.md:1258` today says "the ingest…" ceiling, and the shipped note route now bounds at 20 MiB by its own constant, so the notes line holds; `internal/opener` is imported by exactly `cmd/musterd` (`open.go`, `main.go`) and `internal/server` (`openpath.go`), so the diagram line holds |

## Reviewer-Verified Criteria

| ID | Criterion | Result | Evidence |
|----|-----------|--------|----------|
| RV1 | `internal/opener` imports only the standard library and has one exported entry point, `Run` | pass | imports `context`, `os/exec`, `time`; the only exported func is `Run` (the other exported names are the two constants REQ-2 names) |
| RV2 | `openDashboard` keeps its goroutine and its warn-only log, and the log never carries the URL | pass | `cmd/musterd/open.go:18-24`: `go func()`, `log.Warn()…Str("open_cmd", cmdName)`, no url field |
| RV3 | Open-path handler still detaches the run from the request; `server.go` unchanged | pass | `openpath.go:65` `context.WithoutCancel(r.Context())`; `git diff main..HEAD --stat` lists no `internal/server/server.go` |
| RV4 | `maxNoteBodyBytes` is `20 << 20`, declared in `internal/server/note.go` | pass | `note.go:32` |
| RV5 | No kept test only checks that something is gone | pass | the two new tests assert behaviour; `TestHandleOpenPath_ExpandsTilde` lost an assertion whose behaviour moved to `TestOpen`'s first row, gained none |

## Hard-Rule Checklist

| # | Rule | Result |
|---|------|--------|
| 1 | Adapter boundary | pass — no Claude-Code-format knowledge in the diff |
| 2 | Terminal-output state parsing | pass |
| 3 | Blocking hook handler | pass — no hook path touched |
| 4 | Bare tmux / resize-pane | pass — no tmux invocation in the diff |
| 5 | Payload logging | pass — the only logs carry the error and `open_cmd` |
| 6 | Empty-gauge dishonesty | pass — n/a |
| 7 | Session identity on `session_id` | pass — n/a |
| 8 | Settings trespass | pass |
| 9 | Real `claude` outside canary/probes | pass — tests use recording fakes and a stub `-open-cmd` |

## Issues

### Critical
None.

### Major
None.

### Minor
None.

### Notes
1. **[note]** `-open-cmd ""` now means `open` for the dashboard auto-open too. Before, the dashboard ran `exec.Command("")` and warned, while the route used `open`. This is what REQ-2 asks for (an empty `cmd` runs `DefaultCmd`, and both callers go through `Run`), and no client observes it. Recorded so nobody reads it as an unintended change.
2. **[note]** With a hand-built `server.Config` that has an empty `OpenCmd`, the open-path failure log now writes `open_cmd=""` instead of `"open"` (`openpath.go:73`). The resolved name lives only inside `opener`. Production always passes the flag's default, so this shows only in that hand-built case.
3. **[note]** The size log's `paralleltest` warning on `TestHandleOpenPath_ExpandsTilde` and the `main.go` funlen/filelen lines are for review-maintainability.

## Maintainability review

# Maintainability review: sweep-2026-12-13-b-7

**Plan**: sweep-2026-12-13-b-7
**Part verdict**: approved
**Cycle**: 1
**Pack**: kb: pack 18071 words (budget 30000)
**Scope**: 6 files from `git diff main...HEAD -- cmd internal web/src ':!*_test.go' ':!*.test.ts'` (5 Go files plus the generated trailer of `internal/server/CLAUDE.md`)

## Files

| File | Siblings opened | design: line | Size warnings | Result |
|------|-----------------|--------------|---------------|--------|
| internal/opener/opener.go (new) | internal/tmux/preflight.go (the shape it says it matches), internal/server/notifybrowser.go, internal/locate/spotlight.go, internal/atomicfile, internal/pathutil | yes ("leaf stdlib-only package; shape matches `tmux.Preflight`/`preflighter`") | none | Minor 1 |
| cmd/musterd/open.go | main.go, preflight.go, stdin.go | covered by the opener line | none | pass |
| cmd/musterd/main.go | open.go, preflight.go | n/a (one-line flag default) | funlen ×2 (`parseFlags`, `runDaemon`), filelen 586 > 500; no reason given | Minor 2 |
| internal/server/openpath.go | notifybrowser.go, locate.go, server.go:240 | covered by the opener line | none | pass |
| internal/server/note.go | ingest.go:20, locate.go:17-20, diffreview.go:119 | no `design:` line needed (a constant, explained by kb:adr/notes-request-bounded-by-own-cap) | none | pass |
| internal/server/CLAUDE.md | — | generated trailer (`make gen-kb`) | none | pass |

**Reuse check (question 1 and 8, reverse).** `rg -n 'exec\.Command' --type go cmd internal -g '!*_test.go'` lists one remaining runner of the open program, the new owner:

```
internal/opener/opener.go:20:		return exec.CommandContext(ctx, name, args...).Run()
internal/locate/spotlight.go:34 … internal/server/notifybrowser.go:75 … (mdfind, lsof/ps, git, tmux, gh — other programs, each with its own seam)
```

`rg -n '"open"|opener\.|openCmd' --type go cmd internal -g '!*_test.go'` shows the flag default (`cmd/musterd/main.go:177`) and both callers (`cmd/musterd/open.go:20`, `internal/server/openpath.go:49`) now go through `internal/opener`; no `"open"` literal for the program is left in `cmd`/`internal`. The extraction moved both in-scope copies (§ Design "An extraction moves every copy"). The two callers sit in two features (connection, terminal-links) and the owner is its own package, per § Design "A capability with a second user gets its own owner".

**Shared state (question 3).** None introduced. `opener.Run` builds a fresh `runner` per call; `openDashboard`'s goroutine captures only immutable arguments and the logger.

**Layering (question 4).** `server.go:240` is unchanged (`register(s, newOpenPathFeature(cfg.OpenCmd, nil, cfg.Logger))`); the `main.go` change is a flag default. No composition-root logic. `internal/opener` imports only the stdlib.

## Issues

### Critical

### Major

### Minor
1. **[daemon-impl]** `internal/opener/opener.go:9-12` exports `Timeout`, which nothing outside the package reads (`rg -n 'opener\.Timeout' --type go cmd internal` returns nothing; the package's own test hard-codes `10*time.Second`). The `design:` line says the shape matches `tmux.Preflight`/`preflighter`, but that sibling keeps its bound unexported and on the seam: `const preflightTimeout = 2 * time.Second` (`internal/tmux/preflight.go:15`) and `timeout time.Duration` as a `preflighter` field (`:28`). The divergence has no reason in Decisions (§ Design "Match the siblings"). A fix must leave the package's exported surface holding only what a caller uses, or state in Decisions why `Timeout` is public.
   id: internal/opener/opener.go:Timeout:exported-without-caller-diverges-from-preflighter | confidence: 70
2. **[daemon-impl]** `cmd/musterd/main.go` is a touched file with three size warnings in the gates' `21-size.log` (`parseFlags` 58 > 40 statements, `runDaemon` 48 > 40, file 586 lines > 500), and `daemon-implementation.md` `## Decisions` gives no reason for them (§ Design "Size is read, not obeyed"; kb:adr/process-size-linters-warn-never-fail). The warnings predate the branch (main has 585 lines; this branch adds one import line), so the fix is a reason line in Decisions that says so and holds. It is not a split.
   id: cmd/musterd/main.go:size-warn:no-reason-in-decisions | confidence: 85

### Notes
1. **[note]** `kb:diagram/daemon-components` does not show `internal/opener` or its two import edges (`cmd/musterd → internal/opener`, `internal/server → internal/opener`). It belongs under "Shared primitives" beside `atomicfile`/`pathutil` (no internal imports), and the prose list of shared primitives above the diagram should name it. This is for doc-reconcile.
2. **[note]** Outside the scope: `tools/runs/main.go:57` still runs `open` on its URL through its own `output` helper, a third copy of the idea that `internal/opener` now owns. `tools/runs` is a separate developer-tool binary, not shipped, and the plan names it. If it is ever brought onto the owner, it is a small extraction proposal for the run.
3. **[note]** `internal/opener` builds its production run func as an inline closure in `newRunner`. Its siblings name theirs (`runCommand` at `internal/tmux/preflight.go:42`, `runBrowserCommand` at `internal/server/notifybrowser.go:74`). This is taste and needs no change.
4. **[note]** `internal/server/openpath.go` keeps its own `openRunner` seam above `opener.Run`, which is right. The server tests need a no-fork injection point, and the timeout and default-program rules are now tested once, in `internal/opener`, instead of per caller. One consequence: with a zero-value `Config{}`, the `open_cmd` log field at `openpath.go` logs `""` where it used to log `open`, because the default now applies inside `opener.Run`. Production always passes the flag default, so this only reaches test logs.
