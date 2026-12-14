#!/usr/bin/env bash
# Run the pipeline's baseline gates plus a plan's authored ```checks block, fresh.
#
# Usage (from anywhere; the script cds to the project root):
#   gates.sh <plan> [--no-e2e|--full-e2e] [--checks-only] [--baseline-only] [--fresh] [--all] [--main] [--wave 1|2|3]
#
#   --no-e2e         omit the e2e gate (an `E2E Scope: none` plan at Final Validation); refused when
#                    the branch changes shipped web or daemon code (see "shipped_files")
#   --full-e2e       the e2e gate is the whole suite — Final Validation, once per plan; the only
#                    run (with --no-e2e) that writes the completion record orch-state.py reads
#   --e2e-scope      print the spec files the scoped e2e gate would run (see "E2E scope") and exit;
#                    takes no lock, runs no `--touch`
#   --checks-only    run only the plan's ```checks block
#   --baseline-only  run only the baseline gates
#   --fresh          ignore the result ledger and re-run every gate for real
#   --all            run the slow suites even when a fast check is red (a pre-review gate whose red is
#                    an agent's to fix: the reviewers still need the suites' results)
#   --main           the check `/land` runs on `main` after a squash and before the push: the baseline
#                    without the lines bound to the plan branch (feature scope, the comment checks,
#                    the ```checks block), with the whole e2e suite unless the plan's E2E Scope is
#                    `none` and the push changes no shipped web or daemon code. A land onto a
#                    `main` that has not moved reuses every suite PASS the branch's own run recorded,
#                    for a day; one onto a moved `main` runs them on the merged tree
#                    (kb:lesson/sweep-ran-on-a-main-two-lands-left-red)
#   --code-fingerprint  print the tree fingerprint outside plans/ that a full run records, and exit
#   --wave N         the gate for one fix wave: that wave's build/test/e2e commands for the
#                    side(s) the branch touched, plus every authored check the wave can reach
#                    (wave 1 skips the test and e2e suites, wave 2 skips e2e, wave 3 runs the
#                    scoped e2e gate).
#
#   The e2e gate is SCOPED by default (kb:adr/process-e2e-full-sweep-once-after-approval):
#   `make e2e SPECS='…'` over the spec files this plan can affect, computed below from the branch
#   diff, the plan's Features/Touches headers and the feature registry's ownership — never the
#   whole suite. That runs once per run (--full-e2e): the orchestrator starts it when the review is
#   approved, Final Validation reuses it, and `status completed` is refused until such a run is
#   green on the current tree.
#                    A wave gate that named only build/test/e2e let a wave pass while the plan's
#                    own `make web-lint` check was red (markdown-viewing retro, 2026-09-14).
#                    Wave 1 runs `make lint` and `make web-build` tolerating only compile errors
#                    confined to test files (_test.go typecheck, *.test.ts tsc), printing those
#                    files as a NOTE for the orchestrator to match against the impl agent's
#                    Handoff; wave 2 runs both strictly, which is what proves a sanctioned wave-1
#                    test-file break was repaired (kb:lesson/sanctioned-test-break-blinds-lint).
#                    (`golangci-lint --tests=false` was tried and rejected: it reports test-only
#                    helpers as unused on a clean tree.)
#
# Every command runs once — a checks line whose command string equals a baseline gate is
# reported under its ID without a second run. The fast checks (builds, lints, the kb and comment
# checks, the web unit tests) run first and all report; the slow suites (Go tests, render fixtures,
# the render and e2e sweeps, an authored test command) start only when every fast check passed, so
# a ten-second red never costs a suite run (kb:adr/process-gates-fast-checks-before-suites).
# Exit status is 0 iff every gate and every check passed; a WARN line (size-warn.sh: funlen, dupl, file length,
# paralleltest; test-cost.py's tier counts and slowest tests) reports and never fails
# (kb:adr/process-size-linters-warn-never-fail). Per-command output lands in $GATES_LOG_DIR
# (default: a fresh mktemp dir), and the last 25 lines of each failure are echoed inline.
#
# Why a script (orchestrate retro, 2026-09-02): the Final Validation loop was hand-rolled
# each run and once failed on zsh word-splitting rather than on a gate. Two environment
# facts the loop kept tripping over are handled here once:
#   * `rg` is Claude Code's shell-function shim over the `claude` binary, not a binary on
#     PATH, so a `bash -c` subshell cannot see it (m4-hook-lifetime D25). The shim is
#     recreated below when no real rg exists.
#   * Node is pinned via .nvmrc; nvm is sourced if present so `make web-*` see that Node.
#   * The whole run holds the machine-wide gate lock (tools/gatelock): shared for --wave 1
#     (no Playwright there; two trees' wave-1 gates may overlap), exclusive otherwise — wave 2
#     runs the render sweep and a scoped e2e run is still a Playwright run. It waits GATES_LOCK_WAIT (default 150s: the 10-minute
#     Bash ceiling minus a ~390 s full baseline; a scoped baseline is shorter, the budget stands)
#     and exits 75 when the wait expires — busy, not red: rerun, the ledger reuses every PASS.
set -u

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../../../.." && pwd)"
cd "$ROOT" || exit 2

ORIG_ARGS=("$@")   # for the re-exec under the gate lock below
PLAN="${1:-}"
[[ -n "$PLAN" ]] || { echo "usage: gates.sh <plan> [--no-e2e|--full-e2e] [--checks-only] [--baseline-only] [--fresh] [--wave 1|2|3] [--e2e-scope]" >&2; exit 2; }
shift
# The tree outside plans/, for orch-state.py's completion refusal: a full run records its fail
# count against it (LAST, below), and committing the state or review files does not move it.
code_fingerprint() {
  { git ls-files -s -- ':!plans'; git diff HEAD -- ':!plans'
    git ls-files --others --exclude-standard -- ':!plans' | while IFS= read -r f; do shasum -a 256 "$f"; done
  } 2>/dev/null | shasum -a 256 | cut -d' ' -f1
}
RUN_E2E=1; E2E_MODE=scoped; PRINT_SCOPE=0; RUN_BASELINE=1; RUN_CHECKS=1; RUN_FRESH=0; RUN_ALL=0; ON_MAIN=0; WAVE=""
while [[ $# -gt 0 ]]; do
  case "$1" in
    --no-e2e) RUN_E2E=0 ;;
    --full-e2e) E2E_MODE=full ;;
    --e2e-scope) PRINT_SCOPE=1 ;;
    --checks-only) RUN_BASELINE=0 ;;
    --baseline-only) RUN_CHECKS=0 ;;
    --fresh) RUN_FRESH=1 ;;
    --all) RUN_ALL=1 ;;
    --main) ON_MAIN=1; RUN_CHECKS=0 ;;
    --wave) shift; WAVE="${1:-}" ;;
    --wave=*) WAVE="${1#*=}" ;;
    --code-fingerprint) code_fingerprint; exit 0 ;;
    *) echo "unknown flag: $1" >&2; exit 2 ;;
  esac
  shift
done
case "$WAVE" in ''|1|2|3) ;; *) echo "--wave takes 1, 2 or 3 (got: $WAVE)" >&2; exit 2 ;; esac
(( RUN_E2E )) || [[ "$E2E_MODE" == scoped ]] || { echo "--no-e2e and --full-e2e exclude each other" >&2; exit 2; }

PLAN_FILE="plans/$PLAN/plan.md"
[[ -f "$PLAN_FILE" ]] || { echo "no such plan: $PLAN_FILE" >&2; exit 2; }
if (( ON_MAIN )); then         # what the plan's own Final Validation ran: no e2e for E2E Scope none
  if grep -qE '^\*\*E2E Scope\*\*:[[:space:]]*none' "$PLAN_FILE"; then RUN_E2E=0; else E2E_MODE=full; fi
fi

# --- E2E scope -------------------------------------------------------------------------------
# The spec files this plan can affect, as `make e2e SPECS=…` wants them (`e2e/<file>.spec.ts`, sorted):
# the specs owned by a **Features**/**Touches** feature or by a changed code file's owner (so it
# runs after the `--touch` line has widened the header), the specs the branch changed or the
# **Fixture plan** names, and the importers of a changed helper through helper→helper imports to a
# fixpoint — unless those importers are every spec file, when they add none: a helper the whole
# suite imports says nothing about which specs this plan can break. Only files on disk count: a
# Fixture-plan spec not yet authored would make Playwright exit 1 on "no tests found". The set is
# approximate by design, and no change widens it to the whole suite: a harness-wide edit
# (`web/package.json`, the Playwright config) or a shared-package edit can break a spec no feature
# link reaches, which is what the run's one full sweep is for (--full-e2e).

changed_files() {              # committed range from main plus the working tree, one path per line
  local base; base="$(git merge-base main HEAD 2>/dev/null || true)"
  { [[ -n "$base" ]] && git diff --name-only "$base" HEAD; git status --porcelain -uall | cut -c4- | sed -E 's/^.* -> //'; } 2>/dev/null \
    | sed '/^$/d' | sort -u
}

header_names() {               # $1 = Features|Touches → the header's names, one per line
  grep -E "^\*\*$1\*\*:" "$PLAN_FILE" | sed -E 's/^\*\*[A-Za-z]+\*\*:[[:space:]]*//' | tr ',' ' ' | tr -s ' ' '\n' | sed '/^$/d'
}

e2e_scope() {                  # prints `all`, nothing, or the spec list on one line
  local changed code feats specs owned helpers queue seen h importers all_specs reached
  changed="$(changed_files)"
  code="$(printf '%s\n' "$changed" | grep -E '^(cmd|internal|web/src|web/e2e)/.*\.(go|ts)$' || true)"
  feats="$( { header_names Features; header_names Touches
              # shellcheck disable=SC2086
              [[ -n "$code" ]] && go tool kb owners $code 2>/dev/null | cut -f2 | tr ',' '\n'
            } | grep -vx -- '-' | sed '/^$/d' | sort -u)"
  specs=""
  if [[ -n "$feats" ]]; then
    # shellcheck disable=SC2086
    owned="$(go tool kb owners web/e2e/*.spec.ts 2>/dev/null \
      | awk -F'\t' -v F=" $(printf '%s ' $feats)" '{ n=split($2,a,","); for (i=1;i<=n;i++) if (index(F, " " a[i] " ")) { print $1; break } }')"
    specs="$owned"
  fi
  specs="$specs
$(printf '%s\n' "$changed" | grep -E '^web/e2e/[^/]+\.spec\.ts$' || true)
$(grep -E '^\*\*Fixture plan\*\*:' "$PLAN_FILE" | grep -oE '[a-z0-9-]+\.spec\.ts' | sed 's|^|web/e2e/|' || true)"
  helpers="$(printf '%s\n' "$changed" | grep -E '^web/e2e/helpers/[^/]+\.ts$' | sed -E 's|^web/e2e/helpers/(.*)\.ts$|\1|' || true)"
  queue="$helpers"; seen=""; reached=""
  while [[ -n "${queue// }" ]]; do
    h="$(printf '%s\n' "$queue" | sed '/^$/d' | sed -n 1p)"; queue="$(printf '%s\n' "$queue" | sed '/^$/d' | sed 1d)"
    printf '%s\n' "$seen" | grep -qx -- "$h" && continue
    seen="$seen
$h"
    importers="$(grep -lE "from \"\./(helpers/)?$h\"" web/e2e/*.spec.ts web/e2e/helpers/*.ts 2>/dev/null || true)"
    reached="$reached
$(printf '%s\n' "$importers" | grep -E '\.spec\.ts$' || true)"
    queue="$queue
$(printf '%s\n' "$importers" | grep -E '^web/e2e/helpers/' | sed -E 's|^web/e2e/helpers/(.*)\.ts$|\1|' || true)"
  done
  all_specs="$(ls web/e2e/*.spec.ts 2>/dev/null | sort)"
  reached="$(printf '%s\n' "$reached" | sed '/^$/d' | sort -u)"
  if [[ -n "$reached" && "$reached" == "$all_specs" ]]; then
    echo "e2e scope: a changed helper is imported by every spec file — it adds none" >&2
  else
    specs="$specs
$reached"
  fi
  specs="$(printf '%s\n' "$specs" | sed '/^$/d' | sort -u | while IFS= read -r s; do [[ -f "$s" ]] && printf '%s\n' "${s#web/}"; done)"
  [[ -n "$specs" ]] || return 0
  printf '%s\n' "$specs" | tr '\n' ' ' | sed 's/ $//'; echo
}

if (( PRINT_SCOPE )); then e2e_scope; exit 0; fi

# `E2E Scope: none` says no Proof is an E2E spec, not that no journey can break: a batch that
# rebuilt the reader ran `--no-e2e` past two specs its own Proof named as guards
# (sweep-2026-12-13-b-3 retro), and two daemon refactors in the same sweep skipped E2E too. A
# branch that changes what the dashboard or the daemon ships from runs the whole suite, so
# `--no-e2e` is refused and `--main` runs it over everything the push carries.
shipped_files() {              # stdin paths → the ones the shipped dashboard or daemon is built from
  grep -E '^(web/src/.+|web/[^/]+\.html|(cmd|internal)/.+\.go)$' \
    | grep -vE '\.test\.ts$|_test\.go$|\.md$|/testdata/|^internal/triage/|^internal/[^/]+/[a-z]+test/' || true
}
unpushed_files() {             # on `main`: everything the push carries, plus the working tree
  local base; base="$(git merge-base origin/main HEAD 2>/dev/null || git rev-parse -q --verify HEAD~1 2>/dev/null || true)"
  { [[ -n "$base" ]] && git diff --name-only "$base" HEAD; git status --porcelain -uall | cut -c4- | sed -E 's/^.* -> //'; } 2>/dev/null \
    | sed '/^$/d' | sort -u
}
if (( ! RUN_E2E )); then
  if (( ON_MAIN )); then
    shipped="$(unpushed_files | shipped_files)"
    if [[ -n "$shipped" ]]; then
      RUN_E2E=1; E2E_MODE=full
      echo "NOTE  E2E Scope is none, but this push changes shipped code ($(printf '%s\n' "$shipped" | wc -l | tr -d ' ') file(s), first $(printf '%s\n' "$shipped" | sed -n 1p)) — the whole e2e suite runs"
    fi
  else
    shipped="$(changed_files | shipped_files)"
    if [[ -n "$shipped" ]]; then
      echo "--no-e2e refused: this branch changes the shipped dashboard or daemon — run \`gates.sh $PLAN --full-e2e\`:" >&2
      printf '%s\n' "$shipped" | sed 's/^/  /' >&2
      exit 2
    fi
  fi
fi

# Re-exec once under the gate lock (header): the baseline, waves 2 and 3 and --checks-only can
# reach Playwright (render or e2e, scoped or full, each is exclusive), so only wave 1 takes it shared. Nested
# `make test`/`make e2e` below then no-op their own acquire via MUSTER_GATELOCK. Exit 75 = busy
# (the holder is named).
if [[ -z "${MUSTER_GATELOCK:-}" ]]; then
  case "$WAVE" in 1) _mode=shared ;; *) _mode=exclusive ;; esac
  go build -o bin/gatelock ./tools/gatelock || exit 2   # built, not `go run`: go run masks exit codes (75 included)
  export GATES_QUEUED_AT="$(date +%s)"   # the wait for the lock, reported and recorded below
  bin/gatelock run --$_mode --wait "${GATES_LOCK_WAIT:-150s}" -- "$0" "${ORIG_ARGS[@]}"; _rc=$?
  # A busy lock never reaches record_run below, so its wait went unrecorded (muster-plugin-harness
  # retro, 2026-12-08: four busy exits, ~10 minutes the runs page never saw). Record it here.
  if (( _rc == 75 )); then
    printf '%s\t%s\t0\t%s\t1\tlock-busy\n' "$GATES_QUEUED_AT" "$(( $(date +%s) - GATES_QUEUED_AT ))" \
      "$( [[ -n "$WAVE" ]] && echo "wave$WAVE" || echo cycle )" >>"${GATES_RUNS:-${TMPDIR:-/tmp}/muster-gates-runs-$PLAN.tsv}" 2>/dev/null || true
  fi
  exit "$_rc"
fi

LOG_DIR="${GATES_LOG_DIR:-$(mktemp -d "${TMPDIR:-/tmp}/muster-gates-$PLAN.XXXXXX")}"
mkdir -p "$LOG_DIR"

# Where a run's time goes was rebuilt once, by hand, from a session transcript and log mtimes
# (global-terminal: 152 minutes of gates and 86 waiting for the lock in a 9-hour run). Every run
# now leaves one line in GATES_RUNS — start, lock wait, duration, mode, failures and their ids —
# which orch-state.py folds into the plan's state, so it outlives $TMPDIR and the transcripts.
GATES_STARTED_AT="$(date +%s)"
LOCK_WAIT=$(( GATES_STARTED_AT - ${GATES_QUEUED_AT:-$GATES_STARTED_AT} ))
(( LOCK_WAIT > 0 )) && echo "NOTE  gate lock waited ${LOCK_WAIT}s"
GATES_RUNS="${GATES_RUNS:-${TMPDIR:-/tmp}/muster-gates-runs-$PLAN.tsv}"
record_run() {
  local mode=cycle ids=""
  [[ -n "$WAVE" ]] && mode="wave$WAVE"
  (( RUN_BASELINE && RUN_CHECKS )) || [[ -n "$WAVE" ]] || mode=partial
  [[ -z "$WAVE" ]] && { (( ! RUN_E2E )) || [[ "$E2E_MODE" == full ]]; } && mode=final
  (( ON_MAIN )) && mode=main
  for r in "${RESULTS[@]:-}"; do [[ "$r" == FAIL* ]] && ids="${ids:+$ids,}$(printf '%s' "$r" | cut -f2)"; done
  printf '%s\t%s\t%s\t%s\t%s\t%s\n' "$GATES_STARTED_AT" "$LOCK_WAIT" "$(( $(date +%s) - GATES_STARTED_AT ))" \
    "$mode" "$FAILS" "$ids" >>"$GATES_RUNS" 2>/dev/null || true
}

# --- environment shims ---------------------------------------------------------------------
if ! command -v rg >/dev/null 2>&1; then
  _cc_bin="${CLAUDE_CODE_EXECPATH:-$HOME/.local/bin/claude}"
  if [[ -x "$_cc_bin" ]]; then
    rg() { ( exec -a rg "$_cc_bin" "$@" ); }
    export -f rg
  fi
fi
# A `! rg …` check would pass vacuously if rg were missing (exit 127 inverted), so refuse to
# run at all unless rg demonstrably works.
if ! rg --version >/dev/null 2>&1; then
  echo "error: rg is not runnable here (no binary on PATH and the claude shim failed); negative-grep checks would pass vacuously — aborting" >&2
  exit 2
fi
if [[ -s "${NVM_DIR:-$HOME/.nvm}/nvm.sh" ]]; then
  # shellcheck disable=SC1091
  . "${NVM_DIR:-$HOME/.nvm}/nvm.sh" >/dev/null 2>&1
  [[ -f .nvmrc ]] && nvm use >/dev/null 2>&1
fi
PATH="$(go env GOPATH 2>/dev/null || echo "$HOME/go")/bin:$PATH"   # goreleaser & co. live here, not on a login shell's PATH (auto-update D6)

# --- result ledger -------------------------------------------------------------------------
# SEEN dedupes within one invocation; the ledger extends that across invocations, keyed on a
# fingerprint of what the command reads: the whole working tree for a docs check, the code alone
# for a suite (below), so a docs commit re-runs the docs checks and reuses every suite PASS
# (kb:adr/process-gate-suite-passes-keyed-on-shipped-code). The pipeline proved the same tree green up to four times per
# review cycle (the wave-3 gate, Final Validation, the reviewer's own run) because "nothing has
# changed since, that run counts" was a judgement call spanning separate processes that nothing
# could enforce. Only a PASS is ever reused — a FAIL always re-runs, so the ledger can never
# mask a red. The TTL bounds inputs the fingerprint cannot see (installed web dependencies, the
# Go build cache, the pinned claude binary); --fresh discards the ledger entirely. The key is the
# command string, so a scoped `make e2e SPECS='…'` PASS never stands in for the full `make e2e`
# Final Validation runs (--full-e2e); a full sweep an earlier gate ran on this code does.
LEDGER="${GATES_LEDGER:-${TMPDIR:-/tmp}/muster-gates-ledger-$PLAN.tsv}"
LEDGER_TTL="${GATES_LEDGER_TTL:-14400}"   # 4 h
(( ON_MAIN )) && LEDGER_TTL="${GATES_LEDGER_TTL:-86400}"   # a land the next morning still reuses the branch's run

tree_fingerprint() {
  {
    git rev-parse HEAD
    git diff HEAD
    git ls-files --others --exclude-standard | while IFS= read -r f; do shasum -a 256 "$f"; done
    shasum -a 256 go.sum web/package-lock.json .nvmrc 2>/dev/null
  } 2>/dev/null | shasum -a 256 | cut -d' ' -f1
}

# The code a suite can read about the shipped product: the tree without plans/, docs/, spikes/,
# the root-level documents, every nested CLAUDE.md, and the developer tooling — .claude/,
# scripts/ and every tools/ program but renderfix, which writes the render fixtures
# (kb:adr/process-gate-suite-passes-keyed-on-shipped-code). Markdown under a code directory
# (testdata) stays in. The go family adds the documents a Go test reads; `suite_docs_guard` fails
# when a test reads one that is not listed, since an unlisted read would let a stale PASS stand.
SUITE_EXCLUDE=(':!plans' ':!docs' ':!spikes' ':!.claude' ':!scripts'
  ':!tools/commentpass' ':!tools/gatelock' ':!tools/runs' ':!tools/triage' ':!tools/versions'
  ':(exclude,glob)*.md' ':!*/CLAUDE.md')
SUITE_GO_DOCS="README.md docs/conventions.md"
suite_fingerprint() {          # $1 = go|web
  {
    git ls-files -s -- . "${SUITE_EXCLUDE[@]}"; git diff HEAD -- . "${SUITE_EXCLUDE[@]}"
    git ls-files --others --exclude-standard -- . "${SUITE_EXCLUDE[@]}" | while IFS= read -r f; do shasum -a 256 "$f"; done
    # shellcheck disable=SC2086
    [[ "$1" == go ]] && shasum -a 256 $SUITE_GO_DOCS
  } 2>/dev/null | shasum -a 256 | cut -d' ' -f1
}
suite_docs_guard() {           # a test line that climbs with ".." to a document outside the code
  local line f rc=0
  while IFS= read -r line; do
    for f in $(printf '%s' "$line" | grep -oE '[A-Za-z0-9_.-]+\.md'); do
      case " $SUITE_GO_DOCS " in *"/$f "*|*" $f "*) continue ;; esac
      if [[ -f "$f" || "$f" == CLAUDE.md ]] || printf '%s' "$line" | grep -qE '"(docs|plans|\.claude)"'; then
        echo "a Go test reads $f through a .. path; add it to SUITE_GO_DOCS in gates.sh"; rc=1
      fi
    done
  done < <(grep -rh --include='*_test.go' '"\.\."' cmd internal tools test 2>/dev/null | grep -E '\.md')
  return $rc
}

# No git HEAD means no trustworthy fingerprint — run everything rather than reuse blindly.
FP=""; FP_GO=""; FP_WEB=""
if git rev-parse HEAD >/dev/null 2>&1; then
  FP="$(tree_fingerprint)"; FP_GO="$(suite_fingerprint go)"; FP_WEB="$(suite_fingerprint web)"
fi
fp_for() {                     # $1 = cmd; prints the fingerprint its PASS is keyed on
  case "$1" in
    "go build ./..."|"go test "*|"make test"|"make test "*|"make test-race"|"make lint"|"make check-render-fixtures"|renderfix_tag|lint_src)
      printf '%s' "$FP_GO" ;;
    "make web-build"|"make web-test"|"make web-lint"|"make contrast"|"make render-lint"|"make render-test"|"make e2e-lint"|"make e2e"|"make e2e "*|web_build_src)
      printf '%s' "$FP_WEB" ;;
    *) printf '%s' "$FP" ;;
  esac
}
NOW="$(date +%s)"
PRIOR=""
if [[ -n "$FP" ]]; then
  if (( RUN_FRESH )); then
    : > "$LEDGER" 2>/dev/null || true
  elif [[ -f "$LEDGER" ]]; then
    PRIOR="$(awk -F'\t' -v a="$FP" -v b="$FP_GO" -v c="$FP_WEB" -v now="$NOW" -v ttl="$LEDGER_TTL" \
      '($1==a || $1==b || $1==c) && $3=="PASS" && (now-$2)<=ttl {print $1 "\t" $2 "\t" $4}' "$LEDGER")"
  fi
fi

prior_at() {                   # $1 = cmd; prints the epoch of a reusable PASS, else nothing
  [[ -n "$PRIOR" ]] || return 0
  # Via ENVIRON, never `awk -v`: -v processes backslash escapes in the value, so a command
  # containing \. or \( never matched itself and re-ran every time.
  GATES_FP="$(fp_for "$1")" GATES_CMD="$1" \
    awk -F'\t' '$1==ENVIRON["GATES_FP"] && $3==ENVIRON["GATES_CMD"] {print $2; exit}' <<<"$PRIOR"
}

# --- runner --------------------------------------------------------------------------------
# macOS ships bash 3.2 (no associative arrays): SEEN is a newline-separated list of
# "<status><TAB><cmd>" records, looked up by exact command match.
RESULTS=()                     # "PASS|FAIL|WARN<TAB>ID<TAB>cmd"
SEEN=""
FAILS=0
n=0

seen_status() {                # $1 = cmd; prints PASS/FAIL if already run, else nothing
  GATES_CMD="$1" awk -F'\t' '$2==ENVIRON["GATES_CMD"] {print $1; exit}' <<<"$SEEN"
}

run_one() {                    # $1 = label/ID, $2 = command string
  local id="$1" cmd="$2" status
  status="$(seen_status "$cmd")"
  if [[ -n "$status" ]]; then
    RESULTS+=("$status	$id	$cmd	(deduped)")
    printf '%s  %-4s %s  (same command as an earlier line — not re-run)\n' "$status" "$id" "$cmd"
    return
  fi
  local at
  at="$(prior_at "$cmd")"
  if [[ -n "$at" ]]; then
    RESULTS+=("PASS	$id	$cmd	(ledger)")
    local what="exact tree"; [[ "$(fp_for "$cmd")" == "$FP" ]] || what="code"
    printf 'PASS  %-4s %s  (proven against this %s at %s — not re-run)\n' \
      "$id" "$cmd" "$what" "$(date -r "$at" '+%H:%M:%S')"
    SEEN="$SEEN
PASS	$cmd"
    return
  fi
  n=$((n+1))
  local log="$LOG_DIR/$(printf '%02d' "$n")-$id.log"
  if ( eval "$cmd" ) >"$log" 2>&1; then
    status=PASS
  else
    status=FAIL; FAILS=$((FAILS+1))
  fi
  SEEN="$SEEN
$status	$cmd"
  if [[ "$status" == PASS && -n "$FP" ]]; then
    printf '%s\t%s\tPASS\t%s\n' "$(fp_for "$cmd")" "$NOW" "$cmd" >>"$LEDGER" 2>/dev/null || true
  fi
  RESULTS+=("$status	$id	$cmd")
  printf '%s  %-4s %s\n' "$status" "$id" "$cmd"
  if [[ "$status" == FAIL ]]; then
    echo "----- last 25 lines of $log -----"
    tail -25 "$log"
    echo "----- end -----"
    load_note "$id"
  fi
}

# A red under an overloaded machine reads exactly like a regression: three Final Validation
# sweeps went red on unrelated specs at a 15-minute load of 18-21 on 12 threads and were green
# alone (new-scratch-location-support, 2026-12-03), and nobody saw what was running because
# the processes were looked at only after the sweep. So a red records the load and the busiest
# processes at the moment it ends.
load_note() {                  # $1 = label/ID of the suite that just went red
  local la cores five
  la="$(sysctl -n vm.loadavg 2>/dev/null | tr -d '{}' | xargs)" || return 0
  cores="$(sysctl -n hw.ncpu 2>/dev/null)" || return 0
  five="$(awk '{print $2}' <<<"$la")"
  [[ -n "$five" && -n "$cores" ]] || return 0
  if awk -v l="$five" -v c="$cores" 'BEGIN {exit !(l > c)}'; then
    echo "NOTE  load $la on $cores cores as $1 went red — re-run it alone before routing it as a bug; busiest processes now:"
    ps -Ao pcpu,etime,command -r 2>/dev/null | sed -n '2,6p' | cut -c1-140 | sed 's/^/        /'
  fi
}

run_warn() {                   # $1 = label/ID, $2 = command string — reports hits, never fails
  n=$((n+1))
  local log="$LOG_DIR/$(printf '%02d' "$n")-$1.log"
  ( eval "$2" ) >"$log" 2>&1 || true
  local hits; hits="$(grep -c '^WARN ' "$log" 2>/dev/null || true)"
  RESULTS+=("WARN	$1	$2	($hits hits)")
  printf 'WARN  %-4s %s  (%s hits — never fails; see %s)\n' "$1" "$2" "${hits:-0}" "$log"
}

# The e2e gate (header "E2E scope"). Whatever ran, `make e2e` is registered in SEEN with the
# outcome, so a ```checks line naming the bare command (E1 in most plans) means "the e2e gate"
# and dedupes to it instead of sweeping the suite a second time.
run_e2e_gate() {
  local scope count status
  if (( ! RUN_E2E )); then
    echo "SKIP  e2e  make e2e  (--no-e2e)"
    SEEN="$SEEN
SKIP	make e2e"
    return
  fi
  if [[ "$E2E_MODE" == full ]]; then run_one e2e "make e2e"; return; fi
  scope="$(e2e_scope)"
  if [[ -z "$scope" ]]; then
    echo "SKIP  e2e  make e2e  (scope empty: no spec changed, named or owned by a Features/Touches feature — the whole suite runs once, --full-e2e)"
    SEEN="$SEEN
SKIP	make e2e"
    return
  fi
  count="$(wc -w <<<"$scope" | tr -d ' ')"
  echo "NOTE  e2e scope: $count spec file(s) — $scope — the whole suite runs once per run (--full-e2e)"
  run_one e2e "make e2e SPECS='$scope'"
  status="$(seen_status "make e2e SPECS='$scope'")"
  SEEN="$SEEN
$status	make e2e"
}

# --- wave-1 compile gates tolerant of sanctioned test-file breakage -----------------------------
# A sanctioned wave-1 signature change can break a test file only wave 2 may edit
# (kb:lesson/sanctioned-test-break-blinds-lint). `make web-build` is `tsc --noEmit && vite build`
# and tsc type-checks test files too; golangci-lint stops at the first typecheck failure, so a
# broken _test.go hides every real finding. Each gate below passes strictly, or passes when every
# reported error sits in a test file — printing those files on fd 3 (the script's stdout, past
# run_one's log redirection) as a NOTE for the orchestrator to match against the impl Handoff. Any
# error outside a test file is a real failure. Wave 2 runs the strict commands.
exec 3>&1
lint_src() {
  local out issues bad
  if out="$(make lint 2>&1)"; then printf '%s\n' "$out"; return 0; fi
  printf '%s\n' "$out"
  issues="$(printf '%s\n' "$out" | grep -E '^[^ :]+\.go:[0-9]+:[0-9]+: ' || true)"
  if [[ -z "$issues" ]]; then echo "make lint failed without issue lines"; return 1; fi
  # golangci-lint stamps "(typecheck)" only on the LAST line of a grouped typecheck block, so
  # requiring it per line made every sanctioned break with more than one call site a false red
  # (general-cleanup retro, 2026-09-16). Confinement to a test file is the test; wave 2 runs
  # `make lint` strictly, which is what proves the handoff was honoured.
  bad="$(printf '%s\n' "$issues" | grep -vE '^[^ :]+_test\.go:[0-9]+:[0-9]+: ' || true)"
  if [[ -n "$bad" ]]; then echo "lint issues outside test-file typecheck:"; printf '%s\n' "$bad"; return 1; fi
  local files; files="$(printf '%s\n' "$issues" | cut -d: -f1 | sort -u)"
  printf 'NOTE  lint-src: typecheck errors only in %s — sanctioned wave-1 breakage iff the impl Handoff names each file\n' "$(printf '%s' "$files" | tr '\n' ' ')" >&3
  return 0
}
# The render rig builds only under -tags renderfix; lint always builds with that tag, so an
# untagged rig file (lost in a file split) compiles into musterd unseen. List the untagged build.
renderfix_tag() {
  local hits
  hits="$(go list -f '{{range .GoFiles}}{{$.Dir}}/{{.}}{{"\n"}}{{end}}' ./... | grep '/renderfix[^/]*\.go$' || true)"
  [[ -z "$hits" ]] && return 0
  printf 'built without -tags renderfix (add //go:build renderfix):\n%s\n' "$hits"; return 1
}

# A branch that forked before `main` gained code proves a tree that will never land: diff-viewer's
# cycle 2 was a rig flake `main` had already fixed, and three sweep-2026-12-01 reds were `main`'s
# own state (kb:adr/process-cycle-gate-refuses-branch-behind-main). Docs and tooling on `main` do
# not count: the suites cannot read them. The argument is `main`'s commit, there only so the
# ledger never reuses a PASS recorded against an older `main`.
behind_main() {
  local base files
  base="$(git merge-base main HEAD 2>/dev/null)" || return 0
  [[ -n "$base" && "$base" != "$(git rev-parse main 2>/dev/null)" ]] || return 0
  files="$(git diff --name-only "$base" main -- . "${SUITE_EXCLUDE[@]}" 2>/dev/null)"
  [[ -n "$files" ]] || return 0
  echo "main has changed $(printf '%s\n' "$files" | wc -l | tr -d ' ') code file(s) since this branch forked at $(git rev-parse --short "$base"):"
  printf '%s\n' "$files" | sed -n '1,10p' | sed 's/^/  /'
  echo "git merge main -m 'chore($PLAN): merge main' (make gen-kb if a generated file conflicts), then rerun this gate"
  return 1
}

features_inventory() {         # one implementation, shared with the hand-back hook
  python3 .claude/skills/orchestrate/scripts/handback-checks.py --features-inventory
}

web_build_src() {
  if make web-build; then return 0; fi
  local out files bad
  out="$(cd web && npx tsc --noEmit 2>&1)" || true
  files="$(printf '%s\n' "$out" | sed -n 's/^\([^ (]*\.tsx\{0,1\}\)([0-9]*,[0-9]*): error .*/\1/p' | sort -u)"
  if [[ -z "$files" ]]; then
    echo "make web-build failed with no tsc errors — the failure is in vite build"; return 1
  fi
  bad="$(printf '%s\n' "$files" | grep -vE '\.test\.ts$|/testfixtures\.ts$' || true)"
  if [[ -n "$bad" ]]; then
    echo "tsc errors outside test files:"; printf '%s\n' "$bad"; return 1
  fi
  echo "tsc errors confined to test files:"; printf '%s\n' "$files"
  printf 'NOTE  web-build-src: tsc errors only in %s — sanctioned wave-1 breakage iff the impl Handoff names each file\n' "$(printf '%s' "$files" | tr '\n' ' ')" >&3
  (cd web && npx vite build)
}

# --- affected-package Go tests for cycle gates ---------------------------------------------------
# A wave-2 or cycle baseline gate tests the packages a change reaches, not the whole suite
# (kb:adr/process-cycle-gates-affected-only): affected-go-packages.py prints them, `./...` when a
# shared file changed or it cannot tell, and nothing when no .go file changed since main. Final
# Validation (--full-e2e / --no-e2e) keeps the whole suite under the race detector.
go_test_gate() {
  local pkgs
  pkgs="$(python3 .claude/skills/orchestrate/scripts/affected-go-packages.py 2>/dev/null || echo './...')"
  if [[ -z "${pkgs// }" ]]; then
    echo "SKIP  test  make test  (no .go file changed since main — the whole suite runs at Final Validation)"
    SEEN="$SEEN
SKIP	make test"
  elif [[ "$pkgs" == "./..." ]]; then
    run_one test "make test"
  else
    echo "NOTE  test scope: $pkgs"
    run_one test "make test PKG='$pkgs'"
  fi
}

# --- authored checks, in two passes -------------------------------------------------------------
# A ```checks line that runs a suite belongs with the slow suites; every other line is a fast check.
SLOW_CHECK='(^|[ ;&|(])(go test|make (test|test-race|render-test|check-render-fixtures|e2e[a-z-]*)|playwright)( |$)'
WAVE_SKIP=''
run_checks() {                 # $1 = fast|slow
  (( RUN_CHECKS )) || return 0
  local block line id cmd slow
  # Lines between the ```checks fence and the next ``` fence; skip blanks and # comments.
  block="$(awk '/^```checks[[:space:]]*$/{f=1;next} f&&/^```/{f=0} f' "$PLAN_FILE")"
  if [[ -z "$block" ]]; then
    [[ "$1" == fast ]] && echo "NOTE  no \`\`\`checks block in $PLAN_FILE — plan predates the Automated Checks convention; baseline only"
    return 0
  fi
  if [[ "$1" == fast ]]; then
    [[ -n "$WAVE" ]] && echo "== authored checks reachable in wave $WAVE" || echo "== authored checks from $PLAN_FILE"
  fi
  while IFS= read -r line; do
    [[ -z "${line// }" || "$line" == \#* ]] && continue
    id="${line%% *}"; cmd="${line#* }"
    if [[ "$id" == "$line" ]]; then
      [[ "$1" == fast ]] && { echo "FAIL  ??   malformed checks line (no command): $line"; FAILS=$((FAILS+1)); }
      continue
    fi
    slow=fast; printf '%s' "$cmd" | grep -qE "$SLOW_CHECK" && slow=slow
    [[ "$slow" == "$1" ]] || continue
    if [[ -n "$WAVE" ]] && printf '%s' "$cmd" | grep -qE "${WAVE_SKIP}"; then
      echo "SKIP  $id   $cmd  (a later wave owns this suite)"; continue
    fi
    run_one "$id" "$cmd"
  done <<<"$block"
}

suites_may_run() {             # after the fast checks: refuses the slow suites while one is red
  (( FAILS && ! RUN_ALL )) || return 0
  echo "NOTE  slow suites not run: $FAILS fast check(s) failed — fix and rerun (an unchanged PASS is reused), or pass --all"
  return 1
}

# --- wave gate ------------------------------------------------------------------------------
# Which side did this branch touch? Committed range plus the working tree; when neither can be
# determined (no merge-base, detached tree) both run, so a wave gate never under-runs.
DAEMON_TOUCHED=0; WEB_TOUCHED=0
if [[ -n "$WAVE" ]]; then
  _changed="$(changed_files)"
  if [[ -z "${_changed// }" ]]; then
    DAEMON_TOUCHED=1; WEB_TOUCHED=1
  else
    printf '%s\n' "$_changed" | grep -qE '^(cmd|internal)/' && DAEMON_TOUCHED=1
    printf '%s\n' "$_changed" | grep -qE '^web/'            && WEB_TOUCHED=1
    (( DAEMON_TOUCHED || WEB_TOUCHED )) || { DAEMON_TOUCHED=1; WEB_TOUCHED=1; }
  fi

  echo "== wave $WAVE gate (plan $PLAN; daemon=$DAEMON_TOUCHED web=$WEB_TOUCHED)"
  case "$WAVE" in
    1) (( DAEMON_TOUCHED )) && { run_one build "go build ./..."; run_one lint-src "lint_src"; run_one renderfix-tag "renderfix_tag"; }
       (( WEB_TOUCHED ))    && { run_one web-build-src "web_build_src"; run_one features-inventory "features_inventory"; } ;;
    2) (( DAEMON_TOUCHED )) && run_one lint "make lint"
       (( WEB_TOUCHED ))    && { run_one web-build "make web-build"; run_one web-test "make web-test"; run_one web-lint "make web-lint"; } ;;   # web-lint whether or not the plan authored it
    3) ;;   # the scoped e2e gate, below, after `--touch` has widened the header it reads
  esac
  run_one features "go tool kb scope --plan $PLAN --touch"   # a fix wave that moved code into another feature widens **Touches** itself
  run_one comments "python3 .claude/skills/orchestrate/scripts/comment-checks.py --gates"   # plan IDs / review labels in added production lines; the SubagentStop hook's backstop
  run_one kb-check "make check-kb"   # a new file owned by no feature, or a dead cited path, shows here, not at the full run (groups retro: four hand glob edits)
  # A wave runs every authored check except the suites a later wave owns — this is what makes
  # `make web-lint` (and any other static check the plan authored) part of every wave gate.
  # Wave 1 also leaves the full lint and web-build to wave 2 (sanctioned test-file breakage above).
  # Wave 1 holds the gate lock shared, so an authored Playwright line (`make e2e*` or a raw
  # `playwright test`) is skipped there rather than refused as a self-deadlock; wave 2 skips
  # the e2e ones too, because wave 3 owns them.
  case "$WAVE" in
    1) WAVE_SKIP='^(make test|make web-test|make render-test|make e2e.*|make lint|make web-build|.*playwright.*)$' ;;
    2) WAVE_SKIP='^(make e2e.*|.*playwright.*)$' ;;
    3) WAVE_SKIP='^$' ;;
  esac
  RUN_BASELINE=0
  run_checks fast
  if suites_may_run; then
    case "$WAVE" in
      1) (( DAEMON_TOUCHED )) && run_one render-fixtures "make check-render-fixtures" ;;
      2) (( DAEMON_TOUCHED )) && { go_test_gate; run_one render-fixtures "make check-render-fixtures"; }
         (( WEB_TOUCHED ))    && run_one render-test "make render-test" ;;   # needs the lock exclusive, as this wave holds it
      3) run_e2e_gate ;;
    esac
    run_checks slow
  fi
fi

if (( RUN_BASELINE )); then
  echo "== baseline gates (plan $PLAN)"
  run_one build "go build ./..."
  run_one lint  "make lint"
  run_one web-build "make web-build"
  run_one web-test  "make web-test"
  run_one renderfix-tag "renderfix_tag"     # the render rig stays out of musterd
  run_one render-lint "make render-lint"   # render specs take state only through loadFixture
  run_one web-lint  "make web-lint"        # Biome lint + format over web/src, web/e2e, web/scripts
  run_one contrast  "make contrast"        # AA contrast/hue/literal gate over web/src/style.css
  run_one features-inventory "features_inventory"   # every features/*.ts named in its CLAUDE.md
  run_one versions  "make check-versions"  # no stale Claude Code version-range fragment
  run_one e2e-honest "! rg -n 'test\\.(skip|fixme|only)\\(' web/e2e"   # a skipped/only spec is a vacuous pass (file-drop-fix E9 class)
  run_one kb-check  "make check-kb"   # records parse, cited kb: ids resolve, generated INDEX/contract/rules/CLAUDE trailers fresh, cited paths / make targets / musterd flags exist (two second review cycles were dead references, 2026-09-10)
  run_one e2e-lint  "make e2e-lint"   # fixtures only via helpers/fixtures.ts, no fixed sleeps (test-strategy)
  if (( ! ON_MAIN )); then   # these read the plan branch's diff and logs; `main` after a squash has none
    run_one features "go tool kb scope --plan $PLAN --touch"   # changed files' owning features all in **Features** or **Touches**, widening the latter itself (frontmatter retro, 2026-09-23)
    run_one comments "python3 .claude/skills/orchestrate/scripts/comment-checks.py --gates"   # plan IDs / review labels in added production lines (settings-update-failures retro, 2026-09-25)
    run_one comment-ledger "go run ./tools/commentpass verify $PLAN"   # every added production comment is a ledger keep (the comment pass ran before these gates)
    # A cycle gate has not run its suites yet, so merging first costs nothing; Final Validation's
    # suites are the sweep started at approval, and `/land` gates the merged tree (--main).
    # doc-reconcile brings the diagrams up to date after review, so only Final Validation holds
    # the branch to them (kb:adr/process-diagrams-reconciled-after-review).
    DOC_CHECK_ARGS="--skip-diagrams"
    if (( ! RUN_E2E )) || [[ "$E2E_MODE" == full ]]; then
      DOC_CHECK_ARGS=""
      behind_main >/dev/null || echo "NOTE  main has changed code since this branch forked — /land's gate runs on the merged tree"
    else
      run_one behind-main "behind_main $(git rev-parse --short main 2>/dev/null)"
    fi
    run_one criteria "python3 .claude/skills/orchestrate/scripts/criteria-check.py $PLAN"   # every D*/W*/R*/E* criterion is named in its tester's log (kb:adr/process-criteria-named-in-test-logs)
    run_one doc-checks "python3 .claude/skills/orchestrate/scripts/doc-checks.py $PLAN $DOC_CHECK_ARGS"   # no deviation at `ADR: pending`, every doc-delta: line disposed of and, at Final Validation, every kb-named diagram changed or waived (kb:adr/process-gate-doc-checks)
  fi
  run_one suite-docs "suite_docs_guard"   # every document a Go test reads is in the go suite fingerprint
  run_warn size ".claude/skills/orchestrate/scripts/size-warn.sh --changed"   # funlen/dupl/file length on this branch's files; read by the maintainability reviewer, never a failure
  run_warn e2e-level "sh web/scripts/e2e-lint.sh --census"   # E2E tests that never touch the daemon — render-test candidates; the audit's input, never a failure
fi
if [[ -z "$WAVE" ]]; then
  run_checks fast
  if suites_may_run; then
    if (( RUN_BASELINE )); then
      echo "== slow suites"
      # The race detector is a real failure but ~2x the plain suite's CPU: it tipped a two-run machine
      # into a 10-minute timeout (restart-latest-claude, 2026-11-04) and in six weeks of cycle gates
      # never caught a race a tester had not. So Final Validation (--full-e2e / --no-e2e) pays for it
      # once per run; a cycle gate runs the plain suite. A green race run is a superset of `make test`,
      # so an authored check naming the plain command dedupes to this PASS instead of a second run.
      if (( ! RUN_E2E )) || [[ "$E2E_MODE" == full ]]; then
        run_one test "make test-race"
        [[ "$(seen_status "make test-race")" == PASS ]] && SEEN="$SEEN
PASS	make test"
      else
        go_test_gate   # a cycle gate: the packages the change reaches (kb:adr/process-cycle-gates-affected-only)
      fi
      run_one render-fixtures "make check-render-fixtures"   # the daemon's wire as the render tier replays it; stale means a daemon change nobody regenerated (kb:adr/process-render-fixtures-generated-from-daemon)
      run_one render-test "make render-test"   # display properties against the generated fixtures
      run_e2e_gate   # scoped per cycle; `--full-e2e` is the run's one whole-suite run
      run_warn test-cost "python3 .claude/skills/orchestrate/scripts/test-cost.py"   # tests per tier vs main and the 10 slowest from the reports just written; prints only, never a failure
    fi
    run_checks slow
  fi
fi

echo
WARNS=0; for r in "${RESULTS[@]}"; do [[ "$r" == WARN* ]] && WARNS=$((WARNS+1)); done
echo "== summary: $((${#RESULTS[@]})) lines, $FAILS failed, $WARNS warn-only; logs in $LOG_DIR"
# The completion record orch-state.py's `status completed` reads: only a full run whose e2e gate
# was the whole suite (--full-e2e) or deliberately absent (--no-e2e) writes it. A scoped run never
# does, so completion waits for the one full sweep on the current tree.
if (( RUN_BASELINE && RUN_CHECKS )) && [[ -z "$WAVE" ]] && { (( ! RUN_E2E )) || [[ "$E2E_MODE" == full ]]; }; then
  printf '%s\t%s\t%s\n' "$(code_fingerprint)" "$FAILS" "$NOW" > "${TMPDIR:-/tmp}/muster-gates-last-$PLAN.tsv"
fi
record_run
if (( FAILS )); then
  for r in "${RESULTS[@]}"; do [[ "$r" == FAIL* ]] && echo "  $r"; done
  exit 1
fi
exit 0
