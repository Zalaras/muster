#!/usr/bin/env bash
# Hand-back hook (.claude/settings.json), registered for two events: PreToolUse on the
# `SubagentHandback` tool, and SubagentStop. When a pipeline agent finishes, run comment-checks.py,
# log-check.py, handback-checks.py, criteria-check.py and decision-check.py for its role and block
# once, handing the lines back to the agent, which fixes and commits in the same run. A false
# positive costs one turn, never a stuck agent — gates.sh --gates is the backstop for impl code.
#
# Two events because an agent finishes one of two ways, and each can be stopped in one place only
# (kb:fact/subagent-stop-block-lost-after-handback, kb:adr/process-handback-blocks-at-the-tool-call):
#   - It calls SubagentHandback, which delivers its report at once. A SubagentStop exit 2 after
#     that call never reaches the agent, so the block is the call's own PreToolUse deny, whose
#     reason the agent reads as the tool's error.
#   - It ends its turn in plain text. SubagentStop's exit 2 keeps it running on stderr, and the
#     retry arrives with stop_hook_active true and always passes.
# A marker file per agent_id carries "once" across the two: `blocked` after a refused hand-back, so
# the next call passes; `passed` after an allowed one, so the SubagentStop that follows does not run
# the checks a second time. A hand-back with no agent_id is never refused: nothing could remember
# that it had been.
#
# Settings, not agent frontmatter. Measured on 2.1.282 with a Haiku probe agent: hooks in an agent
# definition's frontmatter (PreToolUse, Stop, SubagentStop) never fired, while a project-settings
# SubagentStop hook did, carrying agent_type; its exit 2 kept the agent running on the stderr
# instruction and the retry arrived with stop_hook_active true.
#
# Parse as JSON, top level only: the payload's background_tasks[] carries every running agent's own
# agent_type, and a greedy grep picked the last one, so a parallel sibling's role was checked and the
# wrong agent blocked (interface probe on 2.1.284, 2026-09-29, capture-3; kb:fact/background-tasks-field).
#
# The payload's cwd comes before CLAUDE_PROJECT_DIR: a session that entered a sibling worktree
# with EnterWorktree has its agents working there (kb:adr/process-session-enters-worktree-in-place),
# and the check must read that tree's diff, not the primary's.
in="$(cat)"
read -r active role event tool id cwd < <(printf '%s' "$in" | python3 -c '
import json, re, sys
d = json.load(sys.stdin)
print(str(d.get("stop_hook_active") is True).lower(), d.get("agent_type") or "-",
      d.get("hook_event_name") or "-", d.get("tool_name") or "-",
      re.sub(r"[^A-Za-z0-9_-]", "", str(d.get("agent_id") or "")) or "-", d.get("cwd") or "-")' 2>/dev/null)
# doc-reconcile writes no code: only its run log is checked (sweep-2026-12-13-b retros 2 and 5).
logonly=false
case "$role" in daemon-impl|web-impl|daemon-tests|web-tests|render-tests|e2e-specs) ;; doc-reconcile) logonly=true ;; *) exit 0 ;; esac
call=false
if [[ "$event" == PreToolUse ]]; then
  [[ "$tool" == SubagentHandback && "$id" != "-" ]] || exit 0
  call=true
fi
[[ "$active" == true ]] && exit 0
marker="${HANDBACK_MARKERS:-${TMPDIR:-/tmp}}/muster-handback-$id"
if [[ "$id" != "-" && -e "$marker" ]]; then
  if ! $call; then rm -f "$marker"; exit 0; fi
  if [[ "$(cat "$marker" 2>/dev/null)" == blocked ]]; then echo passed >"$marker"; exit 0; fi
fi
root="${CLAUDE_PROJECT_DIR:-.}"
[[ "$cwd" != "-" && -d "$cwd" ]] && root="$(git -C "$cwd" rev-parse --show-toplevel 2>/dev/null || echo "$root")"
cd "$root" || exit 0
msg=""; fired=""; detail=""
# The first line of each fired check, kept with the block record: a count alone cannot tell a true
# block from a false one (muster-plugin-harness retro, 2026-12-08: 25 blocks, none judgeable).
note() { detail="${detail:+$detail | }$1: $(printf '%s' "$2" | head -1 | tr '\t' ' ' | cut -c1-160)"; }
if ! $logonly && ! out="$(python3 .claude/skills/orchestrate/scripts/comment-checks.py "$role" 2>&1)"; then
  fired="comments"
  note comments "$out"
  msg="Finish blocked by the comment check for $role. Fix each line below, commit by pathspec, then finish:
$out"
fi
# The run log: a role's own files committed after its last log commit means the change is unrecorded
# (log-check.py says why). Both checks report in one block, since a retry always passes.
if ! out="$(python3 .claude/skills/orchestrate/scripts/log-check.py "$role" 2>&1)"; then
  fired="${fired:+$fired,}log"
  note log "$out"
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
if ! $logonly && ! out="$(python3 .claude/skills/orchestrate/scripts/handback-checks.py "$role" 2>&1)"; then
  fired="${fired:+$fired,}handback"
  note handback "$out"
  msg="${msg:+$msg

}Finish blocked by the hand-back checks for $role. Every line below is in a file you own: fix it, re-run your own gate, commit by pathspec, then finish:
$out"
fi
# A tester's log names every criterion the plan gives its level, and every worker's log names every
# decision in force (criteria-check.py and decision-check.py say why).
plan="$(git rev-parse --abbrev-ref HEAD 2>/dev/null)"
if ! $logonly && [[ "$plan" == plan/* ]] && ! out="$(python3 .claude/skills/orchestrate/scripts/criteria-check.py "${plan#plan/}" "$role" 2>&1)"; then
  fired="${fired:+$fired,}criteria"
  note criteria "$out"
  msg="${msg:+$msg

}Finish blocked by the criterion check for $role: $out"
fi
if ! $logonly && [[ "$plan" == plan/* ]] && ! out="$(python3 .claude/skills/orchestrate/scripts/decision-check.py "${plan#plan/}" "$role" 2>&1)"; then
  fired="${fired:+$fired,}decisions"
  note decisions "$out"
  msg="${msg:+$msg

}Finish blocked by the decision check for $role: $out"
fi
if [[ -z "$msg" ]]; then
  $call && echo passed >"$marker"
  exit 0
fi
# One line per block — when, who, which checks — which orch-state.py folds into the plan's state:
# how often each check fires is what says whether it earns its place.
[[ "$plan" == plan/* ]] && printf '%s\t%s\t%s\t%s\n' "$(date +%s)" "$role" "$fired" "$detail" \
  >>"${HOOK_BLOCKS:-${TMPDIR:-/tmp}/muster-hook-blocks-${plan#plan/}.tsv}" 2>/dev/null
if $call; then
  echo blocked >"$marker"
  printf '%s' "$msg" | python3 -c 'import json, sys
print(json.dumps({"hookSpecificOutput": {"hookEventName": "PreToolUse", "permissionDecision": "deny",
                                         "permissionDecisionReason": sys.stdin.read()}}))'
  exit 0
fi
printf '%s\n' "$msg" >&2
exit 2
