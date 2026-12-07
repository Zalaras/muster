# plan-work skill audit (read-only, 2026-12-06)

## 1. Outline and classification (/.claude/skills/plan-work/SKILL.md, 4,473 words; spec/SKILL.md 1,582)
Word counts per section are exact (wc on line ranges); class splits within a section are my estimates (+-10%).

| Section | words | PROC | CONTRACT | RATIONALE/PTR |
|---|---|---|---|---|
| frontmatter+intro | 123 | 123 | | |
| Arguments | 40 | 40 | | |
| How to plan | 126 | 126 | | |
| 0 Existing spec / prototype | 272 | 272 | | |
| 1 Scope (Features/Touches headers, kb pack) | 178 | 128 | 50 | |
| 2 Work type, E2E Scope, Fixture plan headers | 235 | 35 | 200 | |
| 3 Requirements | 88 | | 88 | |
| 4 Affected files & owners | 401 | | 330 | 71 |
| 5 Protocol contract | 210 | | 190 | 20 |
| 6 Schema | 48 | | 48 | |
| 6a Diagrams | 106 | 60 | 46 | |
| 7 UI spec, Testable UI, Invariants, Carried-over | 702 | 70 | 532 | 100 |
| 8 Edge cases | 138 | 38 | 100 | |
| 9 Acceptance criteria / Automated Checks | 578 | 78 | 500 | |
| 10 Doc Delta | 192 | | 170 | 22 |
| Plan Document Format (template) | 870 | | 870 | |
| Approval | 166 | 166 | | |
| TOTAL | 4,473 | ~1,136 (25%) | ~3,124 (70%) | ~213 (5%) |

Notes: the template (870w) restates properties already stated in sections 2-10 (double statement). Rationale is mostly inline as kb:lesson citations (11 citations, 9 distinct lessons) rather than separate history blocks. Hardly any pure history prose remains (prior audits cut it).

## 2. Output-contract items vs mechanical checks
Checker: .claude/skills/orchestrate/scripts/plan-lint.sh (330 lines, 18+ numbered checks; run at /plan-work Approval step 1 and /orchestrate pre-flight step 2; FAIL blocks, NOTE warns). NOT in Makefile/make check/hooks/CI. Also gates.sh runs the ```checks block verbatim; `go tool kb check` (check-kb) is run inside plan-lint check 16. gates_test.py/hooks-test cover gates.sh, not plan-lint (no plan_lint test found).
What plan-lint verifies:
1 headers Status, Work Type, E2E Scope, Fixture plan, Features non-empty (presence only, no value validation)
2 each numbered edge case has `-> E/R/W/D<n>|untested`
3 cited criterion exists
3a NOTE duplicate criterion citations
4 ```checks block exists, lines `<ID> <cmd>`, bash -n syntax
4b negated rg over nonexistent path -> FAIL
5 prose "no X survives in dir" criterion -> FAIL
6/6b protocol error examples enveloped (FAIL); message differs from protocol.md for same code (NOTE)
7 negative-grep dry-run: pattern not in plan text; pre-existing tree hits must be named under Affected Files
8 Features/Touches names registered (kb ls --type spec)
9 mermaid fence keyword
10 Doc Delta non-empty; 11 Out of scope non-empty
12 source paths in Affected Files (cmd|internal|web/src|web/e2e, with extension) owned by a Features/Touches feature (kb owners); spec files named in Fixture plan/criteria owned
13 NOTE Doc Delta word arithmetic vs 1000-word spec cap
14 NOTE signature in Affected Files
15 NOTE >5 Features/Touches
16 check-kb on whole tree passes
17 R* criteria need ### Render + Render fixtures header with existing fixture files; 17b NOTE tiles NxM fixture
18 NOTE E* outnumber R/W/D; NOTE state.go/prefs.go touched without naming shell.spec/views.spec
(Only FAILs are enforcing; many are NOTEs.)

Contract items with a mechanical check: header presence; edge case->criterion pin; criterion exists; checks block format/syntax; negative-grep sanity; error envelope; features registered; file-to-feature ownership (existing paths with extension); Doc Delta and Out of scope present; R* needs fixtures; mermaid keywords; check-kb green.
Prose-only (nothing checks): requirements specific/single-behaviour/prioritised (REQ-n format not even checked); Work Type correctness; E2E Scope/Fixture plan values and reasons (only non-empty); journeys vs properties split; Affected Files exact-path/no bare dir (bare dirs silently skipped, not failed); Affected Files lines carry REQs and behaviour; TODO/ADR/SPEC/spec.md/generated never under an impl track (regex only matches code dirs); composition-root one-line rule; exactly one owning test agent per REQ / no conditional routing; tooling/config files assigned to impl; Existing-tests-this-breaks list completeness and line numbers; protocol delta completeness and full shapes (nullability, ordering, status codes); three mandatory UI states; Testable UI role guarantee / text transcribed from mockup; named invariants + walk of state-changing paths + multi-instance source states; carried-over measurement re-check; standing and late-arrival edge cases; one-clause criteria; criterion ID uniqueness / level prefix (sort -u hides duplicate IDs); every UI element an E* asserts is defined in plan; negative-grep test-file scope statement; Automated Checks vs Reviewer-Verified split; Doc Delta "stops being true" half; Implementation Notes cite kb:fact/kb:adr for every quirk/decision; every decision has an ADR; protocol delta merged into docs/protocol.md at approval (only indirectly via check-kb).

## 3. Plan vs code verification
Exists: kb owners resolves each Affected Files path with a file extension to a feature and requires it in Features/Touches (new files get a NOTE); negative-grep checks run against the live tree; check-kb whole-tree; render fixture names exist as files; error-message copy NOTE vs protocol.md; Doc Delta word arithmetic against actual spec word count.
Does not exist: check that named existing files/functions/symbols exist (existing paths are only looked up for owner; line numbers in "Existing tests this breaks" unverified); one owning *agent* per file (check 12 is file->feature, not file->agent; nothing detects a file under both tracks or a test agent); protocol delta fields vs docs/protocol.md/anchors (delta is free-form markdown; merged by hand at approval; no schema or diff check; the only check is error-envelope and message copy); REQ -> criterion mapping (no check that each REQ has a criterion or that a criterion cites a REQ; REQ ids are not parsed); criterion -> owning test agent; Testable UI elements vs mockup. Lesson contract-claim-unchecked-against-carrier records a plan promising a null the wire struct could not carry.

## 4. Independent plan review
None. No plan-review/critic agent: review-critic (.claude/agents) only filters review-cycle findings from branch diff. The only human gate is the developer's approval in the interactive /plan-work session (same model that wrote it) plus plan-lint at approval and again at /orchestrate pre-flight. Plan is first read independently by e2e-specs (Step 1) and impl agents (and kb lessons show defects surfacing as review Criticals/user decisions mid-run).

## 5. Plan measurements (101 plans/*/plan.md; table at plans.tsv)
Month: n, median words, max
2026-08: 13, 4111, 6669
2026-09: 29, 4997, 8873
2026-10: 36, 1501, 11833
2026-11: 14, 1871, 8550
2026-12: 9, 2377, 7388
Five largest: groups 11,833 (2026-10-06); markdown-viewing 8,873 (09-14); diff-viewer 8,550 (11-20); grouped-tile-view 7,388 (12-04); auto-update 7,157 (09-11).
Trend: median fell from ~5.0k (Sep) to ~1.5k (Oct; many small /fix-era plans) and 1.9-2.4k since; large feature plans still 7-8.5k.
Sections (approx words, from heading-attributed counts):
grouped-tile-view (7,388): Must Have 1,619; Doc Delta 952; Edge Cases 663; Render criteria 465; Testable UI 402; Affected Files Web 393; Implementation Notes 373; E2E 310; Overview 285; header 244; Invariants 236; Existing tests breaks 219; PUT /api/prefs contract 198; Web criteria 179.
notifications: Must Have 695; Edge Cases 593; Impl Notes 458; Views 430; Daemon files 369; Testable UI 342; Doc Delta 332; Overview 307; WS notify contract 282; E2E 259; prefs contract 200; PUT presence 188; Copy 180; Render 165.
Standard sections: header block, Overview, Requirements, Protocol Contract, Schema Changes, (Diagrams), UI Specifications (+Testable UI), Affected Files, Edge Cases, Acceptance Criteria (+checks, Reviewer-Verified), Doc Delta, Out of scope, Implementation Notes, Approval.

## 6. SKILL.md history
48 commits touching it (git log --oneline). 17 have retro/lessons in subject (docs(retro) or "encode ... retro lessons"); most others are pipeline refactors, kb migration, or feature commits touching it incidentally.
Word counts: a1facd79 2026-08-16 2,202; 08-22 2,591; 08-23 2,994; 08-29 3,227; 09-03 3,688; 09-06 3,749 (peak) -> 3,433 after d4c3b556 audit cut; 09-12 3,306-3,378; 09-15 3,727 (doc-reconcile); 09-29 3,789; 10-05 3,946; 10-20 4,315; 11-16 4,473; 12-02 4,473.
Net: 2,202 -> 4,473 (x2.0); two audit cuts (09-06 -316, 09-12 -127) then growth resumed; never below 3,300 after Sep 3.

## 7. Lessons with role planner
24 of 81 lessons list `planner` in roles (frontmatter grep). Titles/summaries:
banned-string-split-to-dodge-gate; conditional-test-routing-resolves-to-nobody; cross-source-compare-in-measured-forms; detach-on-destroy-misrouted-keystrokes; existing-test-cited-without-reaching-new-path; browser-storage-unavailable-is-a-source-state; contract-claim-unchecked-against-carrier; layout-invariant-needs-its-width-range; invariant-missed-by-per-transition-tests; layout-claims-are-measurements-not-sentences; off-lock-reading-revalidated-at-apply; network-mode-covered-by-http-errors-only; plan-asserted-surface-nobody-defined; plan-placement-never-overrides-directory-rule; mockup-vindicates-markup-not-cascade; retention-rule-decided-outside-the-owners-lock; plan-gave-no-single-owner; resize-pane-silent-noop; shared-storage-module-reused-by-second-host; surface-never-measured-against-its-host; per-test-daemons-flaked-the-suite; surface-reach-widened-without-layer-inventory; wire-shape-change-owns-its-fixtures; tiles-never-refit-behind-pattern-match.
(Only 5 have plan in the filename; 24 by role.)
