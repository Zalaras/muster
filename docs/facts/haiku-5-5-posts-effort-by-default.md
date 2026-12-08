---
id: haiku-5-5-posts-effort-by-default
type: fact
status: active
date: 2026-12-08
summary: Claude Haiku 5.5 (claude-haiku-5-5) supports effort; with no --effort its status line carries effort.level "medium" on every post, before any prompt.
features: [canary, usage]
tags: [claude-code-format]
files: [internal/claudecode/claudecodetest/testmodel.json]
tests: [TestStatusLineFields]
refs: [kb:fact/status-line-effort-key, kb:fact/effort-levels-per-model, kb:adr/canary-no-effort-run-launches-the-no-effort-sample]
verified: 2.1.339..canary
guard: TestStatusLineFields
---
Claude Haiku 5.5 supports effort, unlike Haiku 4.5 (kb:fact/effort-levels-per-model). A
session launched with `--model claude-haiku-5-5` and no `--effort` carries
`effort: {"level": "medium"}` on its status line.

**Measured.** `MUSTER_CANARY_FORCE=1 make canary`, 2026-12-08, 2.1.339, with the test model
moved to `claude-haiku-5-5`. `TestStatusLineFields` failed on its old check that no Haiku post
carries effort: `a Haiku status post carries effort map[level:medium]`. Every other canary test
passed on this model, including model recognition, resume, notifications and the 1h
prompt-cache TTL. A probe the same day, also 2.1.339, read 11 status posts of a Haiku 5.5
session. Each carried `model` `{"id": "claude-haiku-5-5", "display_name": "Haiku 5.5"}`,
`context_window_size` 1000000, `effort.level` `medium` and `thinking.enabled` true. These are
the values in `testmodel.json`. Captures: `test/rig/captures/handback-probe-2026-12-08b/`.

**Guard.** `TestStatusLineFields` requires `effort.level` on every status post of the test
model. Run U guards the absent half on a model without effort.
