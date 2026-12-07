# Part A — root cause of review cycles: diff-viewer, better-terminal, restart-latest-claude

Method: every Critical/Major in each `review.cycleN.md` was read, then the plan section it concerns was opened and checked. "Borderline" marks a call that could reasonably go the other way; the CAUSE column still holds exactly one. No critic struck anything in any of the three runs (`review.critic*.md` all show an empty Struck table), so REVIEW is 0 throughout. None of the three has a spec-level cause I could find (restart-latest-claude has no `spec.md` in its plan folder).

Note on the helper: `ex.py` is a transcript parser, not the Critical/Major printer described; findings were extracted inline instead.

---

## diff-viewer — 3 cycles: c1 needs-changes, c2 needs-changes (1 gate failed), c3 approved

| cycle | severity | owner tag | finding | CAUSE | plan section (if PLAN) | evidence |
|---|---|---|---|---|---|---|
| 1 | Critical | daemon-impl | Reading a diff rewrites `.git/index` on stat-dirty files; breaks REQ-25 | PLAN (borderline IMPL) | Implementation Notes (hints) | `plan.md:754-755` "`git --no-optional-locks` (or `GIT_OPTIONAL_LOCKS=0`) stops `git status`/`diff` from refreshing the index" — measured false by the reviewer; impl built on it (`daemon-implementation.md:30`). Hint is "non-binding" and impl's own D3 measurement missed the stat-dirty case, hence borderline |
| 1 | Major | daemon-tests | `TestRead_NeverWritesTheRepository` catches the defect 1 run in 6 | TEST | — | plan listed it: `plan.md:558` D3 "leaves the checkout's `.git` directory byte-identical" |
| 1 | Major | daemon-tests | D7 second half and D10 have no test | TEST | — | `plan.md:565` D7, `plan.md:571` D10 both listed |
| 1 | Major | web-tests | W4 "pauses while the page is hidden" untested at any level | TEST | — | `plan.md:585` W4 listed; `web-tests.md` declined the module as DOM-bound |
| 1 | Major | orchestrator | Three diagrams stale (store-schema, domain-model, daemon-components) | PIPELINE | — | two are the plan's own deltas, `plan.md:775` "Apply the two diagram deltas" (orchestrator had not yet); `daemon-components` was not listed by the plan although it adds `internal/gitdiff` (a plan omission inside a PIPELINE finding) |
| 1 | Major | orchestrator | Both `deviation:` lines still end `→ ADR: pending` | PIPELINE | — | review.cycle1.md code Major 5: "only the arrows need to name them" |
| 1 | Critical | web-impl | Split view unusable: `.dv-files split` picks up global `.split` flex rule | IMPL | — | `plan.md:80-81` REQ-12 "Split puts old left and new right with a change's rows lined up"; plan names no class |
| 1 | Major | web-impl | Change map clips marks past ~105 changes; unreachable by pointer | IMPL | — | `plan.md:128` REQ-16 "one mark per change … clicking a mark jumps"; plan is silent on high counts but `diff-uncapped-first-pass` puts large diffs in scope |
| 1 | Major | web-impl | A change reached by `j`/`k`/map never folds when ticked | IMPL | — | `plan.md:90` REQ-15 "A change's tick folds it to one muted row" |
| 1 | Major | render-tests | R9 and R25 could not fail for the squashed Split | TEST (borderline PLAN) | (Acceptance Criteria → Render, R9 wording) | `plan.md:608` R9 "old left and new right with the first rows of each change at the same height" — the test asserted exactly that and it holds in a squashed column; R25 used a one-character row (test's choice) |
| 1 | Major | daemon-impl | `internal/gitdiff` is a second git runner copying `gitutil` argv | PLAN (borderline IMPL) | Implementation Notes + Affected Files (Daemon) | `plan.md:752-753` "the diff reader takes the same shape" as gitutil's seam; `internal/gitutil/gitutil.go` absent from Affected Files (`plan.md:475-488`) though the fix had to change it. Conventions "Reuse before add … whatever Decisions says" still bound the impl |
| 1 | Major | web-impl | `writeText` is a byte copy of `dom.ts` `setText` | IMPL | — | plan silent; conventions § Design |
| 1 | Major | web-impl | `render/` imports `features/` (directory cycle) | IMPL | — | `plan.md:493` only says "new under `web/src/render/diff*.ts` — the viewer's DOM builders"; where the model lives was impl's choice |
| 2 | Critical | orchestrator | Gate D5 `check-render-fixtures` red: rig flake, branch lacked main's retry | PIPELINE | — | review.cycle2.md: "`main` fixed exactly this in `fc7599f4` … after this branch's merge base"; completion-summary: "gate red only" |
| 2 | Major (below threshold, not routed) | web-impl | Change map still blank/unreachable above ~530 changes | IMPL (incomplete fix) | — | confidence 72, carried to proposed-backlog; did not drive the fix wave |

**Summary — diff-viewer**

- Blocking findings (cycles 1–2): PLAN 2, SPEC 0, IMPL 5 (+1 below-threshold), TEST 4, REVIEW 0, PIPELINE 3.
- Cycle 2 was **not** avoidable by the plan: 11 of 13 cycle-1 blockers were IMPL/TEST/PIPELINE (including the browser Critical).
- Cycle 3 was **not** plan-caused: its only blocker was a PIPELINE gate flake (fixed by merging main, `8f4ae1c9`).
- Other forced rework: e2e-specs retry 1 (tests-table marker); render-tests retry 1 and a pre-review web fix (REQ-9 size-row height 31 px vs 26 px, harness not serving the diff recording — IMPL); two impl deviations from plan instructions that became ADRs (fixtures record diff opt-in; harness writes default 404 — both plan instructions the impl judged wrong, `daemon-implementation.md` § Decisions, `web-implementation.md` Fix Attempt 1); cycle-2 fix of gitutil seam Minors; a `diff-terminals` render scenario added after the main merge; `EnterWorktree` guard blocked Write-less reviewers and the run sat idle ~6 h; orchestrator ran `retry review` by mistake and mis-measured the flake against main's tip (completion-summary § What went wrong). No plan amendment recorded.

---

## better-terminal — 3 cycles: c1 needs-changes (2 gates failed), c2 needs-changes, c3 approved

| cycle | severity | owner tag | finding | CAUSE | plan section (if PLAN) | evidence |
|---|---|---|---|---|---|---|
| 1 | Critical | e2e-specs | E8 types before terminal 2 is attached; e2e gate red (race) | TEST | — | `plan.md:359` E8 listed; reviewer: "a test race, not a product defect" |
| 1 | Critical | orchestrator | `kb-check` gate red: two new render test files owned by no feature | PIPELINE | — | files were created by render-tests, not named by the plan; registering globs is the orchestrator's (kb:adr/process-unowned-file-globs-land-before-approval) |
| 1 | Major | render-tests | R5 "shown row highlighted" never asserted (conditional never runs) | TEST (borderline PLAN) | (Acceptance Criteria → Render, R5 vs Render fixtures header) | `plan.md:348` R5 asks for the highlight in `terminals-two`, a fixture recorded with `claude` selected (`render-tests.md:34` flagged needs-scenario); the fix was test-only (stub + click), so TEST |
| 1 | Major | daemon-impl | `terminals-two-tiles` recorded at 2×2, plan says 3×2 | IMPL | — | `plan.md:8` "terminals-two-tiles (… in Tiles at 3×2 …)" |
| 1 | Major | daemon-tests | D3 partly covered: sockets, broadcast list, session 1 vs 12 untested | TEST | — | `plan.md:331` D3 lists all three halves; edge case 16 → D3 |
| 1 | Major | web-impl | `kb:diagram/web-components` module counts stale | PIPELINE | — | plan has no `## Diagrams` section and lists no diagram delta although it adds web modules; counted PIPELINE per the rubric (stale diagram the plan did not list) |
| 1 | Major | orchestrator | `docs/design/design-system.md` never edited; web-impl logged a `doc-delta:` instead | PIPELINE | — | `plan.md:295` assigns the file to web-impl (as plan-work requires since `f240e120`), but `web-implementation.md:48` "I do not write `docs/`" (web-impl.md:201 "you never write `docs/`") — two pipeline docs contradict; orchestrator did it in `03d76423` |
| 1 | Major | web-impl | `terminalspanel.ts position()` re-implements `reconcileKeyedOrder` | IMPL | — | plan silent; impl's `design:` reason contradicted by the helper's own type |
| 2 | Major | daemon-impl | `renderfix_tmux.go` lacks `//go:build renderfix`; rig fake compiles into production | IMPL (fix-wave regression) | — | file split out in `b437aef2` to answer cycle-1 maintainability Minor 4 (`minor-check.md:16`) |

**Summary — better-terminal**

- Blocking findings: PLAN 0, SPEC 0, IMPL 3, TEST 3, REVIEW 0, PIPELINE 3.
- Cycle 2 was **not** avoidable by the plan (no PLAN-caused blocker at all).
- Cycle 3 was **not** plan-caused: it existed only because the cycle-1 fix wave for a Minor (file size) dropped a build tag — one IMPL Major.
- Other forced rework: pre-review daemon Fix Attempt 1 (55 min) for the render-rig `repoTick` flake, pre-existing on main (PIPELINE; this fix is the `fc7599f4` retry diff-viewer later lacked); pre-review web fix for package `CLAUDE.md` inventory registration (PIPELINE); e2e-specs second pass in the cycle-1 wave; render-tests needs-scenario for 3×2. No plan amendment, no decision debate.

---

## restart-latest-claude — 2 cycles: c1 needs-changes (2 gates failed), c2 approved

| cycle | severity | owner tag | finding | CAUSE | plan section (if PLAN) | evidence |
|---|---|---|---|---|---|---|
| 1 | Critical | daemon-tests | `make test-race` hits 10 m package timeout in `internal/session` and `internal/server` | TEST | — | new crossed tables paid a 396 ms store open per cell (`daemon-tests.md` § Fixes); the per-test migration replay pre-existed, so part PIPELINE/test-infra |
| 1 | Critical | e2e-specs | `cache-warmth.spec.ts:204` red: 7 upserts vs 6, caused by the new version key | PLAN | Affected Files → Existing tests this breaks; header `E2E Scope` | `plan.md:263-267` lists daemon, web and render tests only — no e2e line; `plan.md:6` "E2E Scope: new-specs"; reviewer: "the plan's 'Existing tests this breaks' list omitted `cache-warmth.spec.ts`" |
| 1 | Major | daemon-impl | `kb:diagram/store-schema` stale: no 0019 columns | PLAN | Diagrams | `plan.md:145` "(new; no kb diagram changes)" while `plan.md:134` adds migration 0019 |
| 1 | Major | orchestrator | Impl `doc-delta:` lines not reflected in the plan's Doc Delta | PLAN (borderline PIPELINE) | Doc Delta | `plan.md:9` Features names lifecycle (and ingest) but `plan.md:360-371` has blocks for actions and connection only; staging impl `doc-delta:` lines is also the orchestrator's step |
| 1 | Decision (user-decision; forced fix work and a plan amendment) | orchestrator | Contract's `behind` rule contradicts REQ-6/D10 during the start-up window | PLAN | Protocol Contract vs Requirements (REQ-6) / Acceptance Criteria (D10) | `plan.md:76` "true iff alive AND claudeCode.installed is non-null" vs `plan.md:316` D10 "restarted once after reconcile completes"; `plan.md:53` "Amended 2026-11-04 by user decision" |
| 1 | Major | daemon-impl | Restart batch is a second runner beside `Manager.runBatch` | IMPL | — | plan did not steer it: `plan.md:247-248` only places the endpoint under `internal/server/restart*.go`; conventions "Reuse before add" |
| 1 | Major | web-impl | `restartpanel.ts` private `setText` copies `dom.ts` | IMPL | — | plan silent |
| 1 | Major | web-impl | `backgroundTaskReason` re-spells wording `sessions/card.ts` owns | IMPL | — | plan silent |

**Summary — restart-latest-claude**

- Blocking items: PLAN 4 (1 Critical, 2 Major, 1 user-decision), SPEC 0, IMPL 3, TEST 1, REVIEW 0, PIPELINE 0.
- Cycle 2 was **not** avoidable by the plan alone: a TEST Critical and three IMPL Majors also blocked. PLAN was nonetheless the largest share, and the largest piece of fix work (Decision B: a new held-mark state plus tests, `daemon-implementation.md` Fix Attempt 2).
- Other forced rework: plan amended mid-run twice — REQ-6 (above) and the Render fixtures header gaining `claude-restart-many`, because `plan.md:329` R3 asks the list to scroll at 280 px in the seven-session `claude-restart` fixture, which cannot overflow (PLAN: Render fixtures / R3; cost a daemon-impl pass on a needs-scenario); pre-review daemon Fix Attempt 1 (first failed version check never told the manager — IMPL, caught by daemon-tests); E2E validate: 6 of 9 red, all spec-helper defects (TEST); a refused commit and three gate re-runs on unregistered new files (PIPELINE, kb:lesson/unowned-files-registered-as-they-appear); daemon-tests retry 1.

---

## Across the three runs

| run | PLAN | SPEC | IMPL | TEST | REVIEW | PIPELINE | cycles avoidable by plan alone |
|---|---|---|---|---|---|---|---|
| diff-viewer | 2 | 0 | 5 | 4 | 0 | 3 | none |
| better-terminal | 0 | 0 | 3 | 3 | 0 | 3 | none |
| restart-latest-claude | 4 | 0 | 3 | 1 | 0 | 0 | none |

Limits: plan branches were squash-merged, so only the final `plan.md` is readable; an unmarked mid-run plan edit would be invisible (restart-latest-claude's two are marked or named by the review). Five calls are borderline: diff-viewer's two PLAN rows (could be IMPL) and its R9/R25 row (TEST, could be PLAN); better-terminal's R5 row (TEST, could be PLAN); restart-latest-claude's Doc Delta row (PLAN, could be PIPELINE). None of them changes the "no cycle avoidable by plan alone" result.
