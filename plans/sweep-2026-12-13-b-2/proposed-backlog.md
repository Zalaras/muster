# Proposed backlog: sweep-2026-12-13-b-2

Proposed, not filed: the developer files what they want into `TODO.md` at `/land --sweep`.

### Ignore in the Claude restart panel can't be reached from the keyboard

- [ ] **Ignore in the Claude restart panel can't be reached from the keyboard** — the panel opens
  with focus on Restart…, and Tab or Shift+Tab closes it, so Ignore is reachable by pointer only.
  Before this sweep Shift+Tab moved to Ignore with the panel open. Expected: both of the panel's
  buttons can be reached and pressed from the keyboard.

**Summary**: The panel now closes on any Tab (the e3 Q2 answer); Shift+Tab used to reach Ignore, so Ignore is pointer-only.
**Source**: plan.md § Findings e3 ("Consequence of Q2 the research did not state"); review.cycle1.md — Correctness Note 2.
**Change requested**: no — "The plan sends this to the developer through the proposed backlog." It follows from the developer's own answer; whether to keep it is theirs.
**Suggested section**: Bugs.
**Pre-existing**: no — introduced by this batch, as answered. The existing "Ignore from the keyboard" E2E calls `.focus()` on the button, so it does not see it.

### Group Ungroup has two outcome paths

- [ ] **Group Ungroup has two outcome paths** — ungrouping from a group's header menu and choosing
  Ungroup in the Delete group dialog send the same request, but only the dialog reports a partial
  result in the action-error line; the menu drops it. Expected: one outcome path for a group delete,
  whichever control sent it.

**Summary**: `features/groups.ts` `ungroupGroup` settles with its own copy of actions' outcome rule and drops the batch result; the delete dialog goes through actions' batch path.
**Source**: review.cycle1.md — Maintainability Note 6.
**Change requested**: no — "For the run to propose."
**Suggested section**: Tweaks.
**Pre-existing**: partly — the menu path is on `main`; the dialog's path moved onto actions' batch entry on this branch, which is what makes them two.

### The note panel closes on an outside click by its own code

- [ ] **The note panel closes on an outside click by its own code** — the anchored note panel
  places itself and handles its own outside click instead of going through the popover every other
  anchored panel uses. Expected: one owner for placing and dismissing an anchored panel.

**Summary**: `features/notes.ts` runs its own outside-pointerdown close and placement beside `render/popover.ts`.
**Source**: review.cycle1.md — Maintainability Note 7.
**Change requested**: no — "outside the delta, for the run to propose".
**Suggested section**: Tweaks.
**Pre-existing**: yes — this branch does not touch `features/notes.ts`.

### The restart confirm is wired in its controller, the other five in their builders

- [ ] **The restart confirm is wired in its controller, the other five in their builders** — five
  confirm dialogs reach the shared confirm wiring from their `render/` builder; the restart-sessions
  confirm reaches it from its controller. Expected: every confirm dialog is wired at the same layer.

**Summary**: `features/restart.ts` calls `wireConfirmDialog` itself; `render/restartdialog.ts` only renders, unlike `render/update.ts` and `render/groupdialogs.ts`.
**Source**: review.cycle1.md — Maintainability Note 2.
**Change requested**: no — the note asked only that the doc delta be worded to match (done, 9ddd386d).
**Suggested section**: Tweaks.
**Pre-existing**: partly — restart wired its own Cancel and Confirm before this branch too; the owner it now calls is new.

### Two comments name confirm code that moved

- [ ] **Two comments name confirm code that moved** — a comment in the issue dialog's controller
  says its close method mirrors one in the confirm builder that no longer exists, and the header of
  actions' copy module describes only the single-session Stop/Remove text though it now also holds
  the batch copy and the partial-result phrase. Expected: both say what is true now.

**Summary**: `features/issue.ts:47-48` cites `render/confirm.ts`'s `closeAll` (gone); `features/actionscopy.ts:1-5` header predates the batch copy's move.
**Source**: review.cycle1.md — Maintainability Note 3.
**Change requested**: no — "That is comment truth, review-work's part"; review-work raised neither as an issue.
**Suggested section**: Tweaks.
**Pre-existing**: no — both became untrue on this branch; `features/issue.ts` itself is untouched.

### The masthead runs off-screen below about 1140px

- [ ] **The masthead runs off-screen below about 1140px** — at window widths of 1138px or less the
  masthead does not shrink and the Claude version readout's right edge sits past the window.
  Expected: the masthead fits the window, or says which of its parts give way first.

**Summary**: Measured at 1100 and 1000px wide in Focus and Tiles: the readout's right edge is at 1138px.
**Source**: review.cycle1.md — Browser Note 2.
**Change requested**: no — "a masthead layout matter, not this diff".
**Suggested section**: Bugs.
**Pre-existing**: yes.

### A disabled card-menu item looks enabled

- [ ] **A disabled card-menu item looks enabled** — a disabled item in a card menu (Stop… while its
  session is busy, any item while the daemon is down) is drawn like an enabled one. Expected: a
  disabled menu item reads as disabled.

**Summary**: A disabled `Stop…` computes opacity 1 and pointer-events auto; only the `disabled` attribute blocks it.
**Source**: review.cycle1.md — Browser Note 3.
**Change requested**: no — "the existing menu styling, which this diff does not change".
**Suggested section**: Tweaks.
**Pre-existing**: yes.

### The plain-shell directory test fails now and then

- [ ] **The plain-shell directory test fails now and then** — the E2E test "the shell runs in the
  session's own directory" sometimes types `pwd` before the shell is ready and reads a garbled
  prompt. Expected: it waits for the prompt, and passes a ten-run soak.

**Summary**: `e2e/plain-shell.spec.ts:128` red once in a 19-file scoped run here, 21/21 alone and green on the rerun; the same on sweep-2026-12-13-1 earlier the same day.
**Source**: review.cycle1.md — Correctness Note 1; gate log `31-e2e.log` (cycle 1).
**Change requested**: no — "not a regression from this plan".
**Suggested section**: Tooling.
**Pre-existing**: yes — this branch touches no shell or terminal code.

### The restart panel's content-change test restates the placement rule

- [ ] **The restart panel's content-change test restates the placement rule** — the render test
  that checks the panel is placed again after its content changes computes the expected position
  with its own copy of the gap and clamp numbers, measured against the readout box and not the
  button the panel is anchored to. Expected: the test asks where the panel should be without
  carrying a second copy of the rule.

**Summary**: `web/render/restart.spec.ts` "a content change while the panel is open…" hard-codes the 4px gap and 8px clamp from `render/anchored.ts`.
**Source**: review.md (cycle 2) — Correctness Note 2; the same test file's text-walk locator, review.cycle1.md — Correctness Note 5.
**Change requested**: no — "It is not a defect today."
**Suggested section**: Tooling.
**Pre-existing**: no — written on this branch.

### The TypeScript duplicate check does not run

- [ ] **The TypeScript duplicate check does not run** — the size warnings skip the TypeScript
  test-duplication check because its tool is not installed in the worktree or in the primary
  checkout. Expected: the check runs wherever the gates run, or the gate says plainly that it is off.

**Summary**: `size-warn.sh` prints "node or web/node_modules/.bin/jscpd missing — TypeScript dupl skipped"; the binary is absent in both trees.
**Source**: review.cycle1.md — Maintainability Note 4; gate log `21-size.log`.
**Change requested**: no.
**Suggested section**: Tooling.
**Pre-existing**: yes.

## Retro: sweep-2026-12-13-b-2

94m44s from init to reconcile (timings: 18:52–20:27 UTC), then Final Validation (`--full-e2e`, 36
lines, 0 failed; the full sweep 626 passed). 2 review cycles (cycle 1 needs-changes on one browser
Major; cycle 2 a delta, approved; the critic struck nothing either time), 1 fix wave pair (web-impl,
then render-tests ∥ web-tests) and 1 Minor wave, 6 gate runs (one red on the `plain-shell` flake,
rerun green). Run unattended; no question was written. Findings ledger classified (3 of 6 `plan`).
Nothing below is applied — the developer picks.

1. **An option reached the developer as a flag name, with what it does on this panel unmeasured.**
   `research/e3.md` Q2 recommended "`closeOnTab: true` and drop the focus-out copy (a behaviour
   narrowing worth a yes/no)". It did not say that the owner closes on *any* Tab, that the panel
   holds two buttons, or where focus goes once the panel (appended at the end of the page) is gone.
   Both followed from `render/popover.ts:79` and `web/index.html:275`. Cost: review cycle 1's one
   Major (browser Major 1, Shift+Tab types into the live Claude pane — ledger #3, `cause=plan
   earliest=plan-stop`), so the whole second cycle: fix waves 19:35–19:45, gates, review attempt 2
   15m35s; and a keyboard regression landed as answered (Ignore is pointer-only), now the first
   entry above. I saw the Ignore half while planning and carried on with the answer as given,
   recording it in the plan's Findings; I did not see the focus half.
   Proposal: add `.claude/skills/plan-work/standing-cases.tsv` row —
   `ui	keys	Each key that closes or leaves it (Tab, Shift+Tab, Escape, Enter): where focus lands after, and whether every control inside it can still be reached from the keyboard`
   — with its case in the plan-proof test. (standing-cases.tsv: 313 → ~345 words.) Its reach is
   `/plan-work` plans only: `/fix-batch` § 1's small-shape plan prints no standing cases, and the
   sentence that would reach the `/fix` § 2 researcher ("a Question's option says what the user
   sees under it, measured") needs the control/treatment probe this batch did not run.
   **Change requested:** yes.

2. **doc-reconcile finished without its log and nothing stopped it.** Its report came back
   `reconciled` with both commits (e06ab11a, a5327deb), but `plans/<plan>/doc-reconcile.md` did not
   exist, so `orch-state.py next` read "doc-reconcile: not run". I resumed the agent to write it
   (06547728; 2m35s of agent time plus the round trip). The same run's `hook_blocks` show the
   hand-back hook catching exactly this for render-tests (18:54) and web-impl (19:01) — each had
   chained its log write into a compound git command the guard refused — and the fix-wave web-impl
   and the critic lost a first write the same way. `log-check.py`'s `ROLES` covers the six
   impl and test roles and not doc-reconcile.
   Proposal: mechanise in `.claude/skills/orchestrate/scripts/log-check.py` — add
   `"doc-reconcile": ("doc-reconcile.md", ["docs/features", "docs/protocol.md", "docs/diagrams"])`
   to `ROLES`, with a case in `log_check_test.py`. (Prose delta 0 words.) **Change requested:** yes.

3. **I silenced plan-lint's shared-criterion note without doing what it asks.** The plan's edge
   case 3 (a render tick re-places the open panel) was written `→ E1 (shared with edge case 5)`.
   The note says to re-read the criterion against each case first; E1's keyboard journey ticks a
   bystander's gauge and never changes the panel's content, so `Popover.reposition()` ran in no
   test (code Minor 1, cycle 1 — ledger #2, `cause=plan earliest=plan-stop`). It rode a wave the
   Major already needed, so it cost a render-tests pass (6m39s), not a cycle. The new test was
   then checked by mutation: a no-op `reposition` fails it (`Expected: 8, Received: 33.5`).
   Proposal: none that a check can carry — the parenthesis is the attestation and the lint cannot
   read a spec. An episode at most: `docs/lessons/shared-criterion-note-silenced-unread.md` roles
   `[retro]`. **Change requested:** no.

Not proposing:
- The research's e2 Proof said the render harness cannot drop `/ws`; `web/render/helpers/restart.ts`
  exports `dropDaemon` and the R6 test uses it. Caught while planning (plan.md § Findings e2), the
  Proof moved to the render level, no cost beyond the read. One research file, one wrong absence
  claim; worker-rules § Evidence already asks for the grep.
- My Out-of-scope line kept the batch Stop/Remove copy in groups' file; maintainability Minor 1
  moved it (REQ-7 amended, 3e0d693b). The reviewer's rule (an extraction moves every copy) is
  already in every role that writes code; the carve-out was mine.
- My doc-delta seed said restart reaches the confirm owner "through their `render/` builders"
  (code Major 1, `[orchestrator]`); corrected before the merge commit. One-off wording.
- `plan-impact.py` is not executable (first call `permission denied`): already proposal 3 of
  `plans/sweep-2026-12-13-b-1/proposed-backlog.md`, same sweep, not yet picked.
- Two state stumbles of mine: `git add review*.md` after `close-cycle` staged the archives but not
  the renamed-away files (one extra commit, 4c175839), and `done review` wants `--next` on the
  small track. One-off.
- The `plain-shell` flake and the missing TypeScript duplicate check are backlog entries above, not
  pipeline rules.

## Decisions (the developer, 2026-12-14)

1. filed: TODO.md § Tweaks, "Ignore in the Claude restart panel can't be reached from the keyboard"
2. filed: TODO.md § Tweaks, "Ungroup settles its outcome on its own"
3. filed: TODO.md § Tweaks, "The note panel closes on outside clicks by its own code"
4. filed: TODO.md § Tweaks, "The restart confirm is wired unlike the other confirms"
5. filed: TODO.md § Tweaks, "Two comments name confirm code that moved"; and filed: TODO.md § Tooling and docs, "The comment pass misses stale comments in touched files"
6. filed: TODO.md § Bugs, "The masthead runs off-screen on narrower windows"
7. filed: TODO.md § Bugs, "A disabled card-menu item looks enabled"
8. filed: TODO.md § Bugs, "The plain-shell directory E2E test fails now and then"
9. filed: TODO.md § Tweaks, "A restart-panel test restates the placement numbers"
10. The TypeScript duplicate check does not run — not filed: taken into the boundary-checks plan.
11. Retro 1 (standing case for keys that close a panel) — yes — applied as a pipeline change on main (docs(pipeline): retro proposals from sweep-2026-12-13-b).
12. Retro 2 (doc-reconcile without its log) — yes — applied as a pipeline change on main (docs(pipeline): retro proposals from sweep-2026-12-13-b).
13. Retro 3 (lesson: plan-lint note silenced unread) — yes — applied as a pipeline change on main (docs(pipeline): retro proposals from sweep-2026-12-13-b).
