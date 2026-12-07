# Part D — root cause of review cycles and fix waves

Method: for every run I read the merged cycle reviews, the critic files, `orchestration-state.json`,
the impl/test logs and the `plan.md` section each finding concerns. Line numbers are in the files
as they stand on `main` (plans are amended mid-run, so a few sections now show the amended text;
where that matters the review's own quote of the original is given). The critic struck nothing in
any of these runs, so no finding is REVIEW. `[orchestrator]` Majors do not block the computed
verdict (see sweep-2026-11-03-1 and sweep-2026-11-12-1, both `approved` with one or more).

---

## cli-wrapper — 2 cycles: needs-changes → approved (full feature run, daemon only)

| cycle | severity | owner tag | finding | CAUSE | plan section (if PLAN) | evidence |
|---|---|---|---|---|---|---|
| pre-review gate | gate fail | daemon-impl | `make check-kb` red: README backticked `musterd -mode`/`-model` read as missing flag refs | IMPL | — | `daemon-implementation.md:48` "`make check-kb` red: README.md:99 … flag refs missing" (23-second fix wave) |
| 1 (gates) | gate fail, re-run | — | `claude-version.spec.ts:57` red once, green on identical tree | PIPELINE | — | `review.cycle1.md:95` "That flake predates this plan" |
| 1 | Major | daemon-impl | Auth cookie name rule copied from `internal/server/auth.go` into the client | PLAN | Automated Checks (D19) + Implementation Notes hint + Affected Files | `plan.md:231` D19 bans `internal/cli` importing `internal/server`; `plan.md:275-276` "The cookie's name rule is `authCookieNameForHost` in `internal/server/auth.go`"; `plan.md:155-159` lists no shared home; `plan.md:21` "so the daemon needs no change". Impl log `:23` "The client may not import `server` (D19), so the cookie name rule is restated" |
| 1 | Major | daemon-impl | `tokens.json` name and JSON shape declared twice (writer in `cmd/musterd`, reader in client) | IMPL (PLAN contributory) | (Affected Files silent on `cmd/musterd/tokens.go`) | `review.cycle1.md:139` "gives no reason for restating its shape, and `cmd/musterd` already imports `internal/cli`, so no layering rule stands in the way"; the same impl moved `DefaultDataDir` to one owner (`daemon-implementation.md:28`); `.claude/agents/daemon-impl.md:61` "Affected Files is its impact read, not a fence" |
| 2 | Minor ×2 | daemon-impl / daemon-tests | unreadable `tokens.json` reads "never run"; test title unasserted | IMPL / TEST | — | `minor-check.md` — verified, not re-reviewed; no cycle 3 |

**Summary.** Blocking findings: PLAN 1, IMPL 1 (plus IMPL 1 gate fix, PIPELINE 1 flake). Retro
lesson `docs/lessons/plan-banned-import-of-a-rule-the-code-needs.md` attributes both Majors to the
plan ("named no shared home for either"); I verified the cookie half against the plan and agree,
but for the tokens half the import ban was not in the way (`cmd → cli` already existed) and the
conventions bind the implementer ("never copied, whatever Decisions says"), so I score it IMPL with
the plan's silence contributory. **Cycle 2 avoidable-by-plan: not under the strict rule** (one of
two blocking findings is IMPL). Practically likely yes: the single fix (`internal/clientauth`)
closed both, and a plan naming that home would have covered both. Cost per the lesson: ~60 of 185
minutes. Other forced rework: daemon-impl 4 attempts, daemon-tests 3 (one per fix wave).

---

## sweep-2026-11-03-2 — 2 cycles: needs-changes → approved (web, /fix batch)

| cycle | severity | owner tag | finding | CAUSE | plan section (if PLAN) | evidence |
|---|---|---|---|---|---|---|
| 1 | Major | render-tests | REQ-2's caret colour clause (`--fg-muted`, `--fg` on hover) has no test | PLAN | Proof (item 2) | `plan.md:90` REQ-2 "its colour is `--fg-muted`, `--fg` while the header is hovered"; `plan.md:138-143` Proof 2 lists only ink long/short side, 20×20 box, orientation — no colour assertion. render-tests wrote exactly the Proof |
| impl step | sanctioned break | web-impl → render-tests | `rail.spec.ts:522` and `:634` break, not in the plan's list | PLAN | Existing tests this breaks | `plan.md:120-121` lists `:284`, `:327`, `:351` only; `web-implementation.md` "Sanctioned breakage … `:522` … `:634`"; `test-specs.md:23` actions.spec.ts "outside the plan's list" |
| impl/gates | lock wait | — | E2E smoke not run; `gatelock: busy after 4m0s` ×3 behind batch 1's gates | PIPELINE | — | `web-implementation.md` Handoff; review starts 16:33, two hours after web-impl began |

**Summary.** PLAN 2 (one blocking), PIPELINE 1. Confirmed by lesson
`small-track-proof-covers-every-req-clause.md`, which I checked against the plan. **Cycle 2
avoidable-by-plan: yes** — its only blocking finding was the Proof gap (cost: render-tests wave,
scoped gates, one re-review, ~15 min).

### sweep-2026-11-03-1 (glance) — 1 cycle: approved

| cycle | severity | owner tag | finding | CAUSE | plan section | evidence |
|---|---|---|---|---|---|---|
| 1 | Major | orchestrator | actions and notes specs still state the removed start-up sweep; Doc Delta has no line for them | PLAN | Doc Delta | `plan.md:9` "**Features**: lifecycle, actions, notes"; `plan.md:158-168` Doc Delta covers lifecycle and protocol only |
| 1 | Major | orchestrator | accepted notes ADR left false; new ADR's `supersedes` omits it | PLAN | Doc Delta / ADR written at planning | `review.md` Major 2 "its `supersedes` names only `lifecycle-reconcile-converges-with-the-socket`" |
| 1 | Major | orchestrator | impl's `doc-delta:` line (`internal/store/CLAUDE.md` gotcha) not in Doc Delta | PLAN (found by impl; folding it in is orchestrator bookkeeping) | Doc Delta | `doc-delta.md` "amended with the `doc-delta:` lines … and review cycle 1's `[orchestrator]` items" |

No second cycle (orchestrator items do not block); the cost was an orchestrator docs commit that
widened the doc delta before reconcile. No fix attempts by agents.

---

## stale-terminals-list-1 — 2 cycles: needs-changes → approved (full-stack, /fix batch, pre-committed contract)

| cycle | severity | owner tag | finding | CAUSE | plan section (if PLAN) | evidence |
|---|---|---|---|---|---|---|
| gates c1 | gate fail → plan amended | e2e-specs | E2E assertions broke that the plan had not listed (`terminals.spec.ts:137`, `:1157`, `shell.spec.ts:12`) | PLAN | Existing tests this breaks | `plan.md:161-163` "Found by the first gate run, not at planning" |
| gates c1b, c2 | gate fail, re-run | — | load flakes in untouched files (`embedded.spec.ts:75`, `reader-find.spec.ts:309`, `TestOnExit_Leave…`, `TestPortProc_…`), gatelock busy ×2 | PIPELINE | — | `review.cycle1.md:38` "all three passed on the c1c re-run"; `daemon-tests.md:36` |
| 1 | Major | web-impl | `parseTerminalsMessage` accepts `rev: 0`; contract says message `rev` ≥ 1 | IMPL | — | `plan.md:80` REQ-1 "`rev`, an integer ≥ 1"; `plan.md:112-114` REQ-9 "a `terminals` message without a valid `rev` is malformed". Impl reused shared `parseRev` (floor 0) |
| 1 | Major | web-tests | tests pin `rev: 0` as a valid message and never test its rejection | TEST | — | `web-tests.md` rows "rev missing/null/string/negative/fractional" — no zero row; same REQ-1/REQ-9 text |

**Summary.** IMPL 1, TEST 1 (blocking); PLAN 1 and PIPELINE 2 groups (gate re-runs: c1, c1b, c1c,
c2, c2b). **Cycle 2 avoidable-by-plan: no** — the plan stated the ≥ 1 floor plainly. The plan-caused
cost here is one extra gate run before review, not a cycle.

---

## terminal-ended-rule-1 — 2 cycles: needs-changes → approved (full-stack, /fix batch)

| cycle | severity | owner tag | finding | CAUSE | plan section (if PLAN) | evidence |
|---|---|---|---|---|---|---|
| 1 | Major | web-tests | REQ-1's snapshot basis untested; new state helpers have no unit test | PLAN (helper half is TEST) | Proof (web) | `plan.md:46-48` REQ-1 "(a `terminals` message or `snapshot.terminalsRev`)"; `plan.md:69` Proof names only rename-first, close-first and `select('shell')` cases, all with replies above the snapshot base. Helper half: the Proof did say "Also `terminalsrev.test.ts` for any new state helper", skipped because tests were red-first — `web-tests.md` "No new state helper exists yet, so `terminalsrev.test.ts` is untouched" and no tester pass followed |
| 1 | Major | daemon-tests | REQ-3's "empty list if the session has no terminals" clause untested | PLAN | Proof (daemon) | `plan.md:54` REQ-3 "(an empty list if the session has no terminals)"; `plan.md:70` Proof scripts one test: "lister succeeds with unchanged list, `tick` → one broadcast" |
| 1 | Major | orchestrator | `docs/protocol.md` "never when nothing changed" now false; plan promotes nothing | PLAN | Doc Delta | `review.cycle1.md` Major 3: "The plan's Doc Delta says "No doc change"" (`plan.md:88` now carries the amended line) |

**Summary.** PLAN 3 (two blocking, one non-blocking), with a TEST component inside Major 1.
**Cycle 2 avoidable-by-plan: yes** — both blocking findings are REQ clauses the Proof did not turn
into an assertion (the same failure as sweep-2026-11-03-2, seventeen days after its lesson was
written). Caveat: the helper-unit-test half of Major 1 was listed in the plan and missed, so a
perfect Proof would still have left that half to a red-first ordering problem. No gate failures.

---

## sweep-2026-11-12-1 — 2 cycles: approved → approved (daemon, /fix batch)

Why a second cycle ran: cycle 1 had no blocking finding, but it raised an
`[orchestrator:decision]`. It was settled as option B (guard the sweep), which meant new code, so a
fix wave and a delta re-review followed.

| cycle | severity | owner tag | finding | CAUSE | plan section (if PLAN) | evidence |
|---|---|---|---|---|---|---|
| 1 | Decision | orchestrator:decision | interrupt-closed prompt reopens, then the next sweep tick closes it again | PLAN (rooted in /fix research) | Edge Cases (2) + Proof (3) | `plan.md:64` "any closer is reopenable (Stop, StopFailure, idle_prompt, transcript interrupt, compaction end)"; `plan.md:153-154` edge case 2 "→ reopens like Stop … → D3"; review: "D3 seeds `closedPromptIDs` directly and never runs the sweep" |
| 1 | Major | orchestrator | ADR and Doc Delta call the split awaited/unawaited; fact record contradicts it | PLAN (inherited from the research answer) | Findings / Doc Delta | `plan.md:60` "Basis: PreToolUse and PermissionRequest are awaited (kb:fact/hook-await-per-event)"; review: "`PostToolBatch` as awaited" per the fact |
| 1 wave | plan amended | orchestrator | REQ-6, Proof 5 and D7 added mid-run | PLAN | Requirements / Proof / Automated Checks | `plan.md:87-90` "REQ-6 … (review cycle 1 decision item …)" |
| 1 wave | `blocked` verdict | daemon-impl | fix impossible behind the `bool` checker seam; red test pinned the old signature | PLAN (mid-run amendment gave no seam) | "Cycle 1 wave" ruling | `daemon-implementation.md:29` "**Status**: blocked, no code changed"; `plan.md:190-192` ruling added afterwards |
| 2 | Minor | daemon-tests | REQ-6 test never sweeps while the prompt is closed | TEST | — | `review.md` Minor 1; handled without a third cycle |

**Summary.** PLAN 4, TEST 1 (Minor). Lesson `fix-any-path-answer-proved-by-seeded-state.md` gives
the same diagnosis and it holds against the plan: the developer's "any closer" answer was proved by
rows that seeded the closed ring, so the one closer that looks again was never exercised.
**Cycle 2 avoidable-by-plan: yes** — it exists only because of the decision item. The root sits on
the PLAN/SPEC border: the wrong claim came from the research at the /fix stop and the batch plan
repeated it as covered. Cost per the lesson: a second review cycle, four more agent spawns, one
blocked impl attempt.

---

## sweep-2026-12-01-1 — 2 cycles: approved → approved (daemon, /fix batch)

Why a second cycle ran: cycle 1 was approved with zero findings. Final Validation then went red in
`internal/cli` on a failure that came from `main` (the cli-wrapper route guard against the
global-terminal routes, landed separately). The batch ended `failed` with a question; the developer
gave it the repair; the resume added REQ-6/D4 to the plan, a three-line fix and a delta re-review.

| cycle | severity | owner tag | finding | CAUSE | plan section (if PLAN) | evidence |
|---|---|---|---|---|---|---|
| 1 | Note → Final Validation red | orchestrator | `go test ./internal/cli/` fails on `main`'s own unowned routes | PIPELINE | — | `review.cycle1.md:92-98` "this plan's diff touches nothing under `internal/` or `web/` … so it comes from `main`. The cycle gate scoped the Go suite to `./cmd/musterd` and did not see it" |
| resume | plan amended + fix wave | daemon-impl | REQ-6: three left-out reasons in `internal/cli/routes.go` | PIPELINE | — | `plan.md:130` "REQ-6 *(added 2026-12-02, the developer's answer (B) above)*"; `daemon-implementation.md` Fix Attempt 1 "Final Validation red in `internal/cli`" |
| after completion | third process | — | concurrent land: conflict in generated `docs/INDEX.md`, then `features-inventory` red inherited from `main` | PIPELINE | — | `docs/lessons/completed-batch-could-not-land-after-a-concurrent-land.md` |

**Summary.** PIPELINE 3, nothing else. **Cycle 2 avoidable-by-plan: no** — the batch's own plan and
code were clean; `/land` pushed two individually green plans without testing the merged tree and
the sweep branched from a red `main`. Cost per the lessons: an overnight with nothing landed, a
22-minute resume and a 20-minute third process.

---

## One-line checks (1 cycle each, approved)

- **sweep-2026-11-06-1** — none. No fix attempts, no gate failures recorded, no Critical/Major.
- **sweep-2026-11-06-2** — none forced. One planned `deviation:` (prompt before serving, the
  developer's option (b) for #120) carried by a proposed superseding ADR; daemon-tests replaced two
  existing tests in step.
- **sweep-2026-11-17-1** — none. Critic kept all; one Minor only.
- **directory-squash-1** — in-step rework, no cycle. The plan repeated research's `Math.ceil(x) + 1`
  and wrote "Existing tests this breaks: none" (`plan.md:112-114`); the existing 1 px `blankProblems`
  check went red in 14 sweeps, web-impl shipped 0.75 px with a `deviation:` and an ADR, and the plan
  was amended (`plan.md:11`). CAUSE: PLAN (Existing tests this breaks), rooted in the /fix research
  (lesson `fix-value-put-to-the-developer-broke-an-existing-limit.md`).

---

## Across the six multi-cycle runs

| run | blocking causes of cycle 2 | avoidable-by-plan |
|---|---|---|
| cli-wrapper | PLAN 1 + IMPL 1 | not strictly; likely in practice (retro says yes) |
| sweep-2026-11-03-2 | PLAN 1 (Proof) | yes |
| stale-terminals-list-1 | IMPL 1 + TEST 1 | no |
| terminal-ended-rule-1 | PLAN 2 (Proof) | yes |
| sweep-2026-11-12-1 | PLAN (Edge Cases/Proof, decision item) | yes |
| sweep-2026-12-01-1 | PIPELINE (red `main`) | no |

Recurring PLAN failures, by section:
- **Proof does not assert every clause of its REQ** (small-shape plans): 11-03-2, terminal-ended-rule-1 ×2, 11-12-1 (seeded state stood in for a real path).
- **Existing tests this breaks is incomplete**: 11-03-2, stale-terminals-list-1 (cost a gate run), directory-squash-1.
- **Doc Delta misses a spec, ADR or protocol sentence the change makes false**: 11-03-1 ×3, terminal-ended-rule-1, 11-12-1.
- **An Automated Check bans an import while the notes point across it and Affected Files names no shared home**: cli-wrapper.

What I could not tell: the original text of plan sections amended mid-run (terminal-ended-rule-1's
Doc Delta) is taken from the review's quote, not from branch history, since the branches were
squash-merged; and the split of cli-wrapper's tokens Major between PLAN and IMPL is a judgement.
