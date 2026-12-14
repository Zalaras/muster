# Plan: boundary-checks

**Shape**: docs and tooling — releases nothing; a plan and a commit, after sweep-2026-12-13-b lands.

## Goal

Catch capabilities with more than one owner at two points the 2026-12-13 rules don't reach:
across the whole repo on a cadence, and mechanically at the change.

## Measured before planning (2026-12-13, main 8b56d322)

- **Text-clone detection catches none of the audit's findings.** jscpd over production `web/src`
  (tests excluded): 3 clones at the test gate's 100 tokens / 10 lines, 7 at 70/7, 26 at 50/5 — none
  of them a pair from the isolation audit (hover tips, popover, confirm wiring, pop-out boot, …).
  Go's `dupl` already runs and didn't catch the Go findings either. The duplication here is of
  ideas, restructured as each copy was written, not of text. → Not extending jscpd.
- **Every web file has a kb owner** (`go tool kb owners`: 0 of 219 unowned), and the tree has
  442 cross-owner import edges today, most of them into `connection`'s platform modules (`app.ts`,
  `dom.ts`, storage, socket). A whole-tree check would be noise; a check on edges a branch *adds*
  is not.

## Changes

1. **`/boundary-audit` skill** (`.claude/skills/boundary-audit/SKILL.md`). Repeats today's audit:
   two read-only agents (web, Go) with the brief that produced
   `plans/_audit/isolation-2026-12/report.md` — conventions § Design's three ownership rules as
   the measure, cross-feature imports, duplicated compositions, constants, wording and helpers;
   drift and origin commit per finding; a "checked and fine" list. Writes
   `plans/_audit/isolation-<YYYY-MM-DD>/report.md`, marks each finding new or carried from the
   previous report, then one stop: every finding is proposed as a TODO entry (boundary grounds, not
   symptoms) and filed on the developer's answer.
2. **Cadence via `/land`.** `/land` and `/land --sweep` print one line when ten or more releasing
   commits (`feat`/`fix`/`refactor`/`perf`) have landed since the newest
   `plans/_audit/isolation-*/report.md`: "boundary audit due — /boundary-audit". Warns, never blocks.
3. **New cross-feature import warning** (web): a script in `size-warn.sh --changed` that lists import
   edges this branch adds where the importing file and the imported file have different kb owners,
   skipping a short platform list (app, dom, storage, socket, api, protocol). One `WARN xfeat`
   line each, never fails (kb:adr/process-size-linters-warn-never-fail). The maintainability
   reviewer's question 8 cites it as evidence. Go is left out: the audit found no Go feature
   package importing another's internals.
4. **Records.** An ADR for the audit cadence and the import warning; conventions § Design names
   both in one sentence; `/retro --audit` lists the audit's last date beside its other trends.

## Not doing

- jscpd on production TypeScript (measured above: no audit finding caught).
- A scheduled cloud task: it can't read this checkout's unpushed state and would have to post
  GitHub issues to get findings back — `/land`'s reminder keeps it local.

## Checks

- `make check-kb` green; `size-warn.sh --changed` on a scratch branch that adds
  `render/notes.ts → reader/markdown` prints one `WARN xfeat` line, and on main prints none.
