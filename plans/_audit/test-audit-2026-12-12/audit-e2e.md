# E2E tier audit — 2026-12-12 (read-only)

Scope: `web/e2e/` at `18ffcd91` (main). No suite was run; no daemon or `claude` started. Test
counts come from `npx playwright test --list` (collection only, no globalSetup). Static analysis
script: `/private/tmp/claude-501/s/542234575452/scratchpad/measure.py`, raw output `measure.json` /
`measure.out` beside it.

## 0. Headline numbers

| Measure | Value |
|---|---|
| Spec files | 74 |
| Tests collected | **903** (873 `test(` blocks + 30 generated in loops) |
| Spec lines / helper lines | 41,338 / 10,224 (51.6k total) |
| Render tier (`web/render/`) | 668 tests in 33 files |
| Recent full sweeps (gate logs in `plans/`) | 902–905 tests in **9.0–11.2 min** at 4 workers |
| Implied mean per test | ~2.6 worker-seconds (was 1.73 s on 2026-10-20, 2.01 s on 2026-10-19) |

The 18–19 min figure is out of date: `plans/gate-run-cost/plan.md` records the jump from 6–7 to
17–19 min on 2026-11-20 and its fix (`687f7c51`, a five-second wait on daemon stop). Sweeps since
then are 9–11 min. The sweep is still the biggest single gate cost, because the pipeline runs it at
least twice: once when review is approved and once more from `/land` on `main`.

### Growth since the re-levelling

| Date | Tests | Spec lines | Note |
|---|---|---|---|
| 2026-10-19 | 1,001 | ~38k | before re-levelling; 523 s wall |
| 2026-10-20 | 614 | — | after moving 387 property tests to render; **280 s wall** |
| 2026-11-04 | ~652 | 30.9k | |
| 2026-12-12 | 903 | 41.3k | +47% tests since 10-20; wall roughly doubled |

Since 2026-11-04, 14 new spec files have added 241 tests and ~10.4k lines: terminals (28), global-terminal (28),
notifications (27), plugin-launch (21), diff (21), reader-scratch (19), terminal-links (14),
tiles-tabs (13), diff-review (13), tiles-controls (12), claude-restart (10), cli-plugin (7),
hide-ended (5), notifications-restart (3). **The re-levelling was a one-off, and nothing stops the
same drift from coming back.** The suite is now larger than it was before the clean-up, and each test is heavier.

## 1. Guidance vs best practice

### What the repo states well (keep)
- **Levels by what falsifies the claim** (`kb:adr/process-test-levels-journey-property-logic`).
  This is a sharper version of Fowler's push-down rule and Google's "Just Say No to More
  End-to-End Tests" (70/20/10 as a starting point). It is better than most teams have.
- **Explicit fixtures and a lint**: no hand-rolled daemons, no `@playwright/test` import, no fixed
  sleeps except `settleFor`, no transient-overlay oracle (`web/scripts/e2e-lint.sh`, rules 1–5).
- **Retries 0, flake fixes proven by soak** (`process-e2e-no-playwright-retries`). This matches the
  Playwright guidance to fix flakes rather than retry them.
- **Isolation**: a fresh daemon per test by default, plus per-run ports, sockets and data dirs. This matches Playwright's
  "test-scoped by default" advice.
- **Semantic locators**: specs make 429 `getByRole`, 64 `getByLabel` and 105 `getByText` calls against 235 CSS-selector
  calls. The CSS ones are mostly stable ids (`#mainhead .name`, `#dead-surface`, `#sessions`).
  Brittle selectors are **not** a significant problem: there is no xpath in specs and only 30 `nth/first/last` calls.
- **Web-first waits**: 396 `expect.poll` calls and no `waitForTimeout`/`setTimeout` in specs (the lint holds).

### Gaps and pressures toward bloat

1. **The level rule is enforced only weakly.** e2e-lint rule 6 checks only *newly added files* and only
   "does the test touch the daemon". Any `launchSession(` satisfies it, so "launch, then assert a
   UI-only behaviour" passes. The `--census` mode reports 38 of 873 tests and only warns. Nothing
   checks tests added to *existing* files. plan-lint "warns when E2E outnumbers the rest", which
   is also only a warning.
2. **The agent file cites the superseded ADR as its model.** `.claude/agents/e2e-specs.md:14` opens with
   "Muster's E2E model (`kb:adr/process-testing-bar-e2e-always-unit-for-logic` …)". That is the
   "functional E2E always" bar that the 10-20 ADR superseded *because* it caused bloat.
3. **The agent's authoring rules add tests and never take them away:**
   - "A live interactive surface gets an input round-trip **in every view that hosts it**" and "for
     **every focusable control** in the Testable UI Elements table, at least one test focuses it …
     survive a tick (> 1 s)" (`e2e-specs.md:116-123`). This produced ≥26 focus/node-identity tests across 17 files,
     each paying a full daemon and launch floor plus a >1 s tick hold.
   - "Destructive per-session paths need a multi-session variant" (`:115`), and "cover each named
     failure mode distinctly" (`:132`). Both are sound for coverage, but the wording asks for *a test* rather than *an
     assertion in an existing journey*.
   - "never delete a test" (`:86`), and the Deleted Tests inventory treats every removal as a coverage event.
     There is no sanctioned path to merge or retire overlapping tests.
   - "Tests are independent — each builds its own state" (`:64`), with nothing about *grouping several
     assertions of one journey into one test* (`test.step`). The suite has **0** `test.step` calls.
4. **No guidance on reusing or extending existing journeys.** The agent is told to copy locator
   shapes from existing specs but never to check whether an existing journey already reaches the
   state, or to add the new assertion there. Fowler and ThoughtWorks both say not to re-test a
   scenario another suite already covers.
5. **No guidance on parameterisation.** Only 30 tests are loop-generated. Near-identical tests are
   written out by hand (see §2.4).
6. **No guidance on time control.** The render tier installs `page.clock` (`render/helpers/harness.ts:286`).
   E2E uses it in only 2 specs. Dashboard timers (8 s card expiry, 3 s tick clear) and daemon windows (5 s dedupe) are waited out in real
   time (see §2.3). Playwright's Clock API (v1.45+, `install` / `runFor` / `fastForward`) is the
   standard tool for this.
7. **No cost signal anywhere in the loop.** The reporter is `dot` (`web/playwright.config.ts`) and no
   JSON or blob report is kept, so per-test durations exist nowhere. The last per-test timing is the
   2026-10-20 audit. Neither the planner nor e2e-specs sees what a test costs. `trace: "on-first-retry"` with
   `retries: 0` means a trace is **never** recorded, which makes every flake investigation a rerun.
8. **The state machine is double-tested at the most expensive level.** Conventions say "the state machine … get[s]
   exhaustive unit tests", yet `state-transitions.spec.ts` holds 26 E2E edge-case tests (compaction
   ordering, straggler `idle_prompt`s, subagent StopFailure). `internal/session/machine_cardstate_test.go` and
   `internal/claudecode/interpret_test.go` already exercise the same hook kinds. Nothing tells the planner that an edge
   case of hook interpretation is a `D*` criterion with one seam journey, not an `E*` per edge case.
9. **There is no middle tier for UI behaviour that needs a write.** The render harness 404s every unmocked
   `/api/**` write "on purpose". So any UI-interaction behaviour that issues one PUT (focus
   retention while editing a note, pop-out persistence, keyboard activation) has nowhere to go but full
   E2E, including a tmux pane and a launch. Common practice is a component or integration tier
   that drives the real bundle against a route-mocked backend (Playwright `page.route`).
10. **Worker count is fixed at 4 on a 6-core/12-thread machine** (`process-e2e-one-load-policy`).
    The 2026-10-19 audit measured 3.9 cores used on average and a 6.3-core peak. The flakes that justified 4 were at 6 workers *with
    5 s* expect timeouts, and the timeout is now 15 s. This has never been re-measured.

## 2. Measured findings

### 2.1 Per-test floor still dominates
2026-10-19 benchmark: daemon 0.26 s + page/goto 0.48 s + first launch 0.52 s ≈ **1.3 s before the
first assertion**. Fixture use: 702 tests take `daemon` (fresh per test), 70 call `startDaemon`, and
8 files use `fileDaemon()`. With 903 tests, the floor alone is ≈1,150 worker-s, roughly **half** of the
~2,400 worker-s a 10-min sweep implies. Removing or merging a test saves its whole floor; sharing a
daemon saves only ~0.26 s of it.

### 2.2 Classification (heuristic, sample-checked)
The script splits tests by whether a daemon event (hook/status post, restart, kill, API call,
tmux) happens *after* page load:

| Class | Tests |
|---|---|
| daemon event mid-journey | 474 |
| launch only, then UI-only actions/assertions | 297 (over-counts: helper-wrapped hook posts such as `a.feed.post` are missed) |
| no daemon identifier at all | 97 (census, which follows one level of helpers: 38) |

A sample of 25 "launch only" tests read by hand had roughly 10 that are genuinely UI-only after the
launch, for example:
- `notes.spec.ts:655` "a new tab starts with the panel anchored at its default form even when another tab popped it out" (localStorage behaviour)
- `notes.spec.ts:709`, `:749`, `:1379`: focus/node identity across ticks
- `reader.spec.ts:1069`: nav-toggle keyboard focus on two hosts
- `diff.spec.ts:805`: Review controls keep focus across a key press
- `launch.spec.ts:322`: aria-pressed marks while navigating the picker
- `launch-model-check.spec.ts:153`: unrecognised preset disabled (dialog state from `/api/models`)
- `past-sessions.spec.ts:846/870`: `#launch-error` clears on tab switch / row select

Census WARN files: past-sessions (13/21 daemonless), launch (8/26), auth (4/7), embedded (3/4),
launch-defaults (2/7), launch-opens-session (2/5), views (2/5). Extrapolating the sample to
the 297 gives **~100–130 tests** that are UI interaction on a static daemon state. They belong at render level
if the render harness can stub the one write they make, and plain render tests where they make none.

### 2.3 Real-time holds
- 168 `settleFor` calls totalling **233.6 s** of literal fixed holds. Top files: notifications 49.6 s over 12 calls,
  notes 15.5 s, terminals 13.5 s, reader 13.4 s, effort-header 11.3 s, tiles-tabs 8.6 s,
  global-terminal 7.8 s, card-location 7.4 s, reader-scratch 7.4 s, resilience 7.0 s.
- Examples that wait out product timers in real time:
  - `notifications.spec.ts:725` `settleFor(page, 9500)` to prove an 8 s card clock is held, and
    `:761-771` 3 s + 7 s + 5 s in one test.
  - `:871` `settleFor(idle, 11_000)`.
  - `:902` 6.5 s to pass a 5 s dedupe window.

  Each of these tests runs 12–25 s. Dashboard-side clocks can use `page.clock`; the daemon-side 5 s/10 s windows can use a daemon
  option (as `-repo-poll` already does) or move to Go unit tests.
- `state-transitions` helper `persisted()` adds a 500 ms hold to every stays-unchanged check
  (`helpers/state-transitions.ts:55-61`).
- On top of the fixed holds, "disappears after ~N s" assertions poll in real time (`toHaveCount(0)`
  inside the 15 s timeout), so those tests' true cost is larger than 233 s.

### 2.4 Near-duplicates (token-shingle Jaccard ≥ 0.6 between test bodies): 88 pairs
The strongest pairs:
- `shell-keys.spec.ts:18/47/85/113`: four tests, bodies identical (1.0) except the key chord and
  the expected string. Each starts a daemon, launches, opens a shell surface and polls `capture-pane`. Merging them into one
  journey or a parameter table saves three floors plus three shell spawns. The chord→escape mapping is also
  unit-testable logic.
- `auth.spec.ts:19` / `:62` (1.0); `auth.spec.ts:19,62` vs `embedded.spec.ts:64` (0.85): the same
  401 relaunch page asserted three times. `auth.spec.ts:44` vs `embedded.spec.ts:33` (0.77) covers the same flow.
- `rename.spec.ts:378` vs `:426` (0.94): "switching to Focus via cmd-backslash / clicking the
  Focus button while a tile rename is open sends no PUT". The same family runs through `:474`, `:626`
  and `:671`: five tests varying only the trigger. This is a natural parameter table, or one test with
  `test.step`s.
- `actions.spec.ts:294/367` (0.90), `effort-header.spec.ts:210/234` (0.89), `reader.spec.ts:139/711`
  (0.88), `reader.spec.ts:258/292` (0.85), `rail-order.spec.ts:185/223` (0.85) and `:541/567`,
  `shell-activity.spec.ts:72/111/141/171` (0.72–0.90), `global-terminal.spec.ts:150/183`,
  `:401/435`, `past-sessions.spec.ts:846/870`, `plugin-launch.spec.ts:239/280`, `:775/818`.

Pairs are candidates, not proofs: most differ in one trigger or one expected value. They are usually right as separate
*claims*, but wrong as separate *floors*.

### 2.5 Helpers
- 460 exported helper functions; 265 are used by exactly one spec (feature-local by convention).
  Seven exports are unused anywhere: `filesRowFileTick`, `afterLabels`, `postLaunchRaw`, `resolvedColour`,
  `readThemeHintStorage`, `offScreenLabel`, `updateSection`.
- `launchBound` is defined four times (`focus-header.spec.ts:191`, `notifications.spec.ts:78`,
  `card-location.spec.ts:81`, plus a helper). `launchTitled`, `openSession`, `postHook`, `endSession`,
  `makeNeedsInput` and `escapeRegExp` are each defined twice. Duplication is modest, so this is **not** the bloat driver.
- 82 local functions in spec files and 112 `evaluate(` calls in specs (node tagging, computed styles).
  E2E also imports render helpers (`render/helpers/groups.ts:272` via `e2e/helpers/groups.ts:329`),
  which is good reuse.

### 2.6 Where the tail sits (structural; no per-test timing exists)
- Restart/kill-heavy files: resilience, notes and issue-capture (11 each), usage-model and update
  (8), global-terminal and effort-header (7). In October the `update` restart flows took 13–20 s each.
- Real-time-hold-heavy files: notifications, notes, terminals, reader (§2.3).
- The most recent sweep failure (`plans/sweep-2026-12-08/batch-1.log`) was a 60 s timeout in
  `tiles-controls.spec.ts:399`, a focus/node-identity test (§1 gap 3). Those tests also carry flake
  risk under load.

### 2.7 Things that look fine
- No dead specs: every file collects tests, and there is no `skip`/`fixme`/`only` (gate `e2e-honest`).
- No brittle xpath in specs. Few positional selectors.
- Payload shapes trace to fact records.

## 3. Recommendations ranked by payoff

| # | Change | Payoff | Cost / risk |
|---|---|---|---|
| 1 | **Keep per-test timing.** Add a JSON (or blob) reporter alongside `dot` writing to a known path, and have `tools/runs` keep the last sweep's durations. Set `trace: "retain-on-failure"`. | Every later decision is measured, and flakes debug from a trace instead of a rerun. | Config change (web-impl owns the file); a few MB per sweep. |
| 2 | **Fake the clocks.** Dashboard timers via `page.clock.install()` before goto plus `runFor`, as render already does. Daemon windows (notify dedupe 5 s, presence 10 s, tick-clear 3 s) via a daemon option (precedent: `-repo-poll`), or as Go unit tests with one real-time E2E kept per window. | ~150–250 worker-s; removes the 12–25 s tail tests in notifications, notes and shell-activity. | Needs the daemon flags; clock install must precede page scripts. |
| 3 | **Merge journeys that share a setup.** Allow and encourage one test per *journey* with several `test.step`s (focus survives a tick → key activates → state saved), instead of one test per assertion. Targets: the focus/node-identity family (≥26), shell-keys 4→1, the rename-trigger family 5→1, auth/embedded 401 ×3→1, and the near-duplicate pairs in §2.4. | ~60–90 tests × ~1.5–2.5 s ≈ 120–200 worker-s. | Coverage is kept, but failures become coarser; `test.step` names keep the report readable. Needs an agent-rule change, because "never delete a test" currently forbids it. |
| 4 | **Second re-levelling pass, made continuous.** Move the ~100–130 UI-only-after-launch tests (§2.2) to render. Teach the render harness to answer a named write route with a recorded response (an opt-in `dashboard.allowWrite("PUT /api/sessions/*/note")`), and keep the round-trip journey once in E2E. Make e2e-lint rule 6 apply to **tests added on the branch in any file**, not just new files, and define "touches the daemon" as an event after page load, not just a launch. | ~200–300 worker-s (2.0–2.5 s each in E2E vs ~0.6–1.2 s in render, which runs beside unit tests). | The harness extension needs an ADR, since it softens "a write is a journey". The lint change only touches new work. |
| 5 | **Push hook-interpretation edge cases to Go.** Keep ~4 seam journeys in `state-transitions.spec.ts` (compaction, idle_prompt, subagent marker, StopFailure) and check that the other ~22 are in `machine_cardstate_test.go`/`interpret_test.go` tables; delete the E2E copies that are. Apply the same rule to any `edge case N` title (103 titles cite edge cases). | ~22 × 2.5 s ≈ 55 worker-s for this file; more if the planner rule applies suite-wide. | Requires checking each case against the Go tests (don't assume). |
| 6 | **Fix the agent file.** Replace the superseded ADR reference at `e2e-specs.md:14`. Rephrase the focus, multi-session, every-host and failure-mode rules as "an assertion in a journey" rather than "a test". Add "search for an existing journey that reaches this state and extend it first", and allow a test to be merged or retired when the Deleted Tests row names the test that now carries its assertion. | Stops the regrowth (+289 tests in 7 weeks). | Prose change; the pipeline-doc rules apply (retros, net lines). |
| 7 | **Re-measure workers 4 → 6** under the gate lock with `make e2e-soak`, then write an ADR superseding the load policy if green. | 20–33% of wall per the October estimate. | Flake risk; the October flakes were at 5 s expect timeouts, not today's 15 s. |
| 8 | **Use `fileDaemon()` for title-scoped files** (state-transitions already does). Candidates are files whose tests assert only their own card. | ≤0.26 s/test, ~50–100 worker-s. | Isolation discipline (`uniqueTitle`); lowest ratio of payoff to effort. |
| 9 | Housekeeping: delete the 7 unused helper exports and fold the four `launchBound` copies into one helper. | Readability only. | Trivial. |

## 4. Estimated savings

Baseline: ~903 tests, ~2,400 worker-s, 9–11 min wall at 4 workers (wall ≈ worker-s ÷ 4 at ~96% utilisation).

| Lever | Tests leaving E2E or merged | Worker-s saved | Wall saved |
|---|---|---|---|
| #2 fake clocks | 0 (faster tests) | 150–250 | 0.6–1.0 min |
| #3 merge shared-setup journeys | 60–90 merged | 120–200 | 0.5–0.8 min |
| #4 second re-levelling | 100–130 to render | 200–300 (render adds back ~80–120 in a lock-shared tier) | 0.8–1.2 min |
| #5 state machine to Go | ~22 | ~55 | ~0.2 min |
| #8 fileDaemon | 0 | 50–100 | 0.2–0.4 min |
| **Test-design subtotal** | **~180–240 tests (20–27%), ~8–11k spec lines** | **~575–900** | **~2.3–3.6 min** |
| #7 six workers (on the remainder) | — | — | a further 20–30% |

The expected result is a full sweep of **~6–7.5 min from test design alone, ~4.5–6 min with six workers**, against 9–11 min
today. Without recommendation 6 (agent rules) and the continuous lint in recommendation 4, the October experience
predicts the gain will be gone within two months: +289 tests in the seven weeks after the last re-levelling.

Confidence: the floor figures are measured (October). The test-candidate counts are a heuristic plus a
25-test hand sample, so they should be firmed up per file before acting. Per-test durations for today's
suite do not exist (recommendation 1). Whether the state-transitions cases are already in Go tests was not checked one by one.

## Sources (external)
- Playwright: [parallelism and sharding](https://playwright.dev/docs/test-parallel), [fixtures](https://playwright.dev/docs/test-fixtures), [Clock API](https://playwright.dev/docs/clock); [Currents: Playwright anti-patterns](https://currents.dev/posts/playwright-anti-patterns)
- [Google Testing Blog: Just Say No to More End-to-End Tests (2015)](https://testing.googleblog.com/2015/04/just-say-no-to-more-end-to-end-tests.html); [Fixing a test hourglass (2020)](https://testing.googleblog.com/2020/11/fixing-test-hourglass.html)
- [Fowler: The Practical Test Pyramid](https://martinfowler.com/articles/practical-test-pyramid.html); [Test Pyramid](https://www.martinfowler.com/bliki/TestPyramid.html); [ThoughtWorks: guidelines for structuring automated tests](https://www.thoughtworks.com/en-au/insights/blog/guidelines-structuring-automated-tests)

## Internal evidence
- Prior audits: `plans/_audit/test-audit-2026-10-19.md`, `plans/_audit/test-audit-2026-10-20-relevel.md`, `plans/gate-run-cost/plan.md`
- Guidance: `.claude/agents/e2e-specs.md`, `web/e2e/CLAUDE.md`, `web/render/CLAUDE.md`, `docs/conventions.md` § Testing, `web/scripts/e2e-lint.sh`, `web/playwright.config.ts`
