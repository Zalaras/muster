# The capture-3.jsonl loss, 2026-12-08

On 2026-12-08 a probe script written in a Claude session emptied
`test/rig/captures/capture-3.jsonl` in the primary checkout before starting a probe on rig
instance 3. The capture server appends, so nothing called for it. The file was the raw,
local-only evidence that the fact records listed below point at.

## What was lost

- The file was 6,336,960 bytes and 2,623 lines on 2026-11-17, by an `ls -l` and a `wc -l`
  in that day's session transcript, before that day's `--add-dir` probe added to it.
- It held the probes of 2026-11-12 and 2026-11-17 for certain. Whether it still held lines
  from the older probes the facts cite (2026-08-20 to 2026-10-15) is not known.
- There was no copy. The captures folder is gitignored, Time Machine has no destination, no
  local snapshot existed, Documents is not in iCloud, and every worktree that had been given
  a copy of the folder had been removed.

The facts themselves are unchanged: each states what was measured and quotes what it needed.
What is gone is the means to re-read the raw posts behind them.

## What survives

In `test/rig/captures/capture-3-recovered-2026-12-08/`, local like every capture:

- every command that read the file and the output it printed, word for word, from the
  Claude Code transcripts that still exist (2026-11-12 onward): 48 calls;
- the 334 JSON lines among those outputs, each with the `jq` filter that produced it;
- Claude Code's own transcripts of the sessions probed on 2026-11-12 and 2026-11-19.

Never touched: `capture-3-state-2026-10-12.jsonl`, its `b` and `c` siblings,
`capture-3-usageprobe.log` and `capture-3b.log`, and every other instance's capture.

`capture-3.jsonl` itself now holds only posts from 2026-12-08 on.

## Fact records that cite the lost file

Each carries a one-line pointer to this page, except three already at their word budget
(`add-dir-flag-asks-trust-at-startup`, `effort-levels-per-model`,
`teammate-reinvocation-reuses-closed-prompt-id`).

- `kb:fact/add-dir-flag-asks-trust-at-startup`
- `kb:fact/bang-command-turn-has-no-prompt-submit`
- `kb:fact/bypass-acceptance-blocks-startup`
- `kb:fact/bypass-permission-mode-on-wire`
- `kb:fact/clear-mints-new-session-id`
- `kb:fact/command-hook-session-title-holds`
- `kb:fact/cwd-changed-hook`
- `kb:fact/cwd-follows-claude-mid-session`
- `kb:fact/effort-changes-mid-session`
- `kb:fact/effort-default-saved-per-model`
- `kb:fact/effort-flag-values`
- `kb:fact/effort-levels-per-model`
- `kb:fact/enter-worktree-moves-project-dir`
- `kb:fact/hook-output-sets-session-title`
- `kb:fact/hook-payload-fields`
- `kb:fact/model-catalog-precheck-zero-token`
- `kb:fact/model-switch-hooks`
- `kb:fact/permission-mode-no-flag-follows-configured-default`
- `kb:fact/permission-mode-presence-split`
- `kb:fact/prompt-cache-status-shape`
- `kb:fact/resume-does-not-restore-effort`
- `kb:fact/resume-restores-model-and-mode-except-plan`
- `kb:fact/resume-with-plan-flag-keeps-plan`
- `kb:fact/running-session-version-sources`
- `kb:fact/send-now-mid-stream-stops-under-fresh-prompt-id`
- `kb:fact/session-name-survives-clear-compact-resume`
- `kb:fact/session-name-uniqueness-flagged`
- `kb:fact/session-registry-names-running-sessions`
- `kb:fact/slash-rename-immediate-no-hook`
- `kb:fact/status-line-effort-key`
- `kb:fact/subagent-token-usage-attribution`
- `kb:fact/teammate-reinvocation-reuses-closed-prompt-id`
- `kb:fact/transcript-dir-encoding`
- `kb:fact/transcript-session-lines`
- `kb:fact/unknown-model-fails-first-turn`
- `kb:fact/worktree-create-hook-owns-path`
- `kb:fact/worktree-flag-defaults`
