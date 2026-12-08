---
id: bump-test-model
type: runbook
status: active
date: 2026-12-08
summary: How to move the pinned test model to a new model: one JSON edit, regenerate the render fixtures, a forced canary, then record what it measured.
features: [canary]
tags: [testing, claude-code-format]
files: [internal/claudecode/claudecodetest/testmodel.json, internal/claudecode/claudecodetest/modelshapes.json, scripts/check-model-literals.sh]
tests: []
refs: [kb:adr/process-test-model-pinned-in-one-file]
---

The pinned test model is the cheap model every real `claude` launch in tests, the canary and
probes passes as `--model`, and the default model of every synthesised payload
(kb:adr/process-test-model-pinned-in-one-file).

## Bump

1. **Edit `internal/claudecode/claudecodetest/testmodel.json`.** Set the exact id Claude Code
   accepts as `--model`, the display name its status line reports (`model.display_name`) and
   its context window (`context_window.context_window_size`). Take the last two from a real
   status line, such as a probe's capture. Never take them from the docs.
2. **`make gen-render-fixtures`.** The fixtures carry the model through the daemon. Never
   hand-edit them.
3. **`MUSTER_CANARY_FORCE=1 make canary`.** The canary skips on an unchanged Claude Code
   install, so force it. If it is red, follow the red ritual in `docs/claude-code-versions.md`.
   A model change can turn an assertion about the old model's behaviour red, such as whether
   the model posts an effort key. Record what changed as a fact; never guess past it.
4. **`make check`.** `check-model-literals` fails on any id or display name written out since.
5. **Record.** Write new behaviour the canary or a probe measured on the new model as a fact
   record. Facts measured on the old model keep its id.

## What does not move

- `modelshapes.json`: `noEffort` is a model measured with no effort key and `longId` is the
  long id the header-fit tests need. Change one only when its role changes, such as when no
  current model lacks effort, and cite the fact that says so.
- History: `plans/`, `spikes/`, `docs/history/`, `docs/facts/`, `docs/adr/`, `docs/lessons/`.
- The `tools/runs` price table, which keys real ids by family. A new family needs a price row,
  separately.

## Outside the Haiku family

`check-model-literals.sh` matches Haiku ids and display names. A test model from another
family needs its pattern widened in the same change.
