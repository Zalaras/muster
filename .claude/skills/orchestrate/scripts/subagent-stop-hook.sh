#!/usr/bin/env bash
# SubagentStop hook (.claude/settings.json): when a pipeline agent finishes, run comment-checks.py,
# log-check.py, handback-checks.py, criteria-check.py and decision-check.py for its role. Exit 2 blocks the finish and hands stderr back to the agent, which fixes and
# commits in the same run. Blocks at most once per stop: a payload with stop_hook_active true is
# the agent's retry and always passes, so a false positive costs one turn, never a stuck agent —
# gates.sh --gates is the backstop for impl code.
#
# Settings, not agent frontmatter. Measured on 2.1.282 with a Haiku probe agent: hooks in an agent
# definition's frontmatter (PreToolUse, Stop, SubagentStop) never fired, while a project-settings
# SubagentStop hook did, carrying agent_type; its exit 2 kept the agent running on the stderr
# instruction and the retry arrived with stop_hook_active true. (A kb:fact waits until the canary
# verifies 2.1.282: check-kb refuses a fact above internal/claudecode/observed_versions.txt.)
#
# Parse as JSON, top level only: the payload's background_tasks[] carries every running agent's own
# agent_type, and a greedy grep picked the last one, so a parallel sibling's role was checked and the
# wrong agent blocked (interface probe on 2.1.284, 2026-09-29, capture-3; kb:fact/background-tasks-field).
#
# The payload's cwd comes before CLAUDE_PROJECT_DIR: a session that entered a sibling worktree
# with EnterWorktree has its agents working there (kb:adr/process-session-enters-worktree-in-place),
# and the check must read that tree's diff, not the primary's.
in="$(cat)"
read -r active role cwd < <(printf '%s' "$in" | python3 -c 'import json,sys; d=json.load(sys.stdin); print(str(d.get("stop_hook_active") is True).lower(), d.get("agent_type") or "-", d.get("cwd") or "-")' 2>/dev/null)
[[ "$active" == true ]] && exit 0
case "$role" in daemon-impl|web-impl|daemon-tests|web-tests|render-tests|e2e-specs) ;; *) exit 0 ;; esac
root="${CLAUDE_PROJECT_DIR:-.}"
[[ "$cwd" != "-" && -d "$cwd" ]] && root="$(git -C "$cwd" rev-parse --show-toplevel 2>/dev/null || echo "$root")"
cd "$root" || exit 0
msg=""; fired=""
if ! out="$(python3 .claude/skills/orchestrate/scripts/comment-checks.py "$role" 2>&1)"; then
  fired="comments"
  msg="Finish blocked by the comment check for $role. Fix each line below, commit by pathspec, then finish:
$out"
fi
# The run log: a role's own files committed after its last log commit means the change is unrecorded
# (log-check.py says why). Both checks report in one block, since a retry always passes.
if ! out="$(python3 .claude/skills/orchestrate/scripts/log-check.py "$role" 2>&1)"; then
  fired="${fired:+$fired,}log"
  msg="${msg:+$msg

}Finish blocked by the run-log check for $role: $out"
fi
# The fast gate lines the role can fix itself, reported for its own files only (handback-checks.py
# says why). Node is pinned via .nvmrc and the linters live under GOPATH/bin, as in gates.sh.
if [[ -s "${NVM_DIR:-$HOME/.nvm}/nvm.sh" ]]; then
  # shellcheck disable=SC1091
  . "${NVM_DIR:-$HOME/.nvm}/nvm.sh" >/dev/null 2>&1
  [[ -f .nvmrc ]] && nvm use >/dev/null 2>&1
fi
PATH="$(go env GOPATH 2>/dev/null || echo "$HOME/go")/bin:$PATH"
if ! out="$(python3 .claude/skills/orchestrate/scripts/handback-checks.py "$role" 2>&1)"; then
  fired="${fired:+$fired,}handback"
  msg="${msg:+$msg

}Finish blocked by the hand-back checks for $role. Every line below is in a file you own: fix it, re-run your own gate, commit by pathspec, then finish:
$out"
fi
# A tester's log names every criterion the plan gives its level, and every worker's log names every
# decision in force (criteria-check.py and decision-check.py say why).
plan="$(git rev-parse --abbrev-ref HEAD 2>/dev/null)"
if [[ "$plan" == plan/* ]] && ! out="$(python3 .claude/skills/orchestrate/scripts/criteria-check.py "${plan#plan/}" "$role" 2>&1)"; then
  fired="${fired:+$fired,}criteria"
  msg="${msg:+$msg

}Finish blocked by the criterion check for $role: $out"
fi
if [[ "$plan" == plan/* ]] && ! out="$(python3 .claude/skills/orchestrate/scripts/decision-check.py "${plan#plan/}" "$role" 2>&1)"; then
  fired="${fired:+$fired,}decisions"
  msg="${msg:+$msg

}Finish blocked by the decision check for $role: $out"
fi
[[ -z "$msg" ]] && exit 0
# One line per block — when, who, which checks — which orch-state.py folds into the plan's state:
# how often each check fires is what says whether it earns its place.
[[ "$plan" == plan/* ]] && printf '%s\t%s\t%s\n' "$(date +%s)" "$role" "$fired" \
  >>"${HOOK_BLOCKS:-${TMPDIR:-/tmp}/muster-hook-blocks-${plan#plan/}.tsv}" 2>/dev/null
printf '%s\n' "$msg" >&2
exit 2
