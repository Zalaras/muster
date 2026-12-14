# Proposed backlog: sweep-2026-12-13-b-1

Proposed, not filed: the developer files what they want into `TODO.md` at `/land --sweep`.

### The run dashboard spells the default data dir itself

- [ ] **The run dashboard spells the default data dir itself** — the runs tool builds the path to
  Muster's default data directory on its own instead of asking the one owner of that location.
  Expected: it takes the default data dir from the same owner the daemon and the client use.

**Summary**: `tools/runs` builds `~/Library/Application Support/Muster` by hand; `clientauth.DefaultDataDir()` now owns it.
**Source**: review.md cycle 1 — Correctness Note 1 and Maintainability Note 2 (the same place, `tools/runs/env.go`).
**Change requested**: no — "Candidate for the proposed backlog" (correctness); "The run can propose moving it" (maintainability).
**Suggested section**: Tweaks.
**Pre-existing**: yes — this branch does not touch `tools/runs`; the owner it could call is new on this branch.

### The atomic writer's file mode is not re-applied when the content is unchanged

- [ ] **The atomic writer's file mode is not re-applied when the content is unchanged** — writing
  identical content through the shared atomic writer leaves a loosened file mode as it was, so the
  tokens file's writer sets the mode again itself while the saved-port writer does not. Expected:
  one place decides whether a write through the atomic writer guarantees the file's mode.

**Summary**: `atomicfile.Write` skips an identical write, mode included; only `clientauth.WriteTokens` compensates with its own chmod.
**Source**: review.md cycle 1 — Maintainability Note 3.
**Change requested**: no — "If a second caller ever needs the mode to stay fixed, that guarantee belongs in `atomicfile`. Nothing to change now."
**Suggested section**: Tweaks.
**Pre-existing**: partly — the early return and the saved-port writer are on `main`; the compensating chmod moved with the tokens writer on this branch (it was in `cmd/musterd/tokens.go` before).

## Retro: sweep-2026-12-13-b-1

43m30s from init to reconcile (timings: 17:59–18:42), plus Final Validation (`--no-e2e`, 0 failed).
1 review cycle (review-work + review-maintainability, approved; the critic struck nothing), 1 Minor
wave (2 agents, checked, no re-review), 4 gate runs after the first wave-1 run, all 0 failed. Run
unattended; no question was written. Nothing below is applied — the developer picks.

1. **The research's Proof for an extraction could not go red first.** `research/e1.md` § Proof named
   tests in `internal/clientauth` that call `WriteTokens`/`ReadTokens`, and says so itself ("red today
   only once the functions exist"); `daemon-tests.md` § Red-first Mode counts a compile error as the
   agent's defect, not red. I improvised: red-first against the old writer in `cmd/musterd`
   (fb2897f3), the implementation told its red tests would stop compiling, then a re-home in the
   tester pass (16ee686c). Cost: the planning detour, a second 4m05s tester pass that had to move
   what it had just written, and a checks line half of which now runs no test (review Note 2). Every
   batch that moves code to a new owner meets this (five more in this sweep are refactors).
   Proposal: lesson `docs/lessons/red-first-proof-of-an-extraction-pins-the-old-home.md` roles
   `[retro]` — a Proof for code that moves is written against the home it has today and names the
   re-home as the tester's after-green work; a Proof naming symbols that do not exist yet is not a
   red-first Proof. A sentence in `/fix` § 2's **Proof** bullet would reach the researcher, but it
   needs the control/treatment probe first, which this batch did not run. **Change requested:** yes.

2. **The hand-back hook blocked daemon-impl on a test break the plan sanctioned.** `go_lint` in
   `.claude/skills/orchestrate/scripts/handback-checks.py` runs `golangci-lint run` with tests on;
   the broken test package's typecheck error is reported at `cmd/musterd/httpstop.go:1`, a file the
   role owns, so the hook blocked on a line the role may not fix (`orchestration-state.json`
   `hook_blocks`, 18:03:04, role daemon-impl). The agent spent its extra turn explaining it. The
   wave-1 gate already tolerates exactly this (`lint-src` NOTE).
   Proposal: mechanise in `handback-checks.py` `go_lint` — for `daemon-impl`, a typecheck line whose
   package is a `.test` build (`[<pkg>.test]`) is not the role's; rerun with `--tests=false` and
   report only what that prints — with a case in `handback_checks_test.py`. (Prose delta 0 words.)
   **Change requested:** yes.

3. **`plan-impact.py` is not executable, and `/fix-batch` § 1 runs it as a command.**
   `.claude/skills/fix-batch/SKILL.md:97` (and `plan-work/SKILL.md:136`, `:221` for `plan-proof.py`)
   invoke the scripts directly; both are mode 100644, so the first call is `permission denied` and
   plan-lint then fails on the missing `impact.md` until it is rerun through `python3`. One wasted
   command per batch.
   Proposal: mechanise — `git update-index --chmod=+x` on
   `.claude/skills/plan-work/scripts/plan-impact.py` and `plan-proof.py` (the mode `orch-state.py`
   already has). (Prose delta 0 words.) **Change requested:** yes.

Not proposing: both review Minors trace to my plan — REQ-4 cited an existing test for four messages
when it asserts three, and REQ-5's "no file spells the name" was wider than D7's quoted-literal
pattern (ledger rows 1–2, cause plan, earliest plan-stop; a 9-minute Minor wave). The rule exists
(kb:lesson/small-track-proof-covers-every-req-clause) and no check can read a test's assertions
against a REQ's clauses. doc-reconcile took the run for a standalone one and skipped its verdict
file; `orch-state.py next` showed it and one resumed message fixed it (10 s, one-off).

## Decisions (the developer, 2026-12-14)

1. The run dashboard spells the default data dir itself — not doing: `tools/runs` is a standalone developer tool, not shipped code.
2. filed: TODO.md § Tweaks, "The atomic writer keeps a stale file mode"
3. Retro 1 (red-first proof pins the old home) — not doing (the developer: no tests that only check something moved or is gone).
4. Retro 2 (hand-back hook and sanctioned test breaks) — yes — applied as a pipeline change on main (docs(pipeline): retro proposals from sweep-2026-12-13-b).
5. Retro 3 (plan-impact.py not executable) — yes — applied as a pipeline change on main (docs(pipeline): retro proposals from sweep-2026-12-13-b).
