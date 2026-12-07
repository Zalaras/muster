# Part B — root cause of review cycles and fix waves

Runs: popped-out-note-enhance, claude-tmp-files, global-terminal. Read-only; nothing was run.
Every PLAN/TEST/IMPL call below was checked against the plan.md lines quoted. `[orchestrator]`-tagged
Majors do not block a part verdict in these runs (global-terminal cycle 2 is approved with one), so
"blocking" below means agent-tagged Critical/Major (and, in the 2026-11-04 run, agent-tagged Minor).

Judgement calls are marked **(borderline)** with the other reading named.

---

## popped-out-note-enhance — 3 cycles: needs-changes, needs-changes, approved (2026-11-04, web-only)

No critic ran (no review.critic files). Spec exists (`spec.md`).

| cycle | severity | owner tag | finding | CAUSE | plan section (if PLAN) | evidence |
|---|---|---|---|---|---|---|
| 1 | Major | render-tests | R4 never resizes to 400x300 nor asserts the 260x150 floor | TEST | — | plan.md:331-333 R4 "then the window resized to 800×600 and to 400×300 … never smaller than 260×150" — listed, not tested |
| 1 | Major | render-tests | Edge case 3 / INV-2 reload and focus-switch clamp have no test | TEST (borderline: PLAN, Acceptance Criteria) | — | plan.md:191-193 INV-2 lists "reload with a stored rectangle larger than the window, and focus switch…" → R4, R5; but plan.md:265 maps edge case 3 "→ R5" and R5 (334-335) only says "dragged to cover the rail, then the masthead…" — the criterion text does not carry the case |
| 1 | Critical | web-impl | Note window says nothing when musterd is down and nothing is typed | PLAN | UI Specifications → States (daemon down) | plan.md:154-155 "Daemon down: panels unchanged. The note window keeps showing the last known note, editable" — sanctioned the silence; reviewer: "The plan's States line … sanctions the silence, so the orchestrator should amend that sentence too". Same gap upstream in spec.md:81. Amended mid-run (plan.md:156-159) + ADR. Retro changed plan-work SKILL ("daemon-down shown in-view") |
| 1 | Major | web-impl | Popped panel over the rail covers the card menu (z-index 55 vs 50) | PLAN | Affected Files (style.css) / REQ-5 — no inventory of what is painted where the panel may now go | plan.md:237-238 "its existing fixed `z-index: 55` may already suffice"; lesson surface-reach-widened-without-layer-inventory: "The plan never listed what already draws there" |
| 1 | Major | web-impl | Drag cut short by close keeps writing `places`, can move another session's rect | IMPL | — | listener lifecycle in notes.ts/notespanel.ts; plan gives behaviour only (REQ-2/4), no shape |
| 1 | Major | web-impl | Second copy of the `?session=` id parse | IMPL (plan nudged it) | — | conventions "Reuse before add … whatever Decisions says"; plan.md:229-230 did say the new notes module holds "mount, query parse", hint 441 "shape to match" |
| 2 | Major | orchestrator | web-components diagram stale: reader/ 11→12 after the cycle-1 fix added query.ts | PIPELINE | — | file created by a fix wave; "Doc upkeep, so it does not block approval" (code part approved) |
| 2 | Major | web-impl + orchestrator:decision | Popped panel at top of window hides the daemon-down banner text | PLAN | same as the menu finding (REQ-5 reach, no layer inventory) | reviewer: "same class as cycle-1 Major 1"; banner was `z-index: auto` so the fix wave's z-index survey missed it; debate → REQ-5 amended (plan.md:56-58). Secondary: incomplete cycle-1 fix (IMPL) and review-browser not finding it in cycle 1 |
| 2 | Minor (blocked: maintainability needs-changes) | web-impl | `liveGesture` cleared on close but not on pop-in | IMPL | — | incomplete fix of cycle-1 maintainability Major 1 |

**Counts (Critical/Major):** PLAN 3, TEST 2, IMPL 2, PIPELINE 1 (+1 blocking IMPL Minor).

**Cycles avoidable by plan:**
- Cycle 2: **no** — cycle 1 also had 2 TEST and 2 IMPL Majors.
- Cycle 3: **no by the strict rule** — cycle 2's only Critical/Major from an agent was PLAN (banner), but an IMPL Minor also made maintainability needs-changes (the run predates minors-verified-not-re-reviewed). Under today's rule cycle 3 would exist only because of the PLAN finding.

**Other forced rework:**
- Pre-review gate failure `features-inventory` (new modules not in web/src/features/CLAUDE.md) → web-impl Fix Attempt 1. IMPL (web-impl had logged it as a doc-delta line instead of editing; plan's Affected Files did not list the file either).
- Cycle-1 fix wave grew a third wave (~1 h, per lesson shared-storage-module-reused-by-second-host): an added E6 assertion exposed the saver stuck at `unsaved` when the other host acknowledged first. PLAN (Implementation Notes hint, plan.md:448-450 "`createNoteSaver`, `createDraftStore` … are reusable as they stand") with an IMPL share; hints are non-binding.
- Plan defect found by e2e-specs: edge case 9 (plan.md:275) "Open in window while musterd is down: the window opens" is impossible — musterd serves note.html. PLAN (Edge Cases). Worked around, no cycle.
- e2e validate repair: the E6 route abort did not cover keepalive PUTs. TEST (self-repaired).
- Plan amended three times mid-run: States (cycle 1), Testable UI Elements status row (cycle 2 Minor, orchestrator missed it when amending), REQ-5 (cycle 2, after a two-advocate debate).

---

## claude-tmp-files — 3 cycles: needs-changes (1 gate failed), needs-changes, approved (2026-11-12, full-stack)

Critic ran each cycle. No spec.md (planned from mockups + developer decisions).

| cycle | severity | owner tag | finding | CAUSE | plan section (if PLAN) | evidence |
|---|---|---|---|---|---|---|
| 1 | Critical | web-tests | `make web-lint` red: biome would reformat reader.test.ts | TEST | — | the one failed gate of cycle 1 ("Gates: 1 failed"), in a file web-tests wrote; the plan's Automated Checks (283-294) do not list `make web-lint`, the pipeline gate does |
| 1 | Critical | daemon-tests | `make lint` testifylint on canary resume_test.go:240 | REVIEW | — | critic struck: "already `require.NoError` in the post-merge tree" (review.critic.cycle1.md) |
| 1 | Major | daemon-tests | D2 resume rebind and D3 unbound/dead states untested | TEST | — | plan.md:254 D2 "or a resume `SessionStart`"; plan.md:255 D3 "From every source state (unbound, bound, after `/clear`, dead)" — both listed |
| 1 | Major | orchestrator | store-schema diagram lacks `scratchpad_dir`, still says 0001-0019 | PIPELINE | — | plan.md:341-342 "Doc upkeep (orchestrator): … `kb:diagram/store-schema` gains `scratchpad_dir`" — listed, not done |
| 1 | Major | web-impl | web-components diagram stale: reader/ 12→13, new reader→api edge | PIPELINE | — | plan's Doc upkeep names only store-schema; a diagram the plan did not list |
| 1 | Major | daemon-impl | internal/reader/CLAUDE.md still says Scope carries two paths | IMPL | — | directory brief upkeep; plan hint 328 said Scope "widens there" (file not in Affected Files) |
| 1 | Major | orchestrator | web log's `doc-delta:` line not carried into the plan's Doc Delta | PIPELINE | — | orchestrator bookkeeping |
| 1 | Major | orchestrator | four `deviation:` lines still end `→ ADR: pending` | PIPELINE | — | records existed; only pointers missing |
| 1 | Major | web-impl | Unfolded claude section starves Files tree and Outline to 0 px | PLAN | UI Specifications → Views; Render R5 (width only) | plan.md:145 "Compact hosts use the existing compact row sizing" is all it says on height; R5 (273) "rows fit the panel width … no horizontal scroll"; reviewer: "R5 measured only horizontal fit, so no committed test could have failed". Plan added an unbounded non-shrinking section to a nav whose other sections shrink with no floor (accepted ADR) |
| 2 | Major | orchestrator | web-components features/ count 51→52 (readerscratch) | REVIEW | — | critic struck: "The tip already reads '52 modules'" (review.critic.cycle2.md) |
| 2 | Major | web-impl | Empty `.scratch-rows` keeps a 22 px blank strip when folded | IMPL (derivative of the PLAN nav-height gap) | — | `min-height: 22px` added by cycle-1 Fix Attempt 3 applied to the empty container |
| 2 | Major | orchestrator:decision | In a 600 px tile the unfolded tree is 8 px, Outline 17 px — under one row | PLAN | UI Specifications → Views (nav height never specified; needed a developer decision) | decisions/nav-global-scroll: developer chose "one scroll for the whole nav", superseding kb:adr/reader-nav-sections-shrink-without-floor; plan.md:146-150 amended |

**Counts (Critical/Major):** PIPELINE 4, PLAN 2, TEST 2, IMPL 2, REVIEW 2.

**Cycles avoidable by plan:**
- Cycle 2: **no** — cycle 1 also blocked on TEST (web-lint Critical, D2/D3 Major) and IMPL (reader CLAUDE.md).
- Cycle 3: **no by the strict rule** (cycle 2 blocked on one IMPL + one PLAN Major), **but causally yes**: both cycle-2 findings sit on the nav-height thread the plan left open. Had Views said what the final amendment says ("every section natural height, the nav scrolls, an empty scratch area takes no space"), cycle 1's browser part is clean, there is no fix to mis-fix, and cycle 2 approves (code part was already approved after the critic strike).

**Other forced rework:**
- Three daemon-impl ↔ render-tests `needs-scenario` rounds (`…-tiles-3x2`, `…-large`, `…-large-tiles-3x2`). PLAN (**Render fixtures** header, plan.md:8, named no tiles fixture although R5 is "at tiles 3×2"). The run's retro added plan-lint rule 17b for exactly this ("claude-tmp-files: three daemon-impl ↔ render-tests rounds").
- Cycle-1 fix needed two web-impl waves on nav height (Fix Attempt 2, then render-tests `implementation-bug`, then Fix Attempt 3 with an interim "too-short nav is out of scope" ADR later withdrawn). PLAN thread above.
- Decision debate `row-age-text`: PLAN contradiction — REQ-9 (plan.md:62) "`ageAgo` buckets" vs Testable UI Elements (181) "age last (`now`, `2m`, `1h`, `2d`)". REQ-9 and W4 amended; render tests rewritten.
- Two impl deviations that became ADRs + amendments: `tmp` badge "teal" (plan.md:151) broke design-system §3 (teal reserved for Working) — PLAN (Views); chips kept when unfolded (mockup B vs INV-3) — PLAN (mockup vs Invariants).
- `modifiedAt` had to join the render-fixture time normaliser (plan's Affected Files listed only renderfix_scenarios_reader.go) and caused a fixture flake pre-review. PLAN (Affected Files), small.
- web-impl pre-review Fix Attempt 1: shared `makeSession` fixture lacked `scratchpadDir`, wrongly handed to web-tests. IMPL.
- Cycle-1 orchestrator Minors against the plan itself: Doc Delta "A write under the scratchpad sends docChanged" over-broad; `ingest` under Touches though its behaviour changed. PLAN (Doc Delta, header), non-blocking.

---

## global-terminal — 2 cycles: needs-changes, approved (2026-12-01, full-stack, prototype-first)

Critic file exists for cycle 2 only (struck nothing).

| cycle | severity | owner tag | finding | CAUSE | plan section (if PLAN) | evidence |
|---|---|---|---|---|---|---|
| 1 | Critical | daemon-impl | OSC 8 hyperlinks never reach xterm: tmux drops them without the `hyperlinks` feature | PLAN | Requirements REQ-11 + Edge Cases 14 ("untested") + Affected Files `internal/tmux/` + Carried-over measurements | plan.md:72-74 REQ-11 promises "a terminal hyperlink (OSC 8)"; plan.md:442-444 "→ untested: the fake claude binary emits no OSC 8 sequences, so V3 reads it"; V3 (568) "Read it from the link-handler wiring"; `internal/tmux/` entry (358) lists only clear-history and the shell name; 341 "Carried-over measurements: None". spec.md never mentions OSC 8 — the plan introduced it unmeasured. Fix needed a user decision (tmux 3.4 vs the 3.2 floor) |
| 1 | Major | web-impl | Take-back click after the shell died elsewhere shows `disconnected — daemon down` | PLAN **(borderline: IMPL)** | Edge Cases (2-4 cover shell death shown / not shown / daemon restart, not superseded) + Protocol Contract `global-shell.ws` | contract plan.md:151-157 "It only attaches … 409 `no_shell`" pre-upgrade, which a browser socket sees only as 1006; the take-back path is never routed through ensure in the plan (REQ-6, 56-57: "clicking it takes the shell back"). IMPL reading: REQ-7 (58) and States (284) do state the general rule and the reviewer cites both as contradicted |
| 1 | Major | orchestrator | web-components and daemon-components diagrams stale (module counts, 4th WebSocket) | PIPELINE | — | reviewer: "there is no plan `## Diagrams` delta"; plan's Doc upkeep (672) lists no diagram |
| 1 | Major | orchestrator | daemon `deviation:` line still `→ ADR: pending` | PIPELINE | — | bookkeeping; the deviation itself is a PLAN error (below) |
| 1 | Major | orchestrator | daemon `doc-delta:` line not reflected in the plan's Doc Delta | PIPELINE (in effect a reviewer false positive) | — | cycle 2: "resolved (by procedure) … `plan.md` stays as approved" (review.md:88); not critic-struck, so not counted REVIEW |
| 2 (approved) | Major | orchestrator | Doc Delta still stages glob `internal/server/globalshell*.go` after the rename | PLAN (proximate: PIPELINE) | Affected Files :349 / Doc Delta :587 named a file against an accepted ADR | plan named `globalshell*.go`; kb:adr/process-one-name-per-feature (accepted 2026-09-11) requires the feature's name; maintainability Minor 4 forced the rename in cycle 1, leaving the staged glob stale. Non-blocking |

**Counts (Critical/Major):** PLAN 3, PIPELINE 3. No TEST, IMPL or REVIEW Critical/Major.

**Cycles avoidable by plan:**
- Cycle 2: **yes under my classification** — the only two blocking findings of cycle 1 (browser Critical OSC 8, code Major take-back) are both PLAN. This rests on the borderline call: if the take-back Major is read as IMPL, the answer is no. The Critical alone (certain PLAN) needed a daemon change and a user decision either way.

**Other forced rework:**
- e2e-validate took two attempts: 15 tests timed out on a helper that hovered an xterm row span (TEST), and the repair was refused by `.claude/hooks/pretool-guard.py` resolving the path against a `web/` cwd (PIPELINE).
- web-impl pre-review second attempt: an existing render test (usage E7) caught a masthead overflow at 1280 px after the third segment was added. IMPL (plan's Carried-over measurements said "None" — arguably PLAN; cannot tell).
- `-open-cmd`: plan.md:367 "a new `-open-cmd <path>` flag, default `/usr/bin/open`" — the flag already existed with default `open`. PLAN (Affected Files; code not read). Cost: a deviation, an ADR, and cycle-1 orchestrator Majors 3 and 4.
- User decision `reveal-launchers` (cycle 1): REQ-13's reveal list omitted `.jar .fileloc .inetloc` while the contract promised "never runs". PLAN (Requirements REQ-13); amended at plan.md:87.
- Cycle-1 orchestrator Minor: `shortcuts` under Touches though ⌘\ behaviour changed, no Doc Delta line. PLAN (header / Doc Delta), non-blocking.
- daemon-impl's and daemon-tests' fix-attempt log sections never reached their files (two cycle-2 Minors). PIPELINE; the retro added the `log_unrecorded` check to orch-state.py.
- Cycle 2 itself ran 2 h 35 m (15:13-17:48) for a delta re-review; I did not establish why.

---

## Across the three runs

| run | PLAN | SPEC | IMPL | TEST | REVIEW | PIPELINE |
|---|---|---|---|---|---|---|
| popped-out-note-enhance | 3 | 0 | 2 | 2 | 0 | 1 |
| claude-tmp-files | 2 | 0 | 2 | 2 | 2 | 4 |
| global-terminal | 3 | 0 | 0 | 0 | 0 | 3 |
| total | 8 | 0 | 4 | 4 | 2 | 8 |

Of 5 extra cycles: 1 avoidable by plan under the strict rule (global-terminal cycle 2, borderline),
1 causally plan-caused though not strictly (claude-tmp-files cycle 3), 3 not (other causes also blocked).

Recurring PLAN failure shapes:
1. A surface is given new reach or new content and the plan does not say what it meets there
   (popped-out: layers under a floating panel; claude-tmp: vertical share of the nav). Both cost two cycles each.
2. A requirement rests on something never measured, with its edge case routed to "untested"
   (global-terminal OSC 8 through tmux).
3. UI Specifications → States let a view stay silent when the daemon is down (popped-out).
4. Affected Files written without reading the code or the ADRs (`-open-cmd` "new" flag, `globalshell*.go` name, missing render-fixture normaliser).
5. Internal contradictions between Requirements and Testable UI Elements / mockup (row age text, teal badge, chips when unfolded).
6. **Render fixtures** header missing the tiles fixture an R* criterion needs.

No finding was classed SPEC: two of the three runs had a spec.md, and where the spec shared the gap
(popped-out daemon-down, spec.md:81) the plan was the document that fixed the wording, so I charged PLAN.
