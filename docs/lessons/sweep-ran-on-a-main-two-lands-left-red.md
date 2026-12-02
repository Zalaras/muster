---
id: sweep-ran-on-a-main-two-lands-left-red
type: lesson
status: active
date: 2026-12-02
summary: Two plans each green on its own branch left main's Go suite red once both had landed; the next sweep's batch reached an approved fix it could not complete.
features: []
tags: [pipeline]
roles: [retro]
files: [scripts/sweep.py, .claude/skills/land/SKILL.md, .claude/skills/fix-batch/SKILL.md]
tests: []
refs: [plan:sweep-2026-12-01-1, plans/sweep-2026-12-01-1/batch-result.json, plans/sweep-2026-12-01-1/review.cycle1.md]
---
**What happened.** `7d3d2e42` (cli) added a guard test that scans `internal/server` for mounted routes and fails on one with no CLI command or left-out reason. `29670ecb` (terminal) added three routes. Each branch passed its own Final Validation; neither had the other's half. `/land` squash-merges and pushes without running a suite on the merged tree, so `main` went red in `go test ./internal/cli/` and stayed red. `/fix` then started sweep-2026-12-01 from that `main`. Batch 1's cycle gate scopes the Go suite to the packages the change reaches (`./cmd/musterd`), so it was green; the tester's own `make test` saw the red sixteen minutes in, and it became binding only at Final Validation, after review had approved.

**Cost.** The batch ran its whole length — red test, fix, tester pass, gates, review, a full race suite — and ended `failed` with a question about a feature it never touched. Nothing landed overnight. The developer gave the repair to the batch (three left-out reasons in `internal/cli/routes.go`); the resume took 22 minutes — a three-line fix wave, gates, a delta re-review, Final Validation — and completed.

**Lesson.** A red `main` is cheapest to find before anything branches from it. Two checks would each have caught this, and neither is a sentence: `/land` running `make test` on `main` after the squash and before the push, and `scripts/sweep.py start` (and `resume`) running it before the first worktree is made, refusing on red. Until one exists, a batch that sees a failure outside its diff proves it is `main`'s (`git diff main HEAD -- <pkg>` empty), carries on with everything the failure cannot change, and writes the question — which is what this batch did.

**Episode.** No pack carries this; it is the evidence for the two checks (kb:adr/process-retro-sink-rule).
