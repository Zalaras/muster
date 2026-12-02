---
id: completed-batch-could-not-land-after-a-concurrent-land
type: lesson
status: active
date: 2026-12-02
summary: A plan landed a second after a sweep batch completed; the batch conflicted in a generated index, inherited main's red gate and needed a third process.
features: []
tags: [pipeline]
roles: [retro]
files: [scripts/sweep.py, .claude/skills/land/SKILL.md, .claude/skills/orchestrate/scripts/gates.sh]
tests: []
refs: [plan:sweep-2026-12-01-1, plans/sweep-2026-12-01-1/batch-result.json]
---
**What happened.** Batch 1 of sweep-2026-12-01 completed at 05:42:01; `a7bc731c` (notifications) landed on `main` at 05:42:02. The batch did not land. `main` and the branch conflicted in `docs/INDEX.md`, a GENERATED file both had regenerated after adding records (merge `dd5e4821`). The merged tree was then red on the `features-inventory` gate: six modules the notifications land had not named in `web/src/features/CLAUDE.md` — `main`'s own failure, repaired there by `e36c5975` and merged in again.

**Cost.** Two merges of `main`, three gate runs and a third batch process whose only work was to re-prove a tree already approved and complete: 20 minutes, with the suites reused from the ledger. The reviewed diff never changed.

**Lesson.** This is the second `main` a land left red in one day (kb:lesson/sweep-ran-on-a-main-two-lands-left-red), and it sharpens that record's first check: `make test` on `main` after the squash would have missed it, because `features-inventory` lives only in `gates.sh` — neither `make test` nor `make check` runs it. The check on `main` has to cover the gates' fast checks. The conflict wants a check of its own: when every conflicted path is a GENERATED file, the loop can take either side and run `make gen-kb` instead of failing the batch.

**Episode.** No pack carries this; it is evidence for those checks (kb:adr/process-retro-sink-rule).
