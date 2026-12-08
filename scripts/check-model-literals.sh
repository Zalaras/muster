#!/usr/bin/env bash
# check-model-literals.sh — fail naming every tracked line that writes a Haiku model id or
# display name outside the one place it belongs (kb:adr/process-test-model-pinned-in-one-file).
#
# The pinned test model lives in internal/claudecode/claudecodetest/testmodel.json and the
# measured shapes in modelshapes.json; everything else reads them (Go: claudecodetest.TestModel,
# TypeScript: web/testdata/models.ts, shell: make test-model / $PROBE_MODEL). Exempt:
#   - history and measured records, which keep the model they were measured on: plans/,
#     spikes/, docs/history/, docs/facts/, docs/adr/, docs/lessons/
#   - web/render/fixtures/, generated from the daemon code (make gen-render-fixtures)
#   - the kb indexes and rules make gen-kb writes, which quote the exempt records' summaries
#   - the paths in scripts/model-literals-allow.txt, each with its reason
set -euo pipefail
cd "$(dirname "$0")/.."

pattern='claude-haiku-[0-9]|Haiku [0-9]+\\?\.[0-9]'
allow_file=scripts/model-literals-allow.txt

excludes=(
  ':!internal/claudecode/claudecodetest/testmodel.json'
  ':!internal/claudecode/claudecodetest/modelshapes.json'
  ':!plans/' ':!spikes/' ':!docs/history/' ':!docs/facts/' ':!docs/adr/' ':!docs/lessons/'
  ':!web/render/fixtures/'
  ':!docs/INDEX.md' ':!docs/features/*/INDEX.md' ':!.claude/rules/'
  ":!$allow_file"
)
while IFS= read -r line; do
  path="${line%%#*}"
  path="${path%"${path##*[![:space:]]}"}"
  [ -n "$path" ] && excludes+=(":!$path")
done < "$allow_file"

if hits="$(git grep -n -E "$pattern" -- . "${excludes[@]}")"; then
  echo "check-model-literals: a Haiku model id or display name is written out here." >&2
  echo "Read it from the test model (claudecodetest.TestModel, web/testdata/models.ts, make test-model)" >&2
  echo "or a named shape (NoEffortModel, LongModelID); see docs/runbooks/bump-test-model.md." >&2
  printf '%s\n' "$hits" >&2
  exit 1
fi
echo "check-model-literals: ok"
