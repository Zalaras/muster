---
id: canary-no-effort-run-launches-the-no-effort-sample
type: decision
status: accepted
date: 2026-12-08
summary: Canary run U launches the no-effort model sample and never prompts it, guarding the absent effort key at zero tokens now that the test model posts effort.
features: [canary]
tags: [claude-code-format, testing, user-decision]
files: [test/canary/harness_effort_test.go, test/canary/effort_test.go, test/canary/canary_test.go, internal/claudecode/claudecodetest/modelshapes.json]
tests: [TestEffortKeyAbsentOnNoEffortModel, TestStatusLineFields]
refs: [kb:fact/status-line-effort-key, kb:fact/haiku-5-5-posts-effort-by-default, kb:adr/canary-effort-run-launches-sonnet-and-sends-no-prompt, kb:adr/process-test-model-pinned-in-one-file]
supersedes: []
---
**Context.** The status line carries `effort.level` only on a model that supports effort
(kb:fact/status-line-effort-key). The canary guarded the absent half on its Haiku runs, because
Haiku 4.5 has no effort. Moving the test model to Haiku 5.5 turned that check red: Haiku 5.5
posts `medium` by default (kb:fact/haiku-5-5-posts-effort-by-default). No canary run launched a
model without effort any more, so the absent half had no live guard.

**Decision.**
- `TestStatusLineFields` now requires `effort.level` on every status post of the test model.
- New run U launches `claudecodetest.NoEffortModel` (the measured no-effort sample in
  `modelshapes.json`) in an interactive session that is never sent a prompt. The status line
  posts before any prompt, so the check costs zero tokens, as in run T.
- `TestEffortKeyAbsentOnNoEffortModel` requires that none of run U's posts carry the key, and
  that it posted neither `UserPromptSubmit` nor `Stop`.

Chosen by the developer over flipping the check alone, which would have left the absent half
only as a frozen measurement.

**Consequences.** Run U adds one interactive launch and no tokens. If the no-effort sample is
retired or gains effort, run U goes red. The sample then changes in `modelshapes.json`, citing
the fact that measured the replacement.
