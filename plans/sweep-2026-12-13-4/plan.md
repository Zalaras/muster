# Plan: sweep-2026-12-13-4

**Format**: 2
**Status**: completed
**Shape**: chore
**Work Type**: web
**E2E Scope**: none
**Fixture plan**: none
**Render fixtures**: none
**Features**: notifications
**Touches**: reader, shortcuts, connection
**Description**: The unit lint fails on a Vitest file that builds a page stand-in, across the whole tree, and no longer flags the seven files (and notify's browser seams) that build none — the census reads 0.

## Symptom

### e4 — The unit lint only warns on fake pages and flags seven that are not

- [ ] **The unit lint only warns on fake pages and flags seven that are not** — `unit-lint.sh` warns, never fails, on a Vitest file building a page stand-in, and its census flags 7 files that build none. Expected: a page stand-in fails the lint, and the census reports 0 with those 7 no longer flagged. After the three fake-page entries above land. Filed 2026-12-13. Triage: `plans/_audit/test-audit-2026-12-12/fake-dom-triage/`.

(No issue link.)

## Findings

Research: `plans/sweep-2026-12-13/research/e4.md` (part 4 of the four-part split; parts 1–3 landed on
`main` as 5ca8b297, 002f5560, 8edd7576).

Reproduced on this branch (`cd web && sh scripts/unit-lint.sh --census`, exit 0):

```
WARN  src/dom.test.ts: 2 hand-built DOM stand-in line(s)
WARN  src/features/diff.test.ts: 1 hand-built DOM stand-in line(s)
WARN  src/features/notify.test.ts: 3 hand-built DOM stand-in line(s)
WARN  src/features/readerscroll.test.ts: 1 hand-built DOM stand-in line(s)
WARN  src/features/theme.test.ts: 2 hand-built DOM stand-in line(s)
WARN  src/features/updaterestart.test.ts: 1 hand-built DOM stand-in line(s)
WARN  src/shortcuts.test.ts: 1 hand-built DOM stand-in line(s)
WARN  src/ws.test.ts: 1 hand-built DOM stand-in line(s)
unit-lint: census 8 of 126 test files build a DOM stand-in
```

The 25 real page stand-ins are gone (parts 1–3). What is left, line by line, and why each builds no page:

| Hit | Kind | Why it is not a page stand-in |
|---|---|---|
| `ws.test.ts:31`, `features/updaterestart.test.ts:171` `stubGlobal("location", …)` | `location` in `DOM_GLOBALS` (`unit-lint.sh:27`) | `location` is a URL record, not the DOM |
| `features/diff.test.ts:30`, `features/theme.test.ts:37,42`, `features/notify.test.ts:72,81` | `document`/`window` stub | browser-API seams (visibility, title, focus, `dialog:modal`, `AudioContext`); none of the three files names a construction member (`createElement`, `createTextNode`, `createDocumentFragment`, `appendChild`, `replaceChildren`, `insertBefore`, `innerHTML` — counted 0 in each) |
| `dom.test.ts:10` (`{value, checked}` → `HTMLInputElement`), `:42` (`hidden`, `getClientRects`, `getBoundingClientRect` → `HTMLElement`) | cast | plain records into `checkRadioValue` / `isShown` / `lowestShownBottom`, typed wider than they read |
| `features/readerscroll.test.ts:19` (`scrollTop`, listeners → `HTMLElement`) | cast | the controller's scroll seam |
| `shortcuts.test.ts:25` (key fields → `KeyboardEvent`) | cast | `matchShortcut`'s input; kb:adr/shortcuts-match-event-code-in-pure-module names this hand-built unit test as the sanctioned one |
| `features/notify.test.ts:89` (`{ remove }` → `HTMLElement`) | cast | the return of the mocked `buildNoticeCard` module seam |

Did not hold: the research's proposed extra rule for a `vi.mock(… requireElement: …)` false negative. It
was there for notify's fake layout anchors, which part 3 removed (its W2); the two remaining
`requireElement:` mocks (`features/notify.test.ts:11` → `{ style }`, `features/actionsunread.test.ts:10`
→ `{}`) are module seams, which `docs/conventions.md` § Writing tests allows. No rule is added for them.

A cast is not tellable from a stand-in by pattern alone, so the lint gets the research's escape: a
`// unit-lint: seam <why>` comment on the cast's line or the line above it. The developer's answers
that bind here (research `## Answers`): 3 — the false positives are fixed in `unit-lint.sh`'s patterns
only, no production change; 6 — `unit-lint.sh` is edited by web-impl, never by a test agent; 5 — the
Proof is a census checks line, red today. The seam comments sit in test files, so web-tests writes them.

## Requirements

### Must Have

- **REQ-1**: `sh scripts/unit-lint.sh` (run from `web/`, so `npm run lint`, `make web-lint` and
  `make check`) exits 1 and names `file:line` when any tracked or untracked `src/**/*.test.ts` file
  holds a page stand-in, whether or not the branch changed it: an `as unknown as <DOM type>` cast; a
  stubbed DOM-constructor global; or a `document`/`window` stub (`vi.stubGlobal` or `globalThis.… =`)
  in a file that names a construction member (`createElement`, `createElementNS`, `createTextNode`,
  `createDocumentFragment`, `appendChild`, `replaceChildren`, `insertBefore`, `innerHTML`). (e4) → W2
- **REQ-2**: `location` is no longer a flagged global; a `document`/`window` stub in a file naming no
  construction member is not a hit; a cast whose line or the line above carries `unit-lint: seam`
  followed by a reason is not a hit (a bare `unit-lint: seam` with no reason still is). `--census`
  applies the same rules, lists every file with a hit and still exits 0. (e4) → W1, W3
- **REQ-3**: The five seam casts carry the comment with their reason: `src/dom.test.ts` (2),
  `src/features/readerscroll.test.ts`, `src/shortcuts.test.ts`, `src/features/notify.test.ts` (the
  mocked `buildNoticeCard` return); the census reads `census 0 of …`. (e4) → W1
- **REQ-4**: Nothing still says the stand-in rule only warns: the script's header comment, the
  `web-lint` help line in `Makefile`, and `gates.sh`'s `unit-dom` warn line (removed — `web-lint`
  now fails it) with the `unit-lint's DOM stand-ins` clause of its header comment. (e4) → W4, W5

## Affected Files

### Web (web-impl)

- `web/scripts/unit-lint.sh` — REQ-1, REQ-2: rule 2 fails over `test_files`, not `changed_tests`
  (the `changed_tests` helper goes); `location` out of `DOM_GLOBALS`; the `document`/`window` stub
  pattern split from the DOM-constructor one and counted only in a file naming a construction member;
  the seam escape for casts; census on the same rules; header comment rewritten.
- `Makefile` — REQ-4: the `web-lint` help text says the stand-in rule fails.
- `.claude/skills/orchestrate/scripts/gates.sh` — REQ-4: drop the `run_warn unit-dom` line and the
  header's `unit-lint's DOM stand-ins` clause.

### Tests (web-tests — not web-impl)

- `web/src/dom.test.ts`, `web/src/features/readerscroll.test.ts`, `web/src/shortcuts.test.ts`,
  `web/src/features/notify.test.ts` — REQ-3: one `// unit-lint: seam <why>` comment per cast, on the
  line above it (inside the object literal where the cast closes one). No assertion changes.

## Proof

- **e4** — W1, the census checks line, red today (`census 8 of 126`), green once web-impl's pattern
  changes and web-tests' five seam comments land; W2, a page stand-in fails the lint, red today
  (the lint exits 0: rule 2 only warns), run hermetically in a scratch git repo holding a copy of
  the script and one stand-in test file; W3, the exemptions hold in the same scratch repo (a
  `location` stub, a construction-free `document` stub and a seamed cast pass; a bare `seam` with no
  reason fails). No agent writes these lines; the orchestrator runs them before and after
  (as sweep-2026-12-13-3 did with its census line).

## Edge Cases

1. A cast annotated `// unit-lint: seam` with no reason → still a hit → W3
2. A `document` stub in a file that also calls `createElement` → a hit → W3 (shared with edge case 1)
3. An untracked new test file with a stand-in on a branch that changed nothing else → a hit → W2

## Acceptance Criteria

### Automated Checks

```checks
W1 cd web && sh scripts/unit-lint.sh --census | tail -1 | grep -q '^unit-lint: census 0 of '
W2 t=$(mktemp -d) && git -C "$t" init -q && mkdir -p "$t/web/scripts" "$t/web/src" && cp web/scripts/unit-lint.sh "$t/web/scripts/" && printf 'export const el = {} as unknown as HTMLElement;\n' > "$t/web/src/standin.test.ts" && ! (cd "$t/web" && sh scripts/unit-lint.sh >/dev/null)
W3 t=$(mktemp -d) && git -C "$t" init -q && mkdir -p "$t/web/scripts" "$t/web/src" && cp web/scripts/unit-lint.sh "$t/web/scripts/" && printf 'vi.stubGlobal("location", {});\nvi.stubGlobal("document", { hidden: false });\n// unit-lint: seam a plain record into a pure helper\nexport const e = {} as unknown as KeyboardEvent;\n' > "$t/web/src/ok.test.ts" && (cd "$t/web" && sh scripts/unit-lint.sh >/dev/null) && printf '// unit-lint: seam\nexport const e = {} as unknown as KeyboardEvent;\n' > "$t/web/src/bare.test.ts" && ! (cd "$t/web" && sh scripts/unit-lint.sh >/dev/null) && rm "$t/web/src/bare.test.ts" && printf 'vi.stubGlobal("document", { createElement: () => ({}) });\n' > "$t/web/src/build.test.ts" && ! (cd "$t/web" && sh scripts/unit-lint.sh >/dev/null)
W4 make web-lint
W5 ! grep -n 'unit-dom' .claude/skills/orchestrate/scripts/gates.sh
W6 cd web && npx vitest run src/dom.test.ts src/features/readerscroll.test.ts src/shortcuts.test.ts src/features/notify.test.ts
```

### Reviewer-Verified

- Each seam comment's reason is true of the cast it sits on (a plain record or a module-seam return,
  not a tree the code under test walks).

## Doc Delta

**docs/conventions.md § Writing tests, TypeScript unit** — becomes true: a hand-built DOM stand-in
fails `unit-lint.sh` (in `make web-lint`) in any test file; a cast that is a seam carries
`// unit-lint: seam <why>`; a `document`/`window` stub counts only in a file that builds elements.
Stops being true: "Enforced as a warning … names a stand-in in a changed test file".

## Out of scope

Nothing.
