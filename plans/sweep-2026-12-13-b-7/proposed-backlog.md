# Proposed backlog: sweep-2026-12-13-b-7

Proposed, not filed: the developer files what they want into `TODO.md` at `/land --sweep`.

### An empty `-open-cmd` now opens the dashboard with `open`

- [ ] **An empty `-open-cmd` now opens the dashboard with `open`** — starting the daemon with
  `-open-cmd ""` used to log a warning and open nothing at startup, while a terminal link still
  ran `open`; both now run `open`. Expected: the developer confirms an empty value means the
  default everywhere, or says it should open nothing (`-open=false` already turns the startup
  open off).

**Summary**: `-open-cmd ""` now runs `open` for the startup dashboard open too; before this batch only terminal links fell back to it.
**Source**: review.md (cycle 1) — Correctness Note 1; plan.md REQ-2.
**Change requested**: no — "This is what REQ-2 asks for … Recorded so nobody reads it as an unintended change."
**Suggested section**: Tweaks.
**Pre-existing**: no — this branch moved the empty-command fallback into `internal/opener`, which both callers use.

### The runs page runs `open` on its own

- [ ] **The runs page runs `open` on its own** — the `make runs` dev tool opens its page in the
  browser with its own call to `open`, beside the daemon's opener. Expected: the developer decides
  whether the dev tool uses the daemon's opener, or stays standalone on purpose.

**Summary**: `tools/runs/main.go` runs `open` on its URL through its own exec helper, a third copy of what `internal/opener` now owns.
**Source**: review.md (cycle 1) — Maintainability Note 2; plan.md § Out of scope.
**Change requested**: no — "`tools/runs` is a separate developer-tool binary, not shipped, and the plan names it. If it is ever brought onto the owner, it is a small extraction proposal for the run."
**Suggested section**: Tweaks.
**Pre-existing**: yes — this branch does not touch `tools/runs`; `tools/CLAUDE.md` places it outside the shipped binary.

## Decisions (the developer, 2026-12-14)

1. An empty -open-cmd now opens the dashboard with open — not doing: intended (REQ-2).
2. The runs page runs open on its own — not doing: `tools/runs` is a standalone developer tool.
