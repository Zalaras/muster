# Proposed backlog: sweep-2026-12-13-4

## Retro: sweep-2026-12-13-4

15m52s wall-clock from init to reconcile (timings: run 09:49–10:05), plus Final Validation
(`--no-e2e`, 0 failed). 1 review cycle (review-work only, approved, no findings; the critic struck
nothing), 0 fix waves, 2 gate runs, both 0 failed. Run unattended; `Skill(retro)` was refused, so
this followed `.claude/skills/retro/SKILL.md` by hand. No question was written. The finding ledger
is empty.

1. **doc-reconcile could not write the one file the plan's Doc Delta named.** The plan's Doc Delta
   targeted `docs/conventions.md` (the claim the lint's change makes stale). fix-batch § 6 sends every
   Doc Delta to `doc-reconcile`, but `.claude/hooks/pretool-guard.py:42` allows that role only
   `docs/features/**`, diagrams, `docs/INDEX.md`, `.claude/rules/**`, `CLAUDE.md` files and `plans/`.
   It verified the claim and came back `blocked` with the exact edit, which I applied
   (`plans/sweep-2026-12-13-4/doc-reconcile.md`). The cost was one wasted reconcile spawn (about 50 s,
   timings row doc-reconcile). Any tooling-only batch whose Doc Delta names `docs/conventions.md` hits
   the same thing.
   Proposal: mechanise in `.claude/hooks/pretool-guard.py` § ROLE_WRITES, adding `"docs/conventions.md"`
   to the `doc-reconcile` list, with a case in `.claude/hooks/pretool_guard_test.py` (allowed for
   doc-reconcile, refused for web-impl). CLAUDE.md already names conventions.md as the place a settled
   pattern changes "there first", and doc-reconcile is the role that verifies the claim against code.
   (Prose delta 0 words.) **Change requested:** yes.

2. **The web-impl hand-back hook blocked on a `.sh` file.** `handback-checks.py` `biome()` passes
   every changed `web/` file the role owns to `npx biome check`. Given only
   `scripts/unit-lint.sh`, biome exits non-zero with "no files processed", which the hook reports as
   `biome check failed:` (orchestration-state.json `hook_blocks`, 09:51:54, role web-impl). The agent
   spent a turn proving that its files had no finding. The same thing hits any batch whose web-impl
   or e2e-specs change touches only `web/scripts/*.sh`.
   Proposal: mechanise in `.claude/skills/orchestrate/scripts/handback-checks.py` `biome()`, keeping
   only the suffixes biome checks (`.ts .tsx .js .mjs .cjs .json .jsonc .css`) in `mine`, with a case
   in `handback_checks_test.py` (a lone `web/scripts/x.sh` makes no biome call). (Prose delta 0
   words.) **Change requested:** yes.

Not proposing: `Skill(retro)` refused in a `claude -p` batch (environmental; already noted by
sweep-2026-12-13-3's retro); review-work's note that its review pack ran 33,692 words against the
30,000 budget (a pack-size matter for `/retro --audit`, not this run).

## Decisions (the developer, 2026-12-13)

1. Let doc-reconcile write docs/conventions.md — not doing.
2. Hand-back biome check on a lone .sh — done: biome() keeps only the suffixes Biome checks, with a test.
