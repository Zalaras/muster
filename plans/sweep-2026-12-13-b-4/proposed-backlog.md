# Proposed backlog: sweep-2026-12-13-b-4

Proposed, not filed: the developer files what they want into `TODO.md` at `/land --sweep`.

### A group popover closes by itself while musterd is unreachable

- [ ] **A group popover closes by itself while musterd is unreachable** — with the daemon down, a
  group header's popover opened by hover closes within a second or two although the pointer is
  still on the header; the rail timer's tip stays open in the same state. Expected: a hover tip
  stays open while its anchor is hovered, whatever the connection state.

**Summary**: With musterd down, a hovered group popover closes within 1–2 s while the timer tip in the same state stays open.
**Source**: review.cycle1.md — Browser Note 2.
**Change requested**: no — "outside the delta … Not a plan requirement and not a §6 violation."
**Suggested section**: Bugs.
**Pre-existing**: yes — the close on every connection status change is on `main`; this branch edits the same file but not that listener.

### A shown chord's action name is not checked by the compiler

- [ ] **A shown chord's action name is not checked by the compiler** — the label of a chord is
  looked up by an action name given as free text, so renaming an action in the shortcuts table
  would blank the rail menu's New group hint and the launch breadcrumb's chord with no build error;
  asked for the nine digit chords' shared action, it answers with the first one. Expected: the
  callers in code name an action the compiler checks, and only the page's markup lookup takes free
  text.

**Summary**: `chordLabel` takes any string and returns an empty label for an unknown action, so a renamed action blanks its labels silently.
**Source**: review.cycle1.md — Maintainability Note 1.
**Change requested**: no — a `[note]`; the reviewer records that the stated reason for the free-text parameter covers the page's markup filler only.
**Suggested section**: Tweaks.
**Pre-existing**: no — this branch added the label lookup.

## Retro: sweep-2026-12-13-b-4

56m28s from init to reconcile (timings: 22:19–23:15 UTC), then Final Validation (`--no-e2e`, 34
lines, 0 failed). 2 review cycles (cycle 1 needs-changes on two Majors, one correctness, one
browser; cycle 2 a delta, approved; the critic struck nothing either time), 1 fix wave (web-impl,
then render-tests), 5 gate runs, none red. Run unattended; no question was written. Findings ledger
classified (6 rows: 4 `impl`, 2 `test`). Nothing below is applied — the developer picks.

1. **A tester moved the shared branch with `git reset`, and its commit took my staged files with
   it.** The post-green web-tests pass committed without a pathspec (its first commit, 5384690f,
   held 11 record files I had staged for the doc-upkeep commit), then ran `git reset HEAD~2`
   (reflog: `c7caa579 HEAD@{2}: reset: moving to HEAD~2`), which took web-impl's log commit
   bc1ad6c3 off the branch tip until a second reset put it back. My own commit failed once with
   `cannot lock ref 'HEAD'`; nothing was lost, by the agent's own recovery. worker-rules § Git
   forbids both moves and says a hook refuses them; `.claude/hooks/pretool-guard.py`'s
   `BASH_DENY_AGENT` matches only `reset --hard`, and nothing checks a commit for a pathspec. My
   part: I staged in one command and committed in the next while that agent was live.
   Proposal: mechanise in `.claude/hooks/pretool-guard.py` § `BASH_DENY_AGENT` — refuse an agent's
   `git reset` in every form but unstaging named paths (`git reset -- <path>`), and refuse an
   agent's `git commit` that carries no ` -- <path>` or carries `-a`, each with a case in the
   hook's test. No prose added; worker-rules § Git keeps its line (its reader acts before the hook).

2. **A pin that could not fail reached review, the third time this class has.** The plan's
   re-enter pin (`web/render/usage.spec.ts`) waited for the panel under the default 15 s, so a
   panel closed and reopened after 350 ms passed it (correctness Major 1, cycle 1 — ledger #1,
   `cause=test earliest=agent-exit`). kb:lesson/rehomed-guard-claim-shown-red-first was in
   render-tests' pack; my Proof called the pin "green today by design" and asked for no red run,
   though the guard it pins existed on `main` and could have been removed in a throwaway copy at
   authoring. Cost: wave 2 (render-tests 2m09s and its gate); the cycle itself was also owed to the
   browser Major.
   Proposal: mechanise in `.claude/skills/orchestrate/scripts/log-check.py` — a tester's log whose
   Tests table marks a row as a pin must carry a `shown red:` line for it naming the source line
   removed and the assertion that failed; the hand-back blocks without one. With a case in
   `log_check_test.py`. No prose added.

3. **The impact report did not list two documents that cite the deleted module by path.**
   `impact.md` § Documents names the six records `kb for` returns; `docs/conventions.md:147` and
   the Context of `docs/adr/process-extraction-moves-every-copy.md:17` cite the module in
   backticks, which the dead-reference check fails once the file is gone. web-impl's hand-back
   blocked on both, in files it may not write (a second stop, 206 s), and I reworded both in the
   Records step — one inside an accepted ADR (correctness Note 3, cycle 1), a call the plan never
   put in front of anyone.
   Proposal: mechanise in `.claude/skills/plan-work/scripts/plan-impact.py` — for each file the
   plan changes, also list every document the reference scan reads that cites its path, under
   "Documents that describe the changed files", so the plan's Records section assigns them before
   anyone is spawned. With a case in `plan_impact_test.py`. No prose added.

Not proposing: the lost spaces in the empty lines (browser Major 1, ledger #2) — the pipeline
working: review-browser measured it, and the guard now reads the rendered text. The `[e2e-specs]`
tag on a render spec (ledger #3) — `next` proposed a wave for an agent that may not write that
file; I routed it to render-tests at no cost, first sighting. The Proof's "measured" note-marker
step came back unmeasured (no fixture moves that card) — my instruction asked for what the harness
cannot do; the owner's refresh is proven through the group popover. The three maintainability
Minors (ledger #4–6) rode the wave the Majors already forced. The render guide sits at 399 of its
400 words, so it does not name the new six-line module.

## Decisions (the developer, 2026-12-14)

1. filed: TODO.md § Tweaks, "A group popover closes by itself while musterd is unreachable"
2. filed: TODO.md § Tweaks, "A shortcut label for an unknown action is silently blank"
3. Retro 1 (agents never git reset or commit catch-all) — yes — applied as a pipeline change on main (docs(pipeline): retro proposals from sweep-2026-12-13-b).
4. Retro 2 (a pin shows it once failed) — yes — applied as a pipeline change on main (docs(pipeline): retro proposals from sweep-2026-12-13-b).
5. Retro 3 (impact report lists documents citing a changed path) — yes — applied as a pipeline change on main (docs(pipeline): retro proposals from sweep-2026-12-13-b).
