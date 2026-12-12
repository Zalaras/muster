# Audit: the Go (daemon) unit-test tier

Read-only audit, 2026-12-12, `main` at 18ffcd91, go1.27.5. No repo file edited. Scripts and raw
output: `/private/tmp/claude-501/s/542234575452/scratchpad/` (`ratio.sh`, `dupe/` AST
near-duplicate finder + `sim.py`, `helpercheck/`, `t_*.json` per-package `go test -json` timings).

## Verdict in one paragraph

The ~2:1 test:prod ratio is **mostly real coverage, not bloat**. The core logic packages
(`internal/session` machine/rail/groups, `internal/claudecode` interpret/merge) are table-driven,
cross every source state for invariants, use fakes at consumer ports, and every one of 369 helpers
calls `t.Helper()`. The waste is concentrated and mechanical: **(1)** handler tests in
`internal/server` written one-function-per-field/per-route instead of one table per behaviour,
**(2)** fix waves adding a new `Test…` beside an existing table instead of a row in it,
**(3)** a repeated 8-line "make a manager, seed a repo, create, launch" preamble, and
**(4)** review-history comments. Realistic consolidation is **~4–6k lines (6–9% of 65k)** without
losing a case. The bigger payoff is not lines but **wall time**: the suite runs almost entirely
serially (11 `t.Parallel()` calls in 2,232 tests) and waits out real timeouts that
`testing/synctest` would make instant.

## 1. Guidance vs current Go best practice

What the agent is told (`.claude/agents/daemon-tests.md`, `docs/conventions.md` § Go and § Testing,
`test/CLAUDE.md`, kb:adr/process-test-levels-journey-property-logic,
kb:adr/process-size-linters-warn-never-fail, kb:adr/process-adapter-run-seam-constructor-default):

| Practice | Stated? | Notes |
|---|---|---|
| Table-driven tests + `t.Run` subtests | Yes (§ Go, agent brief) | Matches the Go wiki TableDrivenTests. |
| "Duplicated test bodies become table rows", reuse helpers | Yes (agent brief) | Enforced only via `dupl` **warnings**, only on changed files, and `dupl`'s 150-token default threshold misses the 8–20-line twins that dominate here (§3.2). |
| Cheapest level that falsifies (logic/render/E2E) | Yes, strongly | Good, and better than most external guides. |
| Fakes at consumer interface; injectable run seams, no `$PATH` shims | Yes | Matches Go's "accept interfaces" testing idiom. |
| Real tmux only on a per-test socket | Yes | Good. |
| Invariants crossed from every source state; ≥2-instance destructive paths | Yes (lessons) | Ahead of external practice; visibly followed (`machine_test.go:617`, `railorder_test.go:76`). |
| `t.Helper()` on helpers | Implicit only | Followed anyway: 369/369 helpers call it. |
| `t.Cleanup`, `t.TempDir` | Not stated | Used heavily (279 / 744). |
| `t.Context()` (Go 1.24) instead of `context.Background()` | **Missing** | 1,725 `context.Background()` vs 30 `t.Context()`. `usetesting` linter not enabled. |
| `t.Parallel()` | **Missing** (neither encouraged nor forbidden) | 11 uses. Each test already builds its own TempDir/store/socket per the "never share state" rule, so most are parallel-safe by construction. |
| `testing/synctest` (GA in Go 1.25) for timers/timeouts | **Missing** | 0 uses; 27 `time.Sleep`, 133 `Eventually` polls, several tests that wait out a real 5 s timeout. |
| Golden files (`testdata/` + `-update`) for rendered text | **Missing** | 1 testdata dir in the tree; text renderers are asserted line by line. |
| Fuzzing for parsers | **Missing** | 0 `Fuzz` functions, despite hook/status-line/transcript parsers in `internal/claudecode` and `internal/triage/sanitize` — classic fuzz targets. |
| `cmp.Diff` / stdlib assertions | Deliberately not — testify is the settled stack (`require` setup, `assert` verdicts; `testifylint` enabled) | Go wiki TestComments prefers plain Go + `cmp`; this is a conscious deviation and not worth re-litigating. |
| Test names short, describing the case | **Missing** | Avg name 46 chars, 114 names > 70 chars (e.g. `TestHandleCreateIssue_PostFailure_2xxUnparseableBody_Returns502MentioningMayHaveBeenCreated`). Long names are a symptom of one-function-per-case. |
| Comments describe behaviour, not history | Covered for prod by the comment pass | **81** test comments cite "review cycle N Minor/Major", "Fix Attempt N", "review.md Critical 4" — history the conventions forbid elsewhere. |

**What actively pushes toward bloat**

1. **Per-criterion bookkeeping.** Every `D*` criterion must map to a named test in the log
   (criteria-check.py). The cheapest way for an agent to satisfy that is one new top-level test per
   criterion, named after it, rather than a row in an existing table. That is exactly the shape of
   the prefs and auth families below.
2. **Fix waves append, never fold.** A reviewer Minor becomes a new `Test…` with a comment
   citing the cycle (e.g. `railorder_test.go:266` and `:323` are two table tests with an identical
   loop body — the second added a "gappy" starting state that is just more rows for the first).
3. **Sonnet/medium agent with a per-plan scope.** It reads "the existing `_test.go` beside it" and
   matches patterns, so the first file's one-function-per-field shape is copied by each later plan
   (prefs: view/density → usageModel → railSort → theme → railDensity/railActivity →
   notifications → hideEnded, each a new block of ~6 functions).
4. **`dupl` is warn-only, changed-files-only, and token-threshold-blind** to short twins, so the
   only duplication check never fires on the pattern that actually repeats.

## 2. Measured findings

### 2.1 Shape of the suite

- 269 test files, 2,232 top-level `Test` funcs, 1,022 `t.Run` calls, 389 table loops.
- testify: 11,885 assertion calls; plain `t.Fatal/Errorf` 405 (70 files, mostly tools/).
- Comment lines 6.8k (9% of test lines; prod is 14%). Doc comment above a Test averages 2.3
  lines; 78 tests carry ≥ 8-line doc comments (871 lines).
- Fuzz 0, Bench 0, Example 0, synctest 0, golden files ~0.

### 2.2 Per-package ratio (test lines / prod lines)

| Package | prod | test | ratio |
|---|---:|---:|---:|
| internal/server | 15,471 | 29,534 | 1.91 |
| internal/session | 5,444 | 20,461 | **3.76** |
| internal/claudecode | 2,794 | 5,729 | 2.05 |
| cmd/musterd | 1,312 | 3,444 | 2.62 |
| internal/store | 1,485 | 2,459 | 1.66 |
| internal/tmux | 994 | 2,215 | 2.23 |
| internal/usage | 361 | 1,113 | 3.08 |
| internal/atomicfile | 47 | 191 | 4.06 |

`internal/session` is high on purpose (state machine, reconcile, rail/group invariants — the
"exhaustive" tier § Testing demands), but its `manager_test.go` (3,926 lines, one file) carries
most of the setup repetition (§2.4). `internal/server/prefs*_test.go` is **1,536 test lines for
412 prod lines** (3.7×).

Largest files: `session/manager_test.go` 3,926; `server/issue_test.go` 1,665;
`session/machine_test.go` 1,227 (good quality); `tmux/tmux_test.go` 1,105;
`server/reader_test.go` 940; `server/notify_test.go` 940.

### 2.3 Near-duplicate test functions (AST-normalised token similarity)

Identifiers → `I`, literals → `L`, then 6-gram Jaccard ≥ 0.75 within a package, funcs ≥ 8 lines:

- **113 clusters, 348 functions, 6,172 lines; 3,735 lines beyond the largest member of each
  cluster.** Exact structural twins (differ only in names/literals): 34 groups, 96 funcs, ~614
  redundant lines.
- By package: server 171 funcs / 2,779 lines; session 60 / 1,429; claudecode 36 / 640; tmux 26 /
  458; store 12 / 233.

Top clusters (file:line):

1. **Prefs field families** — the same five behaviours written once per pref field:
   - validation: `prefs_test.go:57,367,503,624`, `prefs_rail_test.go:26,50` (6 tables, same loop)
   - "sets X only, leaves others untouched": `prefs_test.go:90,102,403,551,707`,
     `prefs_rail_test.go:120,136` (7 funcs)
   - "persists to KV": `prefs_test.go:127,441,668`, `prefs_rail_test.go:177`
   - "broadcasts in prefs message": `prefs_test.go:456,584,742`, `prefs_rail_test.go:192`
   - "present alone satisfies at-least-one-field": `prefs_test.go:431,541,696`, `notifyprefs_test.go:196`
   - "default is …": `prefs_test.go:139,357,493,613`, `prefs_rail_test.go:15`
   48 `TestHandlePutPrefs_*` + 16 `TestLoadPrefs_*`. One table of fields
   `{json key, valid values, invalid values, default}` driving each behaviour once covers all of it.
2. **Per-route cross-cutting checks** — 24 `…_RequiresCookie`, 14 `…_UnknownSessionIs404`,
   4 `…_InvalidJSONBodyIs400`, plus `…_DisabledWhenIssueAPIURLEmpty` twins
   (`auth_test.go:133`, `effort_test.go:39`, `repos_test.go:26`, `browse_test.go:26`,
   `reader_test.go:112,122`, `rail_test.go:30`, `launchcreate_test.go:31`, `issue_test.go:978,1120`,
   `prefs_test.go:33`, `title_test.go:27`; 404s at `actions_test.go:442,485,496,553`,
   `rail_test.go:65,353`, `reader_test.go:141`, `title_test.go:126`). A single route-table test
   (some already exist: `diff_test.go:87`, `groups_move_test.go:136`,
   `terminals_sockets_test.go:185`) would also catch a *new* route that forgets the guard, which
   the per-handler copies cannot.
3. **Session manager liveness/nudge/end** — `manager_test.go:474,502,531,649,679,745` and
   `:825,1938,1993`: identical setup, differ in pane answer and expected alive/broadcast count.
4. **Terminal/shell socket tests** — `terminal_test.go:280,344,367,394,445,472`,
   `plainshell_test.go:328,356,395,444`.
5. **Launcher resume** — `launcherpast_test.go:128,173,205,233`, `actions_test.go:35`,
   `launcherpast_test.go:352,444`.
6. **claudecode small parsers** — `usageapi_test.go:170,182,191,200` (four "X is ignored"
   funcs, one table), `credentials_test.go:45,55,65` (three malformed-keychain twins),
   `credentials_test.go:161` ≡ `ghissue/ghissue_test.go:186` (same token-reader test in two packages),
   `status_test.go:150` vs `:209` (model-only vs context-only adoption, 58 + 61 lines).
7. **Rail pin tables** — `railorder_test.go:266` and `:323`: two table tests with the same loop body.
8. **Snapshot markdown** — 13 `TestRenderSnapshotMarkdown_*` in `issue_test.go` (e.g.
   `:440,447,454` "row absent when nil" triplet); a golden file per scenario plus one "row absent"
   table replaces them.

### 2.4 Repeated setup

- `manager_test.go`'s preamble
  `st := openTestStore(t); pc := newFakePaneChecker(); rec := &upsertsRecorder{}; mgr := newTestManager(…); dir := t.TempDir(); params := createParams(dir); params.RepoID = seedRepo(t, st, dir); sess, err := mgr.CreateSession(…); require.NoError; _, err = mgr.RecordLaunch(…); require.NoError`
  appears **38×** (`CreateSession(context.Background(), params)`), `RecordLaunch` 44×. A
  `launched(t, opts…) (*Manager, *Session, *fakePaneChecker, *upsertsRecorder)` helper saves ~8
  lines per site (~300 lines) and makes each test's *difference* visible.
- `openTestStore(t)` 337 calls (fine — it is already the helper).
- `newTestServer` 265 callers (fine). But 13 server fake types + 68 `new*/make*/setup*` helpers
  in `internal/server` tests — not obviously redundant, worth a pass for overlap.
- Cross-package helper redefinitions: `strPtr`/`ptr`/`ptrTo` in 6 packages (obsolete since Go 1.26's
  `new(expr)`), `openTestStore` ×3, `runTestMain` ×3, `sleepCommand` ×2, `assertINV` ×2. Small
  (<100 lines) — candidates for `internal/*/…test` packages only where three or more copies exist.

### 2.5 Sleeps, timeouts and run time

Per-package `go test -count=1` (serial within package, this machine):

| Package | wall | tests | ≥ 1 s tests (sum) |
|---|---:|---:|---|
| internal/server | **230 s** | 818 | 54 (149 s) |
| cmd/musterd | **157 s** | 91 | 23 (129 s) |
| internal/tmux | 57 s | 87 | 34 (48 s) |
| internal/claudecode | 46 s | 210 | 2 (38 s) |
| internal/session | 26 s | 452 | 4 (7 s) |
| internal/store | 23 s | 77 | 1 (2 s) |

- **`t.Parallel()` used 11 times.** No doc forbids it; tests already isolate state per the
  conventions, so `internal/server` (818 tests, ~94 ms median-ish each) and `cmd/musterd`
  (subprocess daemons each on own dataDir + socket) are the obvious wins. `make test` already holds
  the gate lock *shared*, so in-package parallelism doesn't change the cross-worktree story.
- **Real timeouts waited out**: `shells_test.go:363`
  (`TestShellRegistry_EnsureBoundedByShellTmuxTimeoutWhenTmuxNeverReturns`, 5.0 s, fake tmux — a
  textbook `synctest.Test` case), `TestWSHub_CloseAll*` (5.0 s each), `TestRepoPoll_*` (5.4–5.8 s),
  `manager_test.go:1007,1028` (`time.Sleep(sessionEndRecheckFor + …)`, 4 s test). `synctest` needs
  no real network I/O inside the bubble, so it fits the fake-driven ones, not the real-socket ones.
- `time.Sleep` 27 sites in 17 files; several are "let a buggy goroutine have its chance"
  negative waits (`cmd/musterd/open_test.go:161,184,206,232` — 300–500 ms each;
  `update_test.go:244`; `plainshell_test.go:508` 500 ms). Under `synctest`, `synctest.Wait()`
  proves "nothing else will happen" exactly instead of probabilistically.
- `TestWritePlugin_ConcurrentReaderSeesACompleteFile` (`claudecode/plugin_test.go:102`) is **34 s
  alone** — 200 rounds of fsynced atomic writes. 10–20 rounds would prove the same property.
- `cmd/musterd/onexit_test.go` tests (10–19 s each) build and drive a real musterd subprocess with
  real tmux and signals. The file's header justifies the subprocess; they are journey-shaped tests
  in the unit tier and the biggest single run-time block — prime `t.Parallel()` candidates.

### 2.6 Quality signals (the good)

- `machine_test.go`: per-Kind tables plus `TestApplyInput_CrossStateInvariants` (`:617`) — exactly
  what the lesson asks for.
- `railorder_test.go:76` invariants-from-every-starting-configuration table.
- Helpers: 369/369 call `t.Helper()`; `t.Cleanup`/`t.TempDir` used consistently; fakes are small,
  lock-guarded, and sit at consumer interfaces.
- Over-mocking is **not** a problem: real SQLite (migrated copy), real tmux on per-test sockets
  where the claim is tmux-observable, fakes elsewhere.

### 2.7 Implementation-detail coupling (moderate)

- 64 calls to unexported `mgr.*` methods (`checkLiveness`, `checkOneLiveness`, …) in session tests.
  In-package white-box tests are normal in Go, but tests named after a private function and its
  flags (`TestCheckOneLiveness_StoppedGuard_…`, comments citing `endOnCheckError=false`) break on
  refactor with no behaviour change. kb:lesson/test-pinned-signature-bent-the-design already
  records this cost once.
- Tests that assert exact KV JSON (`prefs_test.go:127`) duplicate what the round-trip tests prove,
  and must change every time a pref is added (it did, 6 times).
- 13 `assert.NotPanics` — low-value where the next line would panic anyway.

## 3. Recommendations, ranked by payoff

1. **Allow and default to `t.Parallel()`** (conventions § Go + agent brief), starting with
   `internal/server` and `cmd/musterd`; enable `tparallel` (and optionally `paralleltest` as a
   warning). Payoff: likely 3–5× faster `make test` on those packages (387 s serial today) for
   every agent run of every gate. Check first: package-level vars (`musterdBinary`, shared stub)
   are read-only after `TestMain`; any test using `t.Setenv` cannot be parallel.
2. **Adopt `testing/synctest` for timer/timeout logic** and name it in § Testing: "a timeout,
   ticker or 'nothing else happens' check runs in `synctest.Test` with fakes; no `time.Sleep`,
   no wait-out of a real timeout". Port the ~10 tests above; removes ~60 s and the flakiest sleeps.
3. **Field/route tables for `internal/server` handler families**: one prefs field table
   (~1,536 → ~500 lines), one route table for cookie/404/400/disabled (~42 funcs → 1 test, also
   guards future routes). Add to the agent brief: "a new field or route on an existing endpoint is
   a new row in that endpoint's tables, never new functions".
4. **"Extend the table, don't add a sibling" for fix waves**: a fix-wave test for an existing
   function goes in as a row of its existing table; a test comment states the behaviour, never the
   review cycle that found it (strip the 81 history comments; the comment pass could cover tests).
5. **Setup builders in `session/manager_test.go`** (`launched(t, …)`) and split the 3,926-line file
   by feature (liveness, end, reconcile, …) as the rest of the package already is.
6. **Golden files** for `renderSnapshotMarkdown` and other text renderers (`testdata/*.golden`
   with an `-update` flag).
7. **Fuzz targets** for `internal/claudecode` parsers (hook/status/transcript) and
   `internal/triage` sanitize — adds coverage cheaply; the measured fact shapes are the seed corpus.
8. **Small hygiene**: enable `usetesting` (`t.Context()`, `t.TempDir`, `t.Setenv`), drop
   `ptr`/`strPtr` helpers for `new(expr)`, cut `TestWritePlugin_ConcurrentReaderSeesACompleteFile`
   to ~20 rounds, lower `dupl`'s threshold for `_test.go` in `size-warn.sh` so short twins surface.

## 4. Estimated savings

| Area | Now | After | Saved |
|---|---:|---:|---:|
| Prefs field table (server) | ~1,536 | ~500 | ~1,000 |
| Route-table cross-cutting checks | ~420 | ~80 | ~340 |
| Other near-dup clusters (terminal/shell, launcher, liveness/end, claudecode, tmux, store), ~50% of the remaining 3.7k redundant lines | — | — | ~1,500–2,000 |
| Manager setup builder | — | — | ~300 |
| Snapshot markdown → golden | ~350 | ~150 | ~200 |
| History comments + over-long test docs | ~900 | ~300 | ~600 |
| **Total** | | | **~4,000–4,500 (6–7%)**, upper bound ~6k with a deliberate per-package pass |

Run time (higher payoff than lines): serial sum of the six big packages ≈ 540 s; `t.Parallel()` +
`synctest` + the plugin-test trim plausibly brings that under ~150 s.

What should **not** be cut: the session state machine / rail / group invariant tables, the
multi-instance destructive-path tests, the measured-shape `claudecode` ingest tests. They are the
reason the ratio is high and they are doing their job.

## Sources

- [Go Wiki: TableDrivenTests](https://go.dev/wiki/TableDrivenTests)
- [Go Wiki: Go Test Comments](https://tip.golang.org/wiki/TestComments)
- [The Go Blog: Testing Time (and other asynchronicities)](https://go.dev/blog/testing-time)
- [testing/synctest package docs](https://pkg.go.dev/testing/synctest)
- [arp242: Go testing style guide](https://arp242.net/go-testing-style)
