#!/bin/sh
# unit-lint.sh — mechanical checks over the Vitest files (src/**/*.test.ts) that keep the unit
# tier's rules (docs/conventions.md § Writing tests, TypeScript unit) from eroding one test at a
# time. Run from web/ by `npm run lint`, so `make web-lint`, `make check` and the pipeline gates
# meet it. Exit 0 iff no failing rule hit; every hit is printed as file:line.
#
#   1. (fails) No real-time sleeps: a `setTimeout(…, <delay>)` in a test — the
#      `await new Promise((r) => setTimeout(r, 50))` shape — waits out the wall clock. Fake time
#      with `vi.useFakeTimers()` and advance it (`vi.advanceTimersByTime`, `vi.runAllTimersAsync`).
#      A zero-delay `setTimeout(resolve, 0)` (or no delay) is a macrotask flush, not a wait, and
#      is allowed; `vi.`/`.setTimeout` member calls are not matched, and a file that calls
#      `vi.useFakeTimers` is skipped (its setTimeout runs on the fake clock).
#   2. (warning, never fails) A hand-built DOM stand-in: an object cast to a DOM type
#      (`as unknown as HTMLElement`, `Element`, `Document`, `Window`, `Node`, a `…Event`) or a
#      stubbed `document`/`window`/`location`/DOM-constructor global (`vi.stubGlobal("document", …)`,
#      `(globalThis as …).document = …`). Unit tests are pure logic; what the DOM shows is a
#      render test (web/render/). The existing files are retired by a separate plan, so this
#      warns only on files changed on this branch (merge-base with main, plus untracked files);
#      `--census` lists every file that does it and exits 0.
# Comment-only lines (a leading // or *) are skipped.
set -u
cd "$(dirname "$0")/.." || exit 2

# A setTimeout( whose delay argument (after a comma on the same line) is not the literal 0.
SLEEP='(^|[^.[:alnum:]_])setTimeout\(.*,[[:space:]]*([1-9]|[A-Za-z_(])'
DOM_TYPES='HTML[A-Za-z]*Element|SVG[A-Za-z]*Element|Element|Document|DocumentFragment|Window|Node|Text|ShadowRoot|DOMRect|[A-Za-z]*Event'
DOM_GLOBALS='document|window|location|HTML[A-Za-z]*Element|SVG[A-Za-z]*Element|Element|Node|Document|[A-Za-z]*Event'
STANDIN="as unknown as ($DOM_TYPES)([^A-Za-z]|\$)|stubGlobal\(\"($DOM_GLOBALS)\"|globalThis( as [^)]*\))?\.($DOM_GLOBALS)[[:space:]]*="

# code_lines PATTERN FILE — matching lines, minus comment-only ones, prefixed with the file.
code_lines() { grep -nE "$1" "$2" | grep -vE '^[0-9]+:[[:space:]]*(//|\*)' | sed "s|^|$2:|"; }

test_files() { git ls-files --cached --others --exclude-standard -- 'src/*.test.ts' 'src/**/*.test.ts' | sort -u; }

if [ "${1:-}" = "--census" ]; then
  n=0
  for f in $(test_files); do
    c=$(code_lines "$STANDIN" "$f" | wc -l | tr -d ' ')
    [ "$c" -gt 0 ] || continue
    echo "WARN  $f: $c hand-built DOM stand-in line(s)"
    n=$((n + 1))
  done
  echo "unit-lint: census $n of $(test_files | wc -l | tr -d ' ') test files build a DOM stand-in"
  exit 0
fi

fails=0

hits=$(for f in $(test_files); do grep -q 'vi\.useFakeTimers' "$f" || code_lines "$SLEEP" "$f"; done)
if [ -n "$hits" ]; then
  echo "unit-lint: real-time sleep in a unit test — use vi.useFakeTimers() and advance the clock"
  printf '%s\n' "$hits" | sed 's/^/  /'
  fails=$((fails + 1))
fi

# changed_tests — the test files added or changed since the merge-base with main, plus untracked.
changed_tests() {
  base=$(git merge-base main HEAD 2>/dev/null) || return 0
  { git diff --relative --name-only "$base" -- 'src/*.test.ts' 'src/**/*.test.ts' 2>/dev/null
    git ls-files --others --exclude-standard -- 'src/*.test.ts' 'src/**/*.test.ts' 2>/dev/null; } | sort -u
}
warns=$(for f in $(changed_tests); do [ -f "$f" ] && code_lines "$STANDIN" "$f"; done)
if [ -n "$warns" ]; then
  echo "unit-lint: a hand-built DOM stand-in in a changed unit test (warning) — move the logic into a pure module, or the display claim into a render test (web/render/):"
  printf '%s\n' "$warns" | sed -E 's/^([^:]+:[0-9]+):[[:space:]]*/WARN  \1: /'
fi

if [ "$fails" -gt 0 ]; then
  echo "unit-lint: $fails rule(s) violated"
  exit 1
fi
echo "unit-lint: clean"
