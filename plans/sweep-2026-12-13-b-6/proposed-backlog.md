# Proposed backlog: sweep-2026-12-13-b-6

Proposed, not filed: the developer files what they want into `TODO.md` at `/land --sweep`.

### A session launched at the filesystem root now gets its docs served

- [ ] **A session launched at the filesystem root now gets its docs served** — for a session
  whose directory is `/`, the docs reader used to list markdown files and then refuse to open any
  of them; it now opens them. Expected: the developer confirms this is the wanted rule for a
  root-launched session, or says the reader should serve nothing there.

**Summary**: The reader's serving check now treats `/` like any other directory; before this batch a reader directory of `/` served nothing.
**Source**: review.md (cycle 1) — Correctness Note 4; plan.md § Findings e10 and Edge Case 5.
**Change requested**: no — "This is for the developer at `/land`." The developer's answer chose `Under(dir, p) && p != dir` for "zero behaviour drift"; this is the one input where that rule and the old string prefix differ, as the research measured (`dir=/ path=/x … confine-prefix=false`).
**Suggested section**: Tweaks.
**Pre-existing**: no — this branch changed `internal/reader/reader.go` `Confine`.

### The runs page keeps its own copy of Claude Code's transcript folder naming

- [ ] **The runs page keeps its own copy of Claude Code's transcript folder naming** — the
  `make runs` dev tool works out where Claude Code files a directory's transcripts with its own
  copy of the folder-name rule and of the symlink resolve, beside the adapter's. Expected: the
  developer decides whether the dev tool asks the adapter and the path owner, or stays standalone
  on purpose.

**Summary**: `tools/runs/tokens.go` `projectDir` re-implements the transcript folder encoding and resolve-else-keep that `claudecode.TranscriptPath` and `pathutil.Resolve` own.
**Source**: review.md (cycle 1) — Maintainability Note 2; plan.md § Out of scope.
**Change requested**: no — "this looks like a deliberate standalone tool, not a missed copy. It is named here so the run can decide whether that holds."
**Suggested section**: Tweaks.
**Pre-existing**: yes — this branch does not touch `tools/runs`; `tools/CLAUDE.md` places it outside the `internal/claudecode` boundary.

## Retro: sweep-2026-12-13-b-6

31m38s from init to the Minor wave (timings: 00:15–00:47 UTC), about 8 minutes of plan writing
before it (main's last commit 02:07:59 +0200, the approved plan 02:15:50), then reconcile and
Final Validation (`--no-e2e`, 37 lines, 0 failed). 1 review cycle (approved by both parts; the
critic struck nothing), no fix wave, 1 Minor wave (1m55s), 4 gate runs (cycle 764 s green; wave 1
134 s green; the sweep started at approval, 585 s, red only on the diagram line doc-reconcile had
not yet answered; Final Validation 30 s green). Run unattended; no question was written. Findings
ledger classified (2 rows, both `impl`). Nothing below is applied — the developer picks.

1. **The answer recorded for e10 names a rule and a goal that disagree on one input.** The
   research offered `Under(dir, p) && p != dir` for `Confine` as "zero drift in the security
   path", one sentence after saying a reader directory of `/` "would start matching", and its own
   table holds the row (`dir=/ path=/x … confine-prefix=false`). The answer took both: the
   expression and "zero behaviour drift". The batch could not have both for `/`, followed the
   named expression, and wrote the residue into the plan (§ Findings e10, Edge Case 5), the review
   (Correctness Note 4) and `proposed-backlog.md` entry 1 rather than stopping a whole batch on a
   root-launched session. No time was lost; the cost is a serving rule that moved on one input
   with the developer told afterwards instead of asked before.
   Proposal: lesson `docs/lessons/no-drift-option-still-differed-on-a-measured-row.md`
   `roles: [retro]` — "An option put to the developer as 'no behaviour change' is put with every
   measured row on which it still differs from today; e10's research table held the row and the
   stop's summary did not carry it." No check can read a research file's prose for this.

2. **A true sentence left a diagram to make room under a hard word cap.**
   `docs/diagrams/daemon-components.md` stood at 295 prose words on `main`; `kb.yaml`
   `budgets.body_words: 300` fails `kb check` above that, so doc-reconcile, adding one clause for
   `internal/pathutil`, deleted "Nothing in the daemon imports `internal/triage`." (eb391acd,
   `doc-reconcile.md` § Diagrams) and the record is at 295 again. The sentence is still true.
   Every new package costs this diagram an old sentence from here on; batch 1 of this sweep
   edited the same record.
   Proposal (for the developer — `kb.yaml` is outside what a retro may edit): let a diagram
   record's `body_words` warn rather than fail, as the size linters do
   (kb:adr/process-size-linters-warn-never-fail), or give diagram records their own larger
   budget; and restore the sentence. No prose added.

3. **The implementer's file and the reviewer's file disagree on which size warnings need a
   reason.** `.claude/agents/daemon-impl.md:77` asks for a reason on a warning "you trip on
   purpose"; `.claude/agents/review-maintainability.md:82-84` makes any hit "on a touched file"
   with no reason a Minor. `cmd/musterd/main.go` and `internal/server/renderfix.go` were over on
   `main`, each got shorter here, and the missing reasons were maintainability Minor 2 (ledger #2,
   `cause=impl earliest=agent-exit`) — half of a 1m55s wave plus its 134 s gate. Any batch that
   touches a file already over a threshold pays this again.
   Proposal: mechanise in `.claude/skills/orchestrate/scripts/handback-checks.py` — for an impl
   role, a `size-warn.sh --changed` hit on a file the role changed, with no `Size:` line naming
   that file in the log's `## Decisions`, blocks once and prints the hit; with a case in
   `handback_checks_test.py`. Then amend `daemon-impl.md:77` and its twin in `web-impl.md` to
   "a size warning on a file you touched … gets its reason" (net 0 words). No prose added.

Not proposing: maintainability Minor 1 (ledger #1, `cause=impl earliest=review`) — the plan gave
`Elsewhere`'s last line as `!pathutil.Under(launchDir, claudeDir)` and the implementer kept the
old equality guard in front of it; one line, fixed in the same wave. The research's gaps, all
caught when the plan was written and at no wave's cost: e10's copy list missed three
resolve-else-keep sites and classed `cmd/musterd/main.go:222` as failing hard; its ownership
check matched an unrelated `HasPrefix(raw, "/")`; e14 gave two non-`_test.go` files to
daemon-tests, which the write guard refuses; and e10's Proof asked for a Go test of a package
that does not exist with a compile failure as its red — the class batch 5's retro finding 2
already proposes a `plan-lint.sh` NOTE for; here the red-first test was one behavioural row in
`TestElsewhere` and the owner's tests followed green. My plan predicted the five server test
files would still compile under the new `WriteTranscript` signature; they did not (callers used
its return value) — harmless, and it made the break louder. The hand-back hook blocked daemon-impl
once on that sanctioned test-file break (`hook_blocks`, 00:22:28: a `[….test]` typecheck line
attributed to `internal/server/actions.go:1`), one extra turn. Pack sizes — orchestrator 42,634
words, review-work 69,568 against the 30,000 budget: two Features and seven Touches for three
entries; no wave came of it.

## Decisions (the developer, 2026-12-14)

1. filed: TODO.md § Tweaks, "Decide whether the reader serves docs for a session at the filesystem root"
2. The runs page keeps its own copy of transcript folder naming — not doing: `tools/runs` is a standalone developer tool.
3. Retro 1 (lesson: no-drift option still differs on a measured row) — yes — applied as a pipeline change on main (docs(pipeline): retro proposals from sweep-2026-12-13-b).
4. Retro 2 (diagram word budget warns) — not doing: the hard cap is intended.
5. Retro 3 (impl must give a reason per size warning) — yes — applied as a pipeline change on main (docs(pipeline): retro proposals from sweep-2026-12-13-b).
