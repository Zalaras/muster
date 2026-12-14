# Proposed backlog: sweep-2026-12-13-b-3

Proposed, not filed: the developer files what they want into `TODO.md` at `/land --sweep`.

### A diagram in a note has an enlarge button that does nothing

- [ ] **A diagram in a note has an enlarge button that does nothing** — a mermaid diagram rendered
  in a session note (the panel, the hover tip, the note window) carries the same "Enlarge diagram"
  button as one in the docs reader, but only the reader opens the zoom dialog; in a note the button
  enlarges nothing. Expected: a note's diagram either enlarges like the reader's or shows no
  enlarge button.

**Summary**: The diagram pass gives every host's figure an enlarge button; only the reader wires the dialog behind it, so a note's button is dead.
**Source**: review.cycle1.md — Maintainability Note 5.
**Change requested**: no — "This predates the branch and the plan's `markdown/CLAUDE.md` keeps the dialog the reader's."
**Suggested section**: Bugs.
**Pre-existing**: yes — on `main` since session notes landed (83b3c756); this branch moved the diagram pass into `web/src/markdown/` without changing it.

## Retro: sweep-2026-12-13-b-3

70m39s from init to reconcile (timings: 20:37–21:48 UTC), then Final Validation (`--full-e2e`, 37
lines, 0 failed; the full sweep 626 passed). 2 review cycles (cycle 1 needs-changes on two Majors,
one correctness, one maintainability; cycle 2 a delta, approved; the critic struck nothing either
time), 1 fix wave (web-impl, then web-tests, then render-tests) and 1 Minor wave, 6 gate runs, none
red but wave 1's sanctioned test break. Run unattended; no question was written. Findings ledger
classified (7 rows: 2 `plan`, 5 `impl`). Nothing below is applied — the developer picks.

1. **I routed an edge case to an existing test without opening it, for the second batch running.**
   The plan's edge case 1 (the pop-out page with a missing or malformed `?session=`) read
   `→ R2 (reader.spec.ts's pop-out tests)`. No render or E2E test opened that page that way, and
   this batch rewrote the guard it depends on (code Major 1, cycle 1 — ledger #1, `cause=plan
   earliest=plan-stop`). With the element-builder Major it made cycle 2: fix waves 21:19–21:29,
   gates, review attempt 2 8m39s. kb:lesson/existing-test-cited-without-reaching-new-path was in my
   pack and says exactly this; batch 2's retro finding 3 is the same class and proposed nothing a
   check could carry. Twice in two batches, a check can carry the cheap half.
   Proposal: mechanise in `.claude/skills/orchestrate/scripts/plan-lint.sh` — an edge case routed
   to a criterion whose `## Proof` writes no new test for it must quote the existing test's title
   in backticks, and the lint greps that title under `web/render`, `web/e2e`, `web/src` or the Go
   tree; a title it cannot find is a FAIL ("edge case N cites a test that does not exist: name the
   one that sets up the state, or write `untested: <why>`"). With a case in the lint's test.
   (Prose delta 0 words.) It cannot read whether the test reaches the state; it makes the planner
   open the file. The lesson then moves to `roles: [retro]`. **Change requested:** yes.

2. **`/fix-batch` § 2 has no shape for a batch of refactors, so I improvised it.** All three
   entries were refactors and the developer had refused tests that only check something is gone.
   § 2 says to spawn each Proof's agent red-first and that a test passing today is `blocked` and
   fails the entry. There was no red-first test to write: the red-today proof was the checks
   block's `! rg` lines, which I ran myself and recorded in the plan; the one new test was a pin
   that is green by design, which I had render-tests write before the implementation with a
   prompt that said so; and web-tests could only run after green (its test imports a module that
   did not exist). Batch 1 improvised the same for e9. Read literally, § 2 would have failed the
   batch on the pin. Batches 5, 6 and 7 of this sweep are mostly refactors and will meet it.
   Proposal: amend `.claude/skills/fix-batch/SKILL.md` § 2 — "An entry routed `refactor` or `chore`
   whose Proof is a checks line has no red-first test: run the line yourself, paste its red output
   where the plan's lint allows, and spawn nobody for it. A pin the Proof names is written before
   the implementation with the prompt saying it must be green today; a red run is `blocked`."
   (fix-batch/SKILL.md: 1929 → ~1990 words, 242 lines, under both thresholds.) Prose, so it needs
   the control/treatment probe first; this batch did not run one. **Change requested:** yes.

3. **Final Validation's `--no-e2e` is keyed on a header that means "no spec authored".** The plan
   header had to read `E2E Scope: none` (no Proof is an E2E spec), and § 7 says `--no-e2e` for
   that. This branch rebuilt the reader's structure and both pop-out pages' start; the scoped
   cycle gate (10, then 12 spec files) never ran `e2e/update.spec.ts` or `e2e/reader-search.spec.ts`,
   which the plan's Proof names as guards and both correctness reviews noted (cycle 1 Note 1,
   cycle 2 Note 2, each approving on "the Final Validation full sweep covers both"). I ran
   `--full-e2e` instead of what § 7 says (9.7 min, 626 passed). `/land --sweep`'s `--main` check
   reads the same header and will skip E2E for this batch on `main`.
   Proposal: mechanise in `.claude/skills/orchestrate/scripts/gates.sh` — `--no-e2e` (and `--main`
   on an `E2E Scope: none` plan) is refused when the branch changes a shipped web file
   (`web/src/**` outside `*.test.ts`, `web/*.html`): "this branch changes the dashboard; run
   `--full-e2e`". Then § 7's comment becomes "`--no-e2e` only when the gate allows it" (net ~0
   words). **Change requested:** yes.

Not proposing:
- web-impl found `diffrows.ts`'s element helper, said it could not set attributes and wrote a
  second one (maintainability Major 1 — ledger #2, `cause=impl earliest=agent-exit`); the fix
  then missed `railsections.ts`'s copy by searching on the name (cycle 2 Minor 1, the Minor wave,
  2m22s). "Reuse before add" and "an extraction moves every copy" are already in web-impl's pack
  and the reviewer caught both: the pipeline working. A lint that counts typed-element helper
  definitions would be a one-case check.
- My REQ-6 left each page's parse in its feature while moving the builders (maintainability
  Minor 2 — ledger #4, `cause=plan`); it rode the wave the Majors needed. One owner per wire shape
  is already the convention; the miss was mine.
- plan-lint rule 7 (a plan may not spell a pattern its own `! rg` checks ban) failed five lines
  because `## Findings` quoted the checks' red output, as § 1's template asks. One rewrite pass,
  and the plan now cites hit counts and the research files instead of the output. It will recur
  on every refactor batch; skipping `## Symptom` and `## Findings` in that self-grep would end it,
  if the developer wants a fourth pick.
- doc-reconcile again finished without its log (resumed, 11 s): proposal 2 of
  `plans/sweep-2026-12-13-b-2/proposed-backlog.md`, same sweep, not yet picked. `plan-impact.py`
  is still not executable: proposal 3 of batch 1's.
- render-tests titled its new test "(edge case 1, REQ-9)" — the neighbouring tests carry older
  plans' ids and this plan has no REQ-9; resumed once (71 s). Its first hand-back (51 s, 4 tool
  calls, a placeholder pack line) I verified by running the spec myself: 23 passed. One-off.
- The comment judge dropped four comments that exist on `main` (two rewritten headers, two moved
  with their declarations); I moved each to keep per
  kb:lesson/comment-pass-reads-rewritten-main-comment-as-added. The lesson working.
- `done <step>` wants `--next` on the small track, and `done doc-reconcile --next completed` is
  refused until Final Validation has run; `finish` is the stamp. One-off state stumbles of mine.

## Decisions (the developer, 2026-12-14)

1. filed: TODO.md § Tweaks, "A diagram in a note has an enlarge button that does nothing"
2. Retro 1 (plan-lint checks a routed test exists) — yes — applied as a pipeline change on main (docs(pipeline): retro proposals from sweep-2026-12-13-b).
3. Retro 2 (/fix-batch shape for a refactor batch) — yes — applied as a pipeline change on main (docs(pipeline): retro proposals from sweep-2026-12-13-b).
4. Retro 3 (no --no-e2e on a dashboard change) — yes — applied as a pipeline change on main (docs(pipeline): retro proposals from sweep-2026-12-13-b).
