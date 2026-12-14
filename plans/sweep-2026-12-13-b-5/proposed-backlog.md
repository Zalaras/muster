# Proposed backlog: sweep-2026-12-13-b-5

Proposed, not filed: the developer files what they want into `TODO.md` at `/land --sweep`.

### Shared formatters sit in the rail feature's files

- [ ] **Shared formatters sit in the rail feature's files** — the time, token and count formatters
  that the diff, the reader, notifications, the update dialog and the restart panel all use are
  registered as the rail feature's. Expected: formatters every feature shares have an owner no
  single feature holds.

**Summary**: `web/src/sessions/format.ts` is used by six features but registered to rail; this batch added the plural helpers there.
**Source**: review.md (cycle 1) — Maintainability Note 2.
**Change requested**: no — "no extraction is asked for here. If the run ever moves shared formatters out of the rail-owned folder, these two functions move with them."
**Suggested section**: Tweaks.
**Pre-existing**: yes — the module was the shared formatter home before; this branch adds `plural` and `countOf` to it.

### The banner's daemon-down clause sits apart from the other connection words

- [ ] **The banner's daemon-down clause sits apart from the other connection words** — the clause
  the daemon-down banner and the update restart banner share is kept with the banner, while the
  other shared connection words now have an owner of their own. Expected: all shared connection
  wording comes from the one owner.

**Summary**: `DAEMON_ABSENCE_CLAUSE` in `web/src/render/banner.ts` has two users and lives outside `web/src/connection/`.
**Source**: review.md (cycle 1) — Maintainability Note 3.
**Change requested**: no — "already single-owned and nothing disagrees, so this is only a candidate for the run to propose moving beside the other words."
**Suggested section**: Tweaks.
**Pre-existing**: yes — this branch edits one of its two users (`web/src/features/connection.ts`), not the clause.

## Retro: sweep-2026-12-13-b-5

29m46s from init to reconcile (timings: 23:30–00:00 UTC), then Final Validation (`--no-e2e`, 35
lines, 0 failed). 1 review cycle (approved by all three parts; the critic struck nothing), no fix
wave, 1 Minor wave (log only, 45 s), 3 gate runs (the cycle gate green in 673 s; the sweep started
at approval red only on the diagram line doc-reconcile had not yet answered; Final Validation
green). Run unattended; no question was written. Findings ledger classified (1 row, `impl`).
Three agents had to be sent back by hand. Nothing below is applied — the developer picks.

1. **web-impl finished with a log that held only `## Fix Attempt 1`.** Its first commit
   (86139354) carried the code and no log; the hand-back blocked on that
   (`orchestration-state.json` `hook_blocks`, 23:35:24), and the block's own text — "Record that
   change in your log (a `## Fix Attempt <N>` section in fix mode …)" — was followed on a first
   run. The retry passed with no `**Verdict**`, no `## Decisions` and no check output on disk
   (e80930cc). I caught it by reading the file and sent the agent back (262 s, 8316666b); had I
   read only its closing message, review would have started against a log with no `design:` line.
   Proposal: mechanise in `.claude/skills/orchestrate/scripts/log-check.py` — a role's log at HEAD
   must carry a `**Verdict**:` line; without one the block says the log has no body and names the
   definition's Output section, and the fix-mode wording is shown only on an attempt after the
   first. With a case in `log_check_test.py`. No prose added.

2. **My Proof asked for a red that the tester's own rule calls a defect.** The plan's e7 and e16
   Proof lines said "Red today: the import of the owner does not resolve"; `web-tests.md`
   § Red-first Mode says a red-first test "must type-check … a compile error is your defect, not
   red". The hand-back blocked on `TS2307` (`hook_blocks`, 23:32:10), the agent answered with an
   `import.meta.glob` loader (37a1e94b), and I sent it back after green to restore plain imports
   (99b2ba62) — two extra tester turns, about 2.5 minutes, for a shape no sibling test has.
   Batch 3's plan had the answer open in front of me: a test of a module that does not exist yet
   "cannot be written first" and is written after green, with the ownership check lines as the
   red-today proof.
   Proposal: mechanise in `.claude/skills/orchestrate/scripts/plan-lint.sh` — for a `**Shape**`
   plan, a `## Proof` item marked red-first whose test file sits beside a module `## Affected
   Files` marks new prints a NOTE: that test cannot type-check before the module exists; write it
   after green and name the ownership check as the red-today proof. No prose added.

3. **doc-reconcile returned `reconciled` without writing `doc-reconcile.md`.** It committed the
   diagram (b382e32a) and reported in its closing message only, saying a no-report-files rule of
   the session outranked its definition's output file; `orch-state.py next` kept reading the step
   as running. One re-send (92 s, 4dcd3f74). Nothing checks this role at hand-back: `log-check.py`
   `ROLES` has no `doc-reconcile` row.
   Proposal: mechanise in `.claude/skills/orchestrate/scripts/log-check.py` — a `doc-reconcile`
   row (log `doc-reconcile.md`; files `docs/diagrams`, `docs/features`, `docs/protocol.md`) and
   the role in `subagent-stop-hook.sh`'s role list, which skips it today, so a finish with no log,
   or with finding 1's missing `**Verdict**:`, blocks once. With a case in `log_check_test.py`.
   No prose added.

Not proposing: the one review Minor (ledger #1, `cause=impl earliest=agent-exit`) — the `design:`
line said "all replaced" beside a grep that showed the rail marker's icon; the maintainability
reviewer does not read the plan, so the plan's Out of scope could not answer it for it; a 45 s
log-only wave. Pack sizes — web-impl read 47,482 words and review-work 55,305 against the 30,000
budget: three entries across nine features (3 Features, 6 Touches), which plan-lint's NOTE named;
that is the batch's shape and no wave came of it. `jscpd` is missing from `web/node_modules` in
this tree and in the primary checkout, so every gate's TypeScript test-duplication warning prints
"skipped" (`21-size.log`) — environmental: `npm ci` in the primary's `web/`. The e16 research
proposed building the glyph under a DOM in Vitest, which runs none here; caught when the plan was
written and replaced by a render pin, at no cost. A stale `index.lock` cost web-impl one retried
commit while I was committing beside it.

## Decisions (the developer, 2026-12-14)

1. filed: TODO.md § Tweaks, "Shared formatters live in the rail feature's files"
2. filed: TODO.md § Tweaks, "The banner's daemon-down wording sits apart from the other connection words"
3. Retro 1 (a log without a verdict blocks) — yes — applied as a pipeline change on main (docs(pipeline): retro proposals from sweep-2026-12-13-b).
4. Retro 2 (plan-lint: red-first test that cannot compile) — yes — applied as a pipeline change on main (docs(pipeline): retro proposals from sweep-2026-12-13-b).
5. Retro 3 (doc-reconcile log row) — duplicate of sweep-2026-12-13-b-2 retro 2. Not filed separately.
