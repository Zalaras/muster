# Step 5 — mechanical enforcement of the test-writing rules (plan/s5-lint)

Run unattended 2026-12-12/13 in `../muster-s5-lint`. Policy held: size and duplication warn, never
fail (kb:adr/process-size-linters-warn-never-fail); a rule ban (sleeps) fails with a reasoned
`//nolint` escape.

## Added

| What | Where | Fails or warns |
|---|---|---|
| `thelper`: named helpers start with `t.Helper()`, `t` first | `.golangci.yml` (`make lint`) | fails |
| `forbidigo`: `time.Sleep` banned in `_test.go` | `.golangci.yml` (`make lint`) | fails; escape `//nolint:forbidigo // <why>` |
| `paralleltest`: test or subtest missing `t.Parallel()` | `size-warn.sh` `--enable-only funlen,dupl,paralleltest` | warns; escape `//nolint:paralleltest // <why>` |
| Duplicated blocks in `web/src/**/*.test.ts`, `web/render/**/*.ts`, `web/e2e/**/*.ts` | `web/scripts/test-dupl.mjs`, run by `size-warn.sh` (scoped by `--changed`) | warns |
| No real-time sleep in a Vitest file | `web/scripts/unit-lint.sh` rule 1, in `npm run lint` → `make web-lint` → `make check` and the gates | fails |
| Hand-built DOM stand-in in a changed Vitest file | `unit-lint.sh` rule 2; `--census` for all; gates `run_warn unit-dom` | warns |
| Test cost signal | `.claude/skills/orchestrate/scripts/test-cost.py`, `make test-cost`, gates `run_warn test-cost` after `render-test` and the e2e gate | prints only, exit 0 always |
| gates_test case | `test_the_cost_signal_reads_the_reports_after_the_sweeps_and_never_fails` | — |
| One line per rule in `docs/conventions.md` beside the rule it enforces | § Design, § Writing tests | — |

## Decisions

- **thelper exempts table-row closures.** 99 of the 102 first hits were `func(t *testing.T, …)`
  literals inline in a table row (a row's check). Marking those `t.Helper()` would report a failure
  at the loop's call site rather than the failing line inside the row, which is worse. An
  exclusion rule matches a func literal opening after `{`, `,`, `(` or `field:`; named helpers and
  closures assigned with `:=` are still checked. `tb.name` is off: `testing.TB` params are named `t`
  across the tree and renaming them buys nothing.
- **forbidigo skips `test/canary/`.** The canary drives the real `claude` binary; its 15 sleeps
  wait on that process's wall clock (interrupt timing, settle windows). One path exclusion with a
  reason instead of 15 identical nolints.
- **forbidigo is test-only** (`path-except: _test\.go`); production sleeps (renderfix, plugin-eval
  world) are out of scope.
- **paralleltest warns from size-warn**, not a separate pass: size-warn already runs golangci-lint
  with the repo config and `--enable-only`, and gates already run size-warn as `run_warn`. Measured:
  a `//nolint:paralleltest // why` does not trip `nolintlint` in `make lint` (paralleltest not
  enabled there), and silences the warning. Whole tree: 827 hits; this branch's `--changed`: 66.
- **jscpd 5.4.3** (released 2026-11-08), exact-pinned devDependency. It handles TypeScript, emits a
  JSON report with line ranges, and with `--absolute` gives full paths (the default is basenames).
  Thresholds 100 tokens / 10 lines: 23 clones whole tree (70/8 gave 123, 150/10 gave 6). One
  `WARN` line per in-scope side, as golangci `dupl` prints one per fragment. With `--changed` a
  clone is reported when either side is a changed file.
- **unit-lint rule 1** matches a `setTimeout(` (not `.setTimeout`) whose same-line delay is not the
  literal `0`. A zero-delay flush (`setTimeout(resolve, 0)`, used twice in the tree) is a macrotask
  flush, not a wait, and passes. A file that calls `vi.useFakeTimers` is skipped (its setTimeout is
  fake). The tree was already clean.
- **unit-lint rule 2** counts 32 of 140 Vitest files today (the brief estimated 19; this pattern
  also counts `vi.stubGlobal("HTMLElement"|"Node"|"…Event")` and `globalThis.X =`). It warns on
  changed files only; `--census` lists them. `localStorage`/`fetch`/`crypto` stubs are not DOM and
  are not counted.
- **test-cost counts statically** for both sides: `git grep -c` of declaration lines at the
  merge-base and in the working tree — `func Test` (Go), `it(`/`test(` with `.each` (Vitest),
  `test(` + `test.step(` (render, E2E). No report is needed for main, and both sides are read the
  same way. Table rows and `t.Run` are deliberately not counted. It also prints declarations
  added/removed on the branch (git diff), and the 10 slowest tests across `e2e.json` and
  `render.json`, marked `new` when their declaring line was added on the branch; a missing report
  is named, a report older than HEAD's commit is flagged STALE.
- **test-cost sits after `run_e2e_gate`** inside the baseline slow-suites block, as `run_warn`, so
  it never changes a gate's pass/fail and does not run when a fast check is red (the suites did
  not run either).

## Sleeps

Converted (10 files, 14 sites; with the 14 nolinted and 14 canary sleeps, all 42 accounted for):

| Site | Now |
|---|---|
| `internal/atomicfile/atomicfile_test.go` mtime test | backdate with `os.Chtimes` instead of waiting for the clock |
| `internal/claudecode/settings_test.go` mtime test | same |
| `tools/gatelock/main_test.go` abandoned-waiter poll loop | `assert.Eventually` |
| `internal/server/shells_remove_lock_test.go` 300 ms poll loop | `assert.Never` |
| `internal/server/usagepoll_test.go` coalesced refresh | `assert.Never(requests != 2)` |
| `internal/server/ingest_test.go` marker never logged | `assert.Never` |
| `internal/server/plainshell_test.go` parent stays alive | `assert.Never` |
| `cmd/musterd/open_test.go` ×3 auto-open must not fire | `assert.Never(fileExists)` (new `fileExists` helper) |
| `internal/server/update_test.go`, `update_check_test.go` "reach the held HTTP call" | `require.Eventually(origin.totalRequests() >= 1)` — the fake origin counts before it holds |
| `internal/server/update_test.go` disabled check makes no request | `assert.Never` |

Kept with `//nolint:forbidigo // <why>` (14):

| Site | Why |
|---|---|
| `cmd/musterd/httpstop_test.go:143` | net/http's real conn-state grace timer over a real socket; synctest cannot bubble network I/O |
| `cmd/musterd/httpstop_test.go:173` | window for a hijacked conn to be (wrongly) closed after Stop; no event exists for a close that must not happen |
| `cmd/musterd/open_test.go:163` | a late second invocation by the musterd subprocess; the file is re-read after the window |
| `internal/server/launchermodels_test.go:199` | scheduling headroom only; the assertion holds under any interleaving |
| `internal/server/launchermodels_test.go:340` | headroom for a wrongly ctx-bound run to return early |
| `internal/server/terminal_test.go:553` | sampler interval against a real tmux server's attach count |
| `internal/server/wshub_closeall_test.go:52` | headroom for closeAll to reach the slow peer; the assertion holds either way |
| `internal/session/manager_test.go:968`, `:994` | inside `synctest.Test` — advances the bubble's fake clock (the correct idiom; forbidigo cannot tell) |
| `internal/session/manager_test.go:4041` | widens the check-then-claim race window the lock under test closes |
| `internal/session/manager_writeorder_test.go:465` | staggered persist durations make writes finish out of ticket order, the case under test |
| `internal/session/manager_writeturnstile_interleave_test.go:519`, `:574` | no chain-head signal exists for internally drawn tickets |
| `tools/gatelock/main_test.go:111` | releases a real flock after a delay so the measured wait is real |

thelper fixes: `dialGlobal(t, httpSrv)` param order (`globalterminal_test.go`), `t.Helper()` in
two `:=` closures (`respond_routes_test.go`) and `failingRunCmd` (`tools/versions/main_test.go`).

## Verification

- `make lint`: `0 issues.`; `make check`: exit 0; `make test`: all `ok`.
- `make e2e SPECS=e2e/auth.spec.ts` once (5 passed) to produce `e2e.json` for test-cost; no
  render report was produced (the render harness belongs to the s5-render worktree).
- `size-warn.sh --changed` on this branch: 137 hits, of which 66 paralleltest and 25 TypeScript dupl.
