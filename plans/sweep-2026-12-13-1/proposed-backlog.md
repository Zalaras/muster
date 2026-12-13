# Proposed backlog: sweep-2026-12-13-1

## Retro: sweep-2026-12-13-1

~60 min wall-clock to review, 1 review cycle (approved, 4 Minors), 2 Minor fix waves, 1 E2E resume,
5 gate runs (1 flake, 1 comment-ledger red after the Minor wave). Run unattended under `scripts/sweep.py`;
`/retro` itself was refused (`Skill(retro)` needs an allow rule in print mode), so this retro followed
`.claude/skills/retro/SKILL.md` by hand.

1. **An unmeasured "expected to pass" guess became a requirement.** The research's gap 2 said the
   rail-sort select "stays focused" after a card drag (research/e1.md, gap 2, "Not run"); the plan
   copied it into REQ-4; render-tests measured `Received: inactive` (render-tests.md § Implementation
   Bugs), the plan was amended mid-run, and the stale step title it left came back as code Minor 1
   (finding 1, cause plan, earliest plan-stop). Maintainability Minor 3 has the same shape: the
   triage's proposed `tipAction(openKey: string | null …)` signature, copied as a hint, carried a state
   production cannot produce (finding 3).
   **Summary:** a green-phase claim the research marks "Not run" enters the plan as a requirement only after it is run.
   Proposal: lesson `docs/lessons/unrun-gap-claim-became-a-requirement.md` roles [retro] — "A research
   gap marked expected-to-pass but not run was written as a REQ clause; it was false, cost a plan amendment
   and a review Minor. Run it at /fix's research step, or leave it out of the REQ." No check can tell a
   measured gap from a guessed one. **Change requested:** no.

2. **The retro step cannot run as written in an unattended batch.** `fix-batch` § 8 says "Run
   `/retro <sweep>-<n>` here", but in the `claude -p` batch the Skill call was refused
   ("The user can add the allow rule Skill(retro)…"). Every unattended batch hits this.
   **Summary:** let a sweep batch run its retro unattended.
   Proposal (mechanise): allow `Skill(retro)` in the project `.claude/settings.json` that sweep batches
   load — or amend `.claude/skills/fix-batch/SKILL.md` § 8 to "follow `.claude/skills/retro/SKILL.md`
   §§ 1–3 and write its report into `plans/<sweep>-<n>/proposed-backlog.md`" (≈ +12 words). A retro
   may not edit settings, so this is the developer's pick. **Change requested:** yes.

Not proposing:
- The e2e-specs resume for sessions #32 / mainhead #16: my first prompt said "no new journeys: existing steps only", narrower than the developer's answer 2; one-off orchestrator wording.
- comment-ledger red after the Minor wave: the gate caught it in its fast stage, as designed.
- `plain-shell.spec.ts` E3 (garbled `pwd` keystroke) red once in the cycle-1 scoped E2E, then 10/10 in a soak and green in every later run, including the full sweep (626 passed). Untouched code; a flake to watch, not a rule.

## Follow-ups (the developer may file)

- **Rail-sort select loses focus on a manual-mode card drag** (from the plan's Out of scope). render-tests
  measured `Received: inactive`; no spec claims it keeps focus. **Change requested:** no.
- **Size line reads one row short while the daemon is down** (review.browser.md, pre-existing): with the
  daemon down the sizenote read "146×35" while tmux reported 146×36. Not caused by this batch.
  **Change requested:** no.

## Decisions (the developer, 2026-12-13)

1. Lesson: an unrun gap claim became a requirement — filed: docs/lessons/unrun-gap-claim-became-a-requirement.md.
2. Let a sweep batch run its retro unattended — done: Skill(retro) and Skill(decide) added to scripts/sweep.py ALLOWED_TOOLS.
3. Rail-sort select loses focus on a manual-mode card drag — filed: TODO.md § Bugs, "Keyboard focus is lost after a drag" (with the tile drag-focus item).
