# Part C — root cause of review cycles: notifications, grouped-tile-view, new-scratch-location-support

Method: every Critical/Major in `review.cycleN.md` read in full, then the plan section it concerns opened in `plans/<name>/plan.md` (line numbers below are the landed plan.md, which carries its mid-run *Amended* notes). The critic struck no Critical/Major in any of the three runs (the one strike, notifications cycle 2, was a Minor-level ADR wording finding), so there are no REVIEW rows. No finding traced to spec.md, so no SPEC rows.

Two classification rules I applied that you may want to re-bucket:
- **Stale diagrams** → PIPELINE where the plan did not list the diagram (your rule). One of them (notifications, `containers`/`context`) is arguably PLAN: the plan had a diagram list and its own hint named `lsof`/`ps`. Marked `PIPELINE*`.
- **`[orchestrator:decision]` items** are Minor/Note severity, so they are not in the Critical/Major counts, but each ended in a plan amendment and a fix wave. Listed as `decision` rows and counted separately as PLAN amendments.

---

## notifications — 3 cycles: needs-changes (2 gates failed) → needs-changes → approved

| cycle | severity | owner tag | finding (<=15 words) | CAUSE | plan section (if PLAN) | evidence |
|---|---|---|---|---|---|---|
| 1 | Critical | e2e-specs | Nine existing E2E tests route `**/ws`; glob misses new `/ws?tab=` URL | PLAN | Affected Files › Existing tests this breaks (vs Protocol Contract `/ws` upgrade) | plan.md:334 lists only `update/theme/rail-activity/masthead-update-dot` specs "only if they reach Settings controls"; plan.md:78 adds the `tab` query. Review: "E2E Validate ran only the plan's own two specs" (E2E Scope: new-specs, plan.md:6) |
| 1 | Critical | e2e-specs | `shell.spec.ts`/`views.spec.ts` whole-prefs pins fail on new `prefs.notifications` | PLAN | Affected Files › Existing tests this breaks | plan.md:331 names the daemon whole-prefs tests but the e2e line (334) omits both; `docs/lessons/wire-shape-change-owns-its-fixtures.md` (2026-10-05) tells the planner to list exactly these two |
| 1 | Critical | orchestrator | Gate `features-inventory` red: five new modules unnamed in `features/CLAUDE.md` | PIPELINE | — | orchestrate SKILL.md:266 "A red that is yours (a glob, an inventory…"; fixed in 5db14c77 before review ended |
| 1 | Major | daemon-impl | Restart scan notifies after kill-shutdown or resume: memory row not updated | PLAN | Implementation Notes › Decisions (`notifications-memory-recorded-per-transition`) + Edge Cases 7/9 vs D14 | plan.md:490 "memory is written on every notifying transition"; D14 (381) "sends only where a session's current event differs from its memory row" — together they fire for a non-notifying change. The ADR Decision was amended: "…and so is every change that moves a session's current event without notifying (… review cycle 1)" |
| 1 | Major | orchestrator | Diagrams `containers`/`context` omit the new `lsof`/`ps` command lines | PIPELINE* | (Doc upkeep › diagrams, if re-bucketed) | plan.md:497 lists only `store-schema` and `domain-model`; plan.md:479 hint already names `lsof`/`ps` |
| 1 | Major | web-impl | In-page card covers the daemon-down banner text for 8 s | PLAN | UI Specifications › Views (In-page stack) / States (Daemon down) | plan.md:224 "fixed top-right below the masthead" — the banner sits there; no layer inventory (`docs/lessons/surface-reach-widened-without-layer-inventory.md`, roles: planner). Views amended at 225–228: "the daemon-down banner paint[s] above it" |
| 1 | Major | web-impl | `notifyprefs.ts:field` is a copy of `parsePrefsField` | IMPL | — | conventions § Design "Reuse before add"; plan silent on helpers, rightly |
| 1 | Major | web-impl | Three new `render/` builders import from `features/` | IMPL | — | plan.md:321 only names the two globs; layering is conventions § Composition roots |
| 1 | Major | daemon-impl | `notifybrowser.go` runs `lsof`/`ps` with no injectable run seam | IMPL | — | conventions § Testing; plan.md:310 even says "Logic is unit-testable without a socket or a clock" |
| 1 | decision (Minor) | orchestrator:decision | Card covers Focus header actions / Tiles toolbar | PLAN (amended) | UI Specifications › Views (In-page stack) | plan.md:225 *Amended (review cycle 1, browser Minor 4, decisions/card-stack-placement)* |
| 1 | decision (Minor) | orchestrator:decision | Card arriving under an open modal expires unseen | PLAN (amended) | Requirements REQ-19 | plan.md:63 *Amended (review cycle 1, browser Minor 5, decisions/cards-under-modals)* |
| 2 | Major | web-impl | Card already showing when a modal opens is removed at modal close | IMPL | — | decision.md outcome: "a card that arrives (**or is showing**) … its 8 s starts only once no modal is open"; fix covered only "arrives" |
| 2 | Major | web-tests | `notify.test.ts:313` asserts that defect as correct | TEST | — | review.cycle2: test named "held, not expired" then `expect(removedAfter(app)).toBe(true)` |
| 2 | Major | web-impl | (browser part) same defect, measured: cleared 0.79 s after Close | IMPL | — | duplicate of the cycle-2 code Major |

**Counts (Critical/Major, 12):** PLAN 4 · IMPL 5 · TEST 1 · PIPELINE 2 (one arguably PLAN) · SPEC 0 · REVIEW 0. Plus 2 decision items that amended the plan (PLAN).

**Avoidable-by-plan cycles:**
- Cycle 2: **not** avoidable by plan alone. Cycle 1's nine blocking findings were 4 PLAN, 3 IMPL, 2 PIPELINE. Both failed gates were PLAN/PIPELINE (11 E2E reds from the two unlisted-test Criticals; the inventory line).
- Cycle 3: **not** avoidable under the strict rule — all three cycle-2 Majors are IMPL/TEST. Indirectly plan-rooted: the code that bugged was written in cycle 1's fix wave to implement the REQ-19 amendment, which exists only because the plan never said what a card does under a modal.

**Other forced rework:**
- Pre-review, daemon-tests verdict `implementation-bug`: two new routes absent from `internal/cli/routes.go` (guard test red) → daemon-impl attempt 2. PLAN, Affected Files (plan.md:309–316 names no `internal/cli` file though the contract adds two routes); medium confidence — no doc tells either role to register routes, and I cannot tell whether `cli` was in Touches from the start.
- Pre-review, render-tests: every fixture-backed render spec broke on the same `**/ws` route (PLAN, same root as Critical 1; repaired in the harness but not swept into `web/e2e`), and R2 failed. R2 had two causes: plan.md:205 "760px" contradicts R2 at 800px (PLAN, UI Specifications › Views; amended at 206) — web-impl had already resolved that itself — and a container-query bug (IMPL, web-impl Fix Attempt 1).
- web-impl smoke: 4 new-spec failures from a helper miscount (TEST), repaired in e2e-validate.
- Plan amendments mid-run: Views ×2, REQ-19, **Touches** widened by five features for the fixture repairs (cycle-1 Minor 1), `connection` promoted to Features.
- Cycle 2 → 3 skipped the maintainability part; its three Minors were checked by the orchestrator (`minor-check.md`).
- No retro lesson names this run.

---

## grouped-tile-view — 4 cycles: needs-changes → needs-changes → needs-changes → approved (0 gates failed throughout)

| cycle | severity | owner tag | finding (<=15 words) | CAUSE | plan section (if PLAN) | evidence |
|---|---|---|---|---|---|---|
| 1 | Major | web-impl | Closing the note by the tile glyph leaves focus on the glyph | IMPL | — | REQ-12, plan.md:54: "Closing returns keyboard focus to that tile's terminal, or its glyph when none shows" |
| 1 | Major | e2e-specs | Glyph-close focus return has no assertion | TEST | (borderline Acceptance Criteria E7) | REQ-12 states it; E7 (plan.md:295) names only the two-step Escape path, so the plan's criterion did not force it |
| 1 | Major | web-impl | `kb:diagram/web-components` module counts and effort wiring stale | PIPELINE | — | plan has no diagram section; counts of "new under `tiles*.ts`" modules were unknowable at planning |
| 1 | Major | web-impl | Settings hint and `render/CLAUDE.md` still say "strip card" | IMPL | — | plan.md:190 lists `web/index.html`; X1 (313) greps ids only. Leftover sweep after removing the strip |
| 1 | Major | e2e-specs | `web/e2e/CLAUDE.md:22` still describes a strip card template | TEST | — | owner's package guide, not a test; a doc-upkeep miss by the agent that rewrote the strip specs |
| 1 | Major | orchestrator | Doc Delta misses spec sentences in notifications, launch, card-location, tiles | PLAN | Doc Delta (and header Features vs Touches) | plan's own REQ-32 (77), REQ-5 (47), REQ-15 (57) change those specs, but Doc Delta (328–409) has no notifications, launch or card-location block; all three were under Touches until promoted |
| 1 | Major | web-impl | Tile title squeezed to 2rem while the repo readout keeps its width | IMPL | — | review: "The CSS's own intent … is not what renders"; REQ-24 (69) and V2 (323) are clear enough. Plan named no title floor (later deviation ADR `tiles-header-wraps-below-540`) |
| 1 | Major | web-impl | ⌥⌘1–9 in Tiles count the old flat strip order, not the rail's | PLAN | Requirements REQ-5 / REQ-30 (shortcuts) | pre-plan `focus.ts:223`: "in Tiles the flat order the strip shows"; the plan removes the strip (REQ-29) and never says what the chords count. Hint at 424 points the other way without binding |
| 1 | Major | web-impl | Tile model/effort writer is a copy of the Focus header's | IMPL | — | conventions "Reuse before add" |
| 1 | Major | web-impl | `diff.ts:polledIds` re-derives `visibleIds` | IMPL | — | conventions "One owner per concept" |
| 1 | Major | web-impl | Two "which tab is chosen" implementations; the tested one is unused | IMPL | — | plan V4 (325) asks for one owner per decision |
| 1 | Major | web-impl | Hidden-ended rule decided in seven places with two keep rules | IMPL | — | plan hint (424): "one hidden-ended filter there reaches the rail, chords, Select All and default focus together"; V4 |
| 1 | Major | web-impl | `.tdot` is a second state-dot palette, already disagreeing on `ended` | IMPL | — | conventions "One owner per concept" |
| 1 | decision | orchestrator:decision | Emptied grid refills by itself; REQ-2 says only the developer changes it | PLAN (amended) | Requirements REQ-2 | plan.md:44 *Amended (review cycle 1 …)*. Literal REQ-2 was against the impl ("REQ-2 reading", no `deviation:` line), but the plan designed no emptied-grid state — decision dissent: "a blank grid area no document designed" |
| 1 | decision (Minor) | orchestrator:decision | All-ended group tab shows a blank grid, no message | PLAN (amended) | Requirements REQ-28 / Edge Case 9 | plan.md:73 *Amended*; edge case 9 (232) covers only the hidden case |
| 2 | Major | web-impl | Emptied grid with no chips is dropped, so it refills on arrival | IMPL | — | amended REQ-2 "stays empty… no refill"; review: "the exact case the decision's decisive argument … named". Retro lesson blames the fix prompt (one path listed) |
| 2 | Major | e2e-specs | Amended REQ-2's no-chip case has no test | TEST | — | new journey "keeps one Alpha session as a chip on purpose" |
| 2 | Major | orchestrator | Two `deviation:` lines still end "→ ADR: pending" | PIPELINE | — | records existed; log bookkeeping |
| 2 | Major | orchestrator | `doc-delta.md` lacks the web log's "keep rule is Focus-only" line | PIPELINE | — | staging file is the orchestrator's; the rule changed in the cycle-1 fix wave |
| 3 | Major | web-impl | Diagram says `render/` has 58 modules; fix wave made it 59 | PIPELINE | — | "The diagram moved out of date in the same change as the code"; arguably IMPL (same-commit diagram rule in CLAUDE.md) |
| 3 | decision (Note) | orchestrator:decision | Does visiting a tab with no members count as its first visit? | PLAN (amended) | Requirements REQ-2 | plan.md:44 second *Amended (review cycle 3, user decision)*; third decision, past the two-debate budget, stopped the run for the developer |

**Counts (Major, 18; no Criticals):** PLAN 2 · IMPL 9 · TEST 3 · PIPELINE 4 · SPEC 0 · REVIEW 0. Plus 3 decision items that amended the plan (REQ-2 twice, REQ-28).

**Avoidable-by-plan cycles:**
- Cycle 2: **not** avoidable by plan. 13 Majors in cycle 1, 8 IMPL (five of them maintainability duplication), 2 TEST, 1 PIPELINE, 2 PLAN.
- Cycle 3: **not** avoidable under the strict rule (IMPL 1, TEST 1, PIPELINE 2). Indirectly plan-rooted: the IMPL/TEST pair is the second path of the REQ-2 amendment.
- Cycle 4: **not** purely PLAN, but doubly caused. The one blocking Major is PIPELINE (a module count in a diagram). The cycle-3 decision (PLAN, REQ-2) needed a code change and so a re-review on its own; either alone would have forced cycle 4.
- The retro lesson (`docs/lessons/decision-outcome-has-more-paths-than-its-brief.md`) agrees on the chain and prices it: "Two review cycles … about 2 h of a 9.5 h run". It blames the fix prompt (PIPELINE); I classed the cycle-2 Major as IMPL because the decision text already named that path. Upstream of both: REQ-2 said "first visit" without saying what an emptied or never-populated tab is.

**Other forced rework:**
- Pre-review, render-tests retry (`retry_counts.render-tests: 1`): tile header overflowed at 3×2/1100 px and 1280 px (IMPL against REQ-24/R6 → web-impl Fix Attempt 1), and three `needs-scenario` handoffs → daemon Fix Attempt 1. PLAN, **Render fixtures** header: R17 (plan.md:286) asserts "an empty group tab in `tiles-groups`" but that fixture is described with members only, and R11's rail half needs a Focus-view hide-ended fixture the header lacked. Same attempt fixed a fixture bug (`charlie-added` location null, map-order flapping) — IMPL.
- e2e-validate attempt 1 took 84 min (23:05–00:29). Repairs: 53 locator sites in 13 specs broke because the mandated name `Tiles actions` (Testable UI Elements, plan.md:159) collides with the non-exact `{ name: "Tiles" }` view-toggle locator — PLAN, Testable UI Elements / Existing tests this breaks; three stale tile-header expectations in `added-dirs.spec.ts` and `card-location.spec.ts` superseded by REQ-15/24 and one `plain-shell` setup broken by REQ-2, none listed at plan.md:213–217 — PLAN, Existing tests this breaks; two races — TEST. Attempts 2–4 are the per-cycle re-validations, not separate failures; `fixwave-c1-web-impl.md` is the cycle-1 brief handed to web-impl.
- A fourth scenario (`hide-ended-all-ended-shown`) was needed in cycle 1 for the REQ-28 amendment (daemon Fix Attempt 3).
- Plan amendments mid-run: REQ-2 ×2, REQ-28, Testable UI row, Render fixtures header (+4), four features promoted from Touches.

---

## new-scratch-location-support — 1 cycle: approved (0 gates failed; browser part skipped)

| cycle | severity | owner tag | finding (<=15 words) | CAUSE | plan section (if PLAN) | evidence |
|---|---|---|---|---|---|---|
| 1 | Major | orchestrator | V2/V3 not done: canary not run on 2.1.335, new fact record missing | PIPELINE | — | plan Doc upkeep assigns it clearly ("After gates pass, run `make canary` once"); the review simply ran before the orchestrator did it |
| 1 | Major | orchestrator | Doc Delta says nothing stops being true; `protocol.md` `scratchpadDir` comment does | PLAN | Doc Delta (no protocol line; no Protocol Contract section) | plan Doc Delta: "**reader** — stops being true: nothing"; `docs/protocol.md:1862` said "parent named for the hook's session_id". `doc-delta.md` was amended |
| 1 | Major | orchestrator | Accepted ADR still states the old rule; new ADR has `supersedes: []` | PLAN | Implementation Notes › Decisions | plan lists the two new ADRs with no supersession; landed ADR now reads `supersedes: [reader-served-paths-include-scratchpad, …]` |

**Counts (Major, 3):** PLAN 2 · PIPELINE 1 · others 0.

**Avoidable-by-plan cycles:** none to avoid — one cycle, approved. `[orchestrator]` Majors do not block the merged verdict; the orchestrator resolves them itself (orchestrate SKILL.md:347, 543).

**Other forced rework:** no retries, no fix wave, no fix attempt in any log (`retry_counts` all 0). The only rework was the orchestrator's doc work between review and doc-reconcile: canary run, fact retire/add, the Doc Delta amendment and the ADR `supersedes`. Review ended 13:37, the step closed 13:49, doc-reconcile ran 13:49–13:51, and its step closed at 17:30. I cannot tell from the files what filled the 3 h 39 min after doc-reconcile's two-minute attempt (Final Validation, the canary, or waiting on the developer).

---

## Across the three runs

| run | PLAN | IMPL | TEST | PIPELINE | SPEC | REVIEW | plan-amending decisions | cycles avoidable by plan alone |
|---|---|---|---|---|---|---|---|---|
| notifications | 4 | 5 | 1 | 2 | 0 | 0 | 2 | none (strict) |
| grouped-tile-view | 2 | 9 | 3 | 4 | 0 | 0 | 3 | none (strict) |
| new-scratch-location-support | 2 | 0 | 0 | 1 | 0 | 0 | 0 | n/a |

Recurring PLAN failures, by section:
- **Existing tests this breaks** — notifications (both Criticals, both gate failures), grouped-tile-view (the 84-minute validate).
- **Doc Delta** — grouped-tile-view Major 6, new-scratch Major 2.
- **Requirements silent on a state, settled by a debate mid-run** — notifications REQ-19 and Views; grouped REQ-2 (twice), REQ-28, chord order. The later cycles in both multi-cycle runs are IMPL/TEST defects in code written to implement these amendments.
- **Decisions/ADRs incomplete** — notifications memory rule, new-scratch `supersedes`.
- **Render fixtures header** — grouped-tile-view (pre-review retry).

What I could not establish: the pre-amendment text of either multi-cycle plan (the branches were squash-merged, so plan.md history is one commit); whether `cli` was in the notifications Touches header from the start; the 17:30 gap in new-scratch.
