# Review: sweep-2026-12-13-4

**Plan**: sweep-2026-12-13-4
**Verdict**: approved
**Cycle**: 1
**Gates**: 0 failed
**Parts**: code | skipped: browser, maintainability
**Part verdicts**: code approved

_Merged by orch-state.py merge-review; the verdict is computed from the parts and the gate run, never edited by hand._

## Correctness review

# Correctness review: sweep-2026-12-13-4

**Plan**: sweep-2026-12-13-4
**Part verdict**: approved
**Cycle**: 1
**Pack**: kb: pack 33692 words (budget 30000)

## Requirements

| Req | Implemented | Tested | Status |
|-----|-------------|--------|--------|
| REQ-1 | Yes — `standins()` runs over `test_files` (tracked + untracked, `git ls-files --cached --others`), `changed_tests` gone; cast, DOM-constructor stub and builds-gated `document`/`window` stub are hits; `fails` incremented; output `  file:line: text` (`web/scripts/unit-lint.sh:47-58,82-87`) | W2 (untracked stand-in in a commit-less scratch repo fails), W3 third leg (`document` stub + `createElement` fails) | pass |
| REQ-2 | Yes — `location` dropped (`DOM_CTORS` / `PAGE_STUB`); `PAGE_STUB` counts only when `builds=1`; `SEAM='unit-lint: seam[[:space:]]+[^[:space:]]'` checked on the cast line and `prev`; census calls the same `standins` and `exit 0` | W3 (location, construction-free document stub, reasoned seam pass; bare seam fails), W1 | pass |
| REQ-3 | Yes — five comments: `dom.test.ts:10,43`, `readerscroll.test.ts:19`, `shortcuts.test.ts:25`, `notify.test.ts:89` | W1 (`census 0 of`), W6 (319 tests green) | pass |
| REQ-4 | Yes — script header rewritten (`(fails)`), `Makefile:61` help says "fails on a hand-built DOM stand-in", `gates.sh` `run_warn unit-dom` line and the header clause removed | W4, W5 | pass |

## Build & Tests

E2E tests: pass (79, scoped to 11 files) · Daemon tests (race): pass · Web tests: pass (3656 in 126 files) · Daemon build: pass · Web build: pass · Lint: pass (golangci 0 issues; web-lint `unit-lint: clean`) · Render tests: pass (675) · Render fixtures: up to date (144) · kb check: pass — all read from $GATES_LOG_DIR (0 failed lines)

## Acceptance Checks

| ID | Command | Result |
|----|---------|--------|
| W1 | `cd web && sh scripts/unit-lint.sh --census \| tail -1 \| grep -q '^unit-lint: census 0 of '` | pass (23-W1.log, exit 0) |
| W2 | scratch repo, one `as unknown as HTMLElement` stand-in, lint must fail | pass (24-W2.log) |
| W3 | scratch repo exemptions pass; bare seam fails; document stub + createElement fails | pass (25-W3.log) |
| W4 | `make web-lint` | pass (deduped to the gates' web-lint line, 07-web-lint.log: `unit-lint: clean`) |
| W5 | `! grep -n 'unit-dom' .claude/skills/orchestrate/scripts/gates.sh` | pass (26-W5.log) |
| W6 | `cd web && npx vitest run …4 files` | pass (27-W6.log: 4 files, 319 tests) |
| DOC | doc upkeep + Doc Delta vs what shipped | pass — proposed ADR `kb:adr/process-unit-lint-fails-on-dom-stand-ins` with `refs: plan:sweep-2026-12-13-4` describes what shipped (option C); no `deviation:`/`doc-delta:` lines in the logs; TODO tick is the sweep loop's on `main`. Doc Delta claims hold against `unit-lint.sh`: a stand-in fails in any test file via `make web-lint`; a seam cast carries `// unit-lint: seam <why>`; a `document`/`window` stub counts only in a file naming a construction member. The sentence it retires is `docs/conventions.md:256-258`. |

## Reviewer-Verified Criteria

| ID | Criterion | Result | Evidence |
|----|-----------|--------|----------|
| RV1 | Each seam comment's reason is true of the cast it sits on | pass | `dom.test.ts:10` `{value, checked}` → `checkRadioValue` (`dom.ts:31-38`) reads `value`, writes `checked` only. `dom.test.ts:43` `{hidden, getClientRects, getBoundingClientRect}` → `isShown`/`lowestShownBottom` (`dom.ts:46-56`) read exactly those three. `readerscroll.test.ts:19` `{scrollTop, add/removeEventListener}` → `initReaderScroll` (`readerscroll.ts:14-61`) touches only those. `shortcuts.test.ts:25` key fields → `matchShortcut`, the hand-built test kb:adr/shortcuts-match-event-code-in-pure-module sanctions. `notify.test.ts:89` `{remove}` is the mocked `buildNoticeCard` return; `notify.ts:108-125` calls only `.remove()` on it and hands it to the mocked `reconcileKeyedOrder`. None is a tree the code under test walks. |

## Hard-Rule Checklist

| # | Rule | Result |
|---|------|--------|
| 1 | Adapter boundary | pass (no Go or Claude-Code-format code touched) |
| 2 | Terminal-output state parsing | pass |
| 3 | Blocking hook handler | pass |
| 4 | Bare tmux | pass |
| 5 | Payload logging | pass |
| 6 | Empty-gauge dishonesty | pass (no render path touched) |
| 7 | Session identity on `session_id` | pass |
| 8 | Settings trespass | pass |
| 9 | Real `claude` outside canary/probes | pass |

## Issues

### Critical

None.

### Major

None.

### Minor

None.

### Notes

1. **[note]** A trailing seam comment on a code line also exempts a cast on the next line: `standins` sets `prev = $0` for code lines too, so `a as unknown as X; // unit-lint: seam why` followed by an unannotated `b as unknown as Y` on the next line passes. This matches the plan's wording ("on its line or the line above"), so nothing is requested. It is noted so the escape stays honest if the rule is ever tightened.
2. **[note]** The review pack ran over budget: `kb: pack 33692 words (budget 30000)`.
3. **[note]** None of W2/W3 checks that the failure output names `file:line` (both send output to `/dev/null`). From reading the code (`unit-lint.sh:85`), it prints `  src/<file>.test.ts:<n>: <text>`. That meets REQ-1, so no change is needed.
4. **[note]** I did not run an ad-hoc scratch probe of the edge semantics, because the role's write guard blocks shell writes outside `plans/`. The W2/W3 gate lines cover edge cases 1–3. Notes 1 and 3 come from reading the code.
