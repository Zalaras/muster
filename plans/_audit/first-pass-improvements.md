# First-pass improvements — review of review cycles and the plan step

Written 2026-12-06/07. The developer's question: `/orchestrate` runs use too many review cycles,
and the plan seems to cause trouble in more than one run. This file is the record of what was
measured, what was decided in discussion, and the fifteen changes that followed. The raw
investigation output (Sonnet agents, read-only) is in `plans/_audit/first-pass-2026-12-06/`; the
work itself is `plans/first-pass/plan.md`.

## How the numbers were made

- `first-pass-2026-12-06/cycles.md` — every `plans/*/orchestration-state.json` (89 files, 87 with
  a start date). Cycle count is the number of `review_verdicts` entries; runs before about
  2026-09-03 have no attempt history and use `retry_counts.review + 1`.
- `part-A.md` … `part-D.md` — every blocking finding and forced-rework item of the runs since
  2026-11-04, each classified by root cause against the plan section it concerns.
- `transcripts.md` — the `/orchestrate` session transcripts of eight runs (2026-11-12 onward),
  searched for moments where the plan was the obstacle.
- `plan-skill.md`, `plans.tsv` — the `/plan-work` skill classified by instruction kind, what
  `plan-lint.sh` checks, plan sizes over time, the skill's history.
- `consumers-rationale.md` — who reads each plan section, what the orchestrator does by hand,
  which hooks exist, and the recorded reasons for the current doc ordering (tree at `5f530d97`).
- `catch-points.md` — all 166 items tagged by the earliest point each could have been caught and
  by what (script, plan structure, judgement).

The classifications are a model's judgement and were not re-checked row by row: read the shares
as ±10%.

## Findings

**Cycles.** Median review cycles per run is 2 in every month since August. Feature runs alone:

| Window | Feature runs | Median | Mean | Runs with 3+ |
|---|---|---|---|---|
| 2026-10-01 – 11-03 | 25 | 2 | 2.40 | 9 |
| 2026-11-04 onward | 10 | 3 | 2.60 | 6 |

The ten since 2026-11-04: popped-out-note-enhance 3, restart-latest-claude 2, claude-tmp-files 3,
better-terminal 3, diff-viewer 3, cli-wrapper 2, global-terminal 2, notifications 3,
grouped-tile-view 4, new-scratch-location-support 1. `/fix` batches since 2026-11-03 mostly take
one cycle (mean 1.5, none at 3+). The 2026-11-04 rule (Minors never re-review, cycle 2+ is a
delta) and the 2026-11-07 critic did not cut feature-run cycles; the sample is small.

**Causes** (about 116 blocking findings and forced-rework items since 2026-11-04): plan 32%,
implementation 28%, pipeline and orchestrator bookkeeping 23%, tests 16%, reviewer noise 2%,
spec 0. About 21 cycles beyond the first ran; 4 were caused by the plan alone, and no full feature
run had a cycle the plan alone caused.

**Recurring plan defects** (runs hit): Doc Delta, ADR `supersedes` or diagrams incomplete (7);
requirements silent on a state or case, settled mid-run by debate, question or amendment (7 —
about two hours each in claude-tmp-files and grouped-tile-view); "Existing tests this breaks"
incomplete (5 — both Criticals in notifications); a requirement clause no criterion covers (4 — a
lesson written after sweep-2026-11-03-2 recurred 17 days later in terminal-ended-rule-1); render
fixtures header gaps (3–4); Affected Files naming no shared home or a wrong file (3); contract
contradicting a requirement (2–3).

**The plan skill.** 4,473 words, roughly doubled since August, 17 of its 48 commits retro-driven,
24 lessons addressed to the planner. About 70% of it already states what the plan must contain;
`plan-lint.sh` checks a small part of that and 18 of its messages are notes that never fail. REQ
ids are not parsed. Nothing reads a plan independently before `/orchestrate`.

**Who reads what.** No agent or script reads "Existing tests this breaks". File ownership between
agents is decided by the file-kind globs in `.claude/hooks/pretool-guard.py`, not by Affected
Files, which the impl agents call "not a fence". Nothing checks that an acceptance criterion has a
test. Reviewers already route stale docs outside the verdict, but block on a false Doc Delta claim
or a missing ADR. kb:adr/process-doc-reconcile-after-review records why feature specs moved after
review ("ran … against a tree the fix waves then changed"); no record says why ADRs and diagrams
stay before it.

**Catch points** (166 items, Minors included where they forced rework):

| Earliest catch | Script | One-off script | Plan structure | Judgement | Total |
|---|---|---|---|---|---|
| Plan stop | 14 | 0 | 25 | 21 | 60 |
| Agent exit | 23 | 0 | 0 | 16 | 39 |
| Gate | 29 | 2 | 2 | 5 | 38 |
| Review only | 0 | 0 | 0 | 23 | 23 |
| Emergent | 0 | 0 | 0 | 6 | 6 |

Scripts and plan structure cover 93 items (56%). A cycle is removed only when every blocker of
the cycle before it is one of those, which gives 6 of the 21 extra cycles for certain and up to
10. The rest keep a blocker only a reviewer finds (duplication, behaviour seen in the browser).

## Guard rails versus instructions

The developer had read that a model should be given guard rails, not told how. The sources agree
in part (all opened 2026-12-06; vendor guidance unless marked measured):

- OpenAI, "Harness engineering" — enforce invariants, not implementations; linters whose messages
  carry the remediation; a short map-style instruction file.
  https://openai.com/index/harness-engineering/
- Anthropic, "Effective context engineering" — the right altitude between brittle hard-coded
  logic and vague guidance.
  https://www.anthropic.com/engineering/effective-context-engineering-for-ai-agents
- Anthropic, Claude Code best practices — what must happen every time is a hook or a deny rule;
  keep the enforced set small. https://code.claude.com/docs/en/best-practices
- Anthropic, prompting best practices — general instructions over prescriptive steps, numbered
  steps where order or completeness matters, say why a rule exists.
  https://platform.claude.com/docs/en/build-with-claude/prompt-engineering/claude-prompting-best-practices
- "From Plan to Action", arXiv 2604.12147 (measured; 21k SWE-agent trajectories) — a standard plan
  helps, a poor plan is worse than none. https://arxiv.org/abs/2604.12147
- Gloaguen et al., arXiv 2602.11988 (measured; read from summaries only) — context files gave no
  gain and 20% more cost; agents obey them, so needless requirements hurt.
- Fowler, "Harness engineering for coding agent users" — feed-forward guides and feedback sensors
  are both needed; computational sensors miss misunderstandings.
  https://martinfowler.com/articles/harness-engineering.html

Prose stays for the goal, scope, the reason for a rule, steps whose order matters, and what the
model cannot discover from the repo. For Muster the skill is not too procedural; its contract is
unenforced.

## What was decided in discussion

- No plan-critic agent: the plan should be better, not reviewed by one more model.
- The plan keeps decisions (what the user sees in each state, the protocol contract, one
  observable outcome per requirement clause). A script supplies what can be computed (which tests
  reference what changes, which views and states exist). Implementation and test agents discover
  how to build and how to prove it. `/proto` covers what cannot be decided unseen.
- The orchestrator keeps its judgement. Only two clerical things move to the state script:
  handing agents a decision by file, and proposing the next step.
- A planner lesson that cannot be locked in as a check is not worth another sentence.
- Diagrams move to doc-reconcile; ADRs for deviations stay before review.
- Expectation: about one cycle less per feature run with post-landing bugs no higher, judged
  after the next five feature runs from items 12–15.

## Items and status

| # | Item | Status |
|---|---|---|
| 1 | Gate doc checks: diagram named for a changed path, no `ADR: pending`, every `doc-delta:` line carried | done 2026-12-07 (kb:adr/process-gate-doc-checks) |
| 2 | Gate on the branch merged with `main`; one rerun of a failing suite | merged-tree half done 2026-12-07 (kb:adr/process-cycle-gate-refuses-branch-behind-main); the rerun half was not built — kb:adr/process-e2e-no-playwright-retries rejects a retry and says the gates treat one red as a failure, which the proposal had not checked. It would have covered 2 of the 6 items (cli-wrapper, stale-terminals-list) |
| 3 | Hand-back hook runs the fast checks | done 2026-12-07 (kb:adr/process-handback-runs-fast-checks) |
| 4 | Every acceptance criterion has a test | done 2026-12-07 (kb:adr/process-criteria-named-in-test-logs): each criterion id is named in its tester's log, checked at hand-back and at the gate |
| 5 | Impact report replaces the hand-written "tests this breaks" list; Affected Files not exhaustive | done 2026-12-07 (kb:adr/process-plan-impact-report-computed). Not built, noted for later: Step 5 validates only the plan's own specs, so an existing spec the plan breaks is first run at the review gate — running the gate's scoped spec set in Step 5 would find it before review |
| 6 | State table and one outcome per requirement clause (trial on two plans) | done 2026-12-07 as a trial (kb:adr/process-plan-standing-cases-and-requirement-proof): judge it after two UI plans have run with it |
| 7 | Plan holds decisions only | done 2026-12-07 (kb:adr/process-plan-holds-decisions-agents-choose-means); extends kb:adr/process-plan-fixes-boundaries-not-shape, which already left code shape to the implementer |
| 8 | Diagrams move to doc-reconcile | done 2026-12-07 (kb:adr/process-diagrams-reconciled-after-review); the diagram half of the doc check now runs at Final Validation only |
| 9 | Decisions reach agents by file | done 2026-12-07 (kb:adr/process-decisions-reach-agents-by-file): workers read the decision files and the hand-back hook refuses a log that does not name one |
| 10 | State script proposes the next step and owns the counters | done 2026-12-07 (kb:adr/process-state-script-proposes-next-step): `next`, `close-cycle`, and `done` with a computed next step and a logged override |
| 11 | Planner lessons land as a check or not at all; skill template de-duplicated | done 2026-12-07 (kb:adr/process-planner-findings-land-in-plan-checks). kb:adr/process-retro-sink-rule already sent findings to checks; this closes its probe-gated prose door for plan shape. `plan-work` went 4,473 → 4,628 words over items 5–7 and 11: three new enforced rules, about ninety words of template duplication removed |
| 12 | Finding ledger | done 2026-12-07 (kb:adr/process-run-records-findings-and-outcomes): `merge-review` writes `plans/<plan>/findings.jsonl`; `/retro` adds cause and earliest catch point |
| 13 | Time split per run | done 2026-12-07: `gates.sh` records each run's lock wait, duration and failed gates, `orch-state.py` folds them into the state, and the runs page shows wall, agents, gates, gate lock and waiting on the developer. The last counts `AskUserQuestion` calls only (global-terminal reads 22 minutes; the hand count was 98, most of it a question asked in plain text) |
| 14 | Fixes after landing | done 2026-12-07: the runs page counts, per landed run, the `fix` commits on `main` that touched its shipped files within thirty days of its landing |
| 15 | Derived numbers on the runs page | done 2026-12-07: a Pipeline card with first-pass rate and mean cycles (all runs and the last ten), plan amendments, decisions, questions to the developer, fixes after landing, each reviewer's yield, cause and earliest-catch counts, and how often each gate and hand-back check fired |

## Planner lessons a check now covers — applied 2026-12-07

The developer's ruling: remove them where the scripts catch it; where a script cannot, shorten to
what is needed.

1. `conditional-test-routing-resolves-to-nobody` — left the planner's pack: a requirement's
   arrow names criterion ids, whose letter is the owner, and the criterion check holds that owner
   to it. The testers keep the lesson.
2. `wire-shape-change-owns-its-fixtures` — kept for the planner and cut from 311 words to
   224: no script sees a spec that pins a whole answer without quoting its route, so the three
   such specs stay named. Its reference to the removed lint note is gone.
3. `surface-never-measured-against-its-host` — left the planner's pack: standing cases
   `other-hosts` and `smallest-host`. Implementers, testers and reviewers keep it.
4. `layout-invariant-needs-its-width-range` — left the planner's pack; the one thing a bare row
   would lose, the width range a "never clips" rule holds over, is now in the `smallest-host`
   question.
5. `surface-reach-widened-without-layer-inventory` — left the planner's pack; the `overlay`
   question now asks for everything already painted where the surface can reach, positioned or
   not.

Not touched: `browser-storage-unavailable-is-a-source-state` and
`network-mode-covered-by-http-errors-only` could become standing-case rows.

## Baseline, read from the runs page on 2026-12-07

Before any run has used these changes (`make runs`, Pipeline card): 57 finished feature runs;
first pass 14% over all and 10% over the last ten; mean cycles 2.5 and 2.6; 1.5 plan amendments
and 1.1 decisions per run over the last ten, whose mean wall time is 7 h 45 min with agents 3 h 47
and gates 1 h 44. Fixes after landing average 10.5 over the 49 runs whose thirty days are up: it
counts every `fix` commit that touched any shipped file the run touched, shared hot files
included, so read it as a trend between like runs, not as a defect count. The figures to compare
after the next five feature runs are first pass and cycles over the last ten, plan amendments,
decisions, and fixes after landing. Finding ledgers, gate records and hand-back blocks start with
the next run, so the reviewer table, the cause counts and the check table are empty until then.
