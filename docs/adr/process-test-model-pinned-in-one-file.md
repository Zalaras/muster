---
id: process-test-model-pinned-in-one-file
type: decision
status: accepted
date: 2026-12-08
summary: The cheap model every real claude launch in tests uses is written once, in testmodel.json; code, tests and docs read it, and a lint refuses a written-out id.
features: [canary]
tags: [testing, pipeline, user-decision]
files: [internal/claudecode/claudecodetest/testmodel.json, internal/claudecode/claudecodetest/modelshapes.json, internal/claudecode/claudecodetest/testmodel.go, web/testdata/models.ts, scripts/check-model-literals.sh, scripts/model-literals-allow.txt, test/rig/newprobe.sh, Makefile]
tests: []
refs: [kb:fact/effort-levels-per-model, kb:fact/status-line-effort-key]
supersedes: []
---
**Context.** Claude Haiku 4.5's dated id was written out in 134 files. The CLAUDE.md hard rule,
the skills, the canary, the probe rig, every synthesised payload and the render fixtures all
had their own copy, and the display name and the 200000 context window were copied next to it.
No decision chose this: the literal came in with the first harness commit and spread by
copying, so moving to Haiku 5.5 meant sorting 134 files by hand.

**Decision.** One file holds the pinned test model: its id, display name and context window
(`internal/claudecode/claudecodetest/testmodel.json`). Readers:
- Go: `claudecodetest.TestModel`.
- Web tests: `web/testdata/models.ts`.
- Shell: `make test-model` and the probe's `$PROBE_MODEL`.
- Docs name the role and that command, never the id.

Tests that need a model's measured shape rather than "the cheap model" use named samples in
`modelshapes.json`, which do not move on a bump:
- `NoEffortModel`: a model with no effort key, per kb:fact/effort-levels-per-model.
- `LongModelID`: a real id long enough to prove the header never clips it.

`make check` runs `check-model-literals`. It fails on a written-out Haiku id or display name
anywhere except the two files, history and measured records, generated fixtures, and a short
allowlist where each entry gives its reason. A bump follows docs/runbooks/bump-test-model.md.

**Consequences.** A bump is one edit, a fixture regeneration and a forced canary. A history
record keeps the model it was measured on. The lint matches the Haiku family only. If the
pinned model ever leaves that family, its pattern changes with it.
