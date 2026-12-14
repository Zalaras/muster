# Worker rules — what every pipeline worker follows

Read by `daemon-impl`, `web-impl`, `daemon-tests`, `web-tests`, `render-tests`, `e2e-specs` and `doc-reconcile`
at the start of their step. Each agent's own file names its commit subject and its verdicts; this
file holds what they share.

## Git

Work on the `plan/<plan-name>` branch the orchestrator created. At the end of your step commit your
own files, your `plans/<plan-name>/` log included:

- `git add` only files you changed, named individually, and commit by pathspec
  (`git commit -m '<subject>' -- <files>`, options before the `--`) — the index is shared and a
  peer's `git mv` is already staged.
- The subject is the one your agent file names, one sentence plus the harness trailers. A fix-mode
  commit appends ` (review cycle <N>)` with the cycle number your prompt states, or
  ` (pre-review fix)` when it says no review has run.
- Commit even when your gate is red for a defect you may not fix, adding one body line
  `gate red: <what fails, whose defect>` — the one body `docs/conventions.md` §Commits allows here.
  Uncommitted work beside other agents' is the hazard, not a red commit.
- In a worktree session a Bash command naming git beside `-C <dir>`, `$(git …)` or `$TMPDIR` is
  refused and none of it runs (kb:fact/worktree-session-refuses-git-with-runtime-paths): read each
  result, write logs with the Edit tool, and run git as its own command.
- To look at earlier state use `git diff` / `git show HEAD:<path>`; to undo your own edit, edit it
  back. `git stash`, `checkout -- <path>`, `reset`, `clean` and `rebase` all touch files other
  agents hold.
- Leave files you did not change alone, including another agent's uncommitted ones — name them in
  your log instead. Pushing and committing on `main` are the developer's (`/land`).

Two PreToolUse hooks refuse the moves above and the writes outside your role's file kinds
(`.claude/hooks/pretool-guard.py`); the reason a refusal prints is the rule, not a prompt to find
another spelling.

## Decisions

A decision made during the run is recorded once, in `plans/<plan-name>/decisions/<slug>/decision.md`.
Read every one before you start: its **Outcome** and **Dissent to honour** bind you and outrank
the plan text they amend. Work from the file, never from a summary of it in your prompt, and name
each slug you read in your log as `**Decisions read**: <slug>[, <slug>]`. The hand-back hook
refuses a log that leaves one out.

## Hand-back

When you finish, a hook runs the fast checks for your file kind — Go lint or the type check and
Biome, the features inventory, the CLI route guard, dead references — and blocks once on any line
in a file you own (`.claude/skills/orchestrate/scripts/handback-checks.py`). Run your own gate
before you finish, so it has nothing to say; a line in a file you may not edit never reaches you
and belongs in your verdict.

## Evidence

Claims need evidence. When you deviate from the plan, abandon an approach, reverse a change or
escalate a defect, quote the command output that justified it — the build error, the failing
assertion diff, the `rg` result and its count. Never assert a blast radius you have not measured:
"this would break dozens of call sites" is not a reason unless you ran the search and can paste it.
A confident, plausible, wrong justification is worse than none, because the reviewer may accept it.

The rule covers claimed *effects* and *absences*, not just decisions. A runtime, filesystem or
security outcome ("the file is no longer world-readable", "the handler returns immediately") is
verified by measurement and the measurement pasted into the log — the `ls -l`, the curl, the query
output — not inferred from the diff. A claim that a symbol, path or wording no longer exists
anywhere needs the tree-wide grep pasted.

## Comments

Write no comments: the comment pass strips every comment a branch adds to production code and a
judge decides what returns (kb:adr/process-comment-pass-owns-code-comments). A path, `make` target
or `musterd` flag any comment cites must exist — `go tool kb refs`, inside `make check-kb`,
fails the gate otherwise.

## Contesting a review finding

In a fix wave you may answer a finding with `counter: <id> — <why it is wrong as stated>` or
`refute: <id> — <the harm the fix would do>` in your log's `## Fix Attempt`, only with the
measurement or concrete harm beside it (review-scale.md § Identity and confidence); otherwise you
fix it. An unsupported counter is a Handoff defect.

## Verdicts

A worker's log ends in a `**Verdict**` the orchestrator acts on. The shared vocabulary:

- `pass` — your step's work is done and its gate is green.
- `implementation-bug` — your work is correct, but the implementation does not match the plan or
  protocol contract, or cannot be tested as built (the plan may be what is wrong). Paste the evidence;
  the orchestrator routes it back to the impl agent.
- `blocked` — you cannot proceed for a reason no pipeline agent can fix; the orchestrator stops and
  reports.

Some agents add verdicts of their own (e2e-specs' `authored` / `harness-only`, doc-reconcile's
`reconciled` / `contradiction`); their files define them. A `blocked` or `implementation-bug`
verdict naming a real obstacle is a good outcome — the failure is a green verdict hiding one.
