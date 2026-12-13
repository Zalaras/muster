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
#   2. (fails) A hand-built DOM stand-in, in every test file whether or not the branch changed it:
#      an object cast to a DOM type (`as unknown as HTMLElement`, `Element`, `Document`, `Window`,
#      `Node`, a `…Event`), a stubbed DOM-constructor global (`vi.stubGlobal("HTMLElement", …)`), or
#      a `document`/`window` stub (`vi.stubGlobal("document", …)`, `globalThis.window = …`) in a
#      file that also names a construction member (createElement, createElementNS, createTextNode,
#      createDocumentFragment, appendChild, replaceChildren, insertBefore, innerHTML). A
#      `document`/`window` stub in a file that builds no elements is a browser-API seam
#      (visibility, title, focus), and `location` is a URL record: neither is flagged. A cast that
#      is a seam (a plain record into a pure helper, a mocked module's return) carries
#      `// unit-lint: seam <why>` on its line or the line above; a bare `seam` with no reason
#      still fails. Unit tests are pure logic; what the DOM shows is a render test (web/render/).
#      `--census` lists every file that has a hit under the same rules and exits 0.
# Comment-only lines (a leading // or *) are skipped.
set -u
cd "$(dirname "$0")/.." || exit 2

# A setTimeout( whose delay argument (after a comma on the same line) is not the literal 0.
SLEEP='(^|[^.[:alnum:]_])setTimeout\(.*,[[:space:]]*([1-9]|[A-Za-z_(])'
DOM_TYPES='HTML[A-Za-z]*Element|SVG[A-Za-z]*Element|Element|Document|DocumentFragment|Window|Node|Text|ShadowRoot|DOMRect|[A-Za-z]*Event'
DOM_CTORS='HTML[A-Za-z]*Element|SVG[A-Za-z]*Element|Element|Node|Document|[A-Za-z]*Event'
CAST="as unknown as ($DOM_TYPES)([^A-Za-z]|\$)"
CTOR_STUB="stubGlobal\(\"($DOM_CTORS)\"|globalThis( as [^)]*\))?\.($DOM_CTORS)[[:space:]]*="
PAGE_STUB="stubGlobal\(\"(document|window)\"|globalThis( as [^)]*\))?\.(document|window)[[:space:]]*="
BUILDS='createElement|createElementNS|createTextNode|createDocumentFragment|appendChild|replaceChildren|insertBefore|innerHTML'
SEAM='unit-lint: seam[[:space:]]+[^[:space:]]'

# code_lines PATTERN FILE — matching lines, minus comment-only ones, prefixed with the file.
code_lines() { grep -nE "$1" "$2" | grep -vE '^[0-9]+:[[:space:]]*(//|\*)' | sed "s|^|$2:|"; }

# standins FILE — the stand-in lines as file:line:text, comment-only lines skipped.
standins() {
  builds=0
  grep -qE "$BUILDS" "$1" && builds=1
  CAST="$CAST" CTOR_STUB="$CTOR_STUB" PAGE_STUB="$PAGE_STUB" SEAM="$SEAM" awk -v f="$1" -v builds="$builds" '
    BEGIN { cast = ENVIRON["CAST"]; ctor = ENVIRON["CTOR_STUB"]; page = ENVIRON["PAGE_STUB"]; seam = ENVIRON["SEAM"] }
    /^[[:space:]]*(\/\/|\*)/ { prev = $0; next }
    {
      hit = 0
      if ($0 ~ cast && $0 !~ seam && prev !~ seam) hit = 1
      if ($0 ~ ctor) hit = 1
      if (builds && $0 ~ page) hit = 1
      if (hit) print f ":" NR ":" $0
      prev = $0
    }' "$1"
}

test_files() { git ls-files --cached --others --exclude-standard -- 'src/*.test.ts' 'src/**/*.test.ts' | sort -u; }

if [ "${1:-}" = "--census" ]; then
  n=0
  for f in $(test_files); do
    c=$(standins "$f" | wc -l | tr -d ' ')
    [ "$c" -gt 0 ] || continue
    echo "HIT   $f: $c hand-built DOM stand-in line(s)"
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

hits=$(for f in $(test_files); do standins "$f"; done)
if [ -n "$hits" ]; then
  echo "unit-lint: a hand-built DOM stand-in in a unit test — move the logic into a pure module, or the display claim into a render test (web/render/); a seam cast carries // unit-lint: seam <why>"
  printf '%s\n' "$hits" | sed -E 's/^([^:]+:[0-9]+):[[:space:]]*/  \1: /'
  fails=$((fails + 1))
fi

if [ "$fails" -gt 0 ]; then
  echo "unit-lint: $fails rule(s) violated"
  exit 1
fi
echo "unit-lint: clean"
