# Proposed backlog: cli-wrapper

### The claude-version issue-capture spec sometimes sees status `unknown`

`web/e2e/claude-version.spec.ts:57` expects the issue capture's `claudeCode.status` to be `below`
and sometimes receives `unknown`. Expected: the spec passes every run.

- **Summary**: `claude-version.spec.ts:57` went red once in a gate run (status `unknown`, expected `below`) and passed on re-run of the same tree.
- **Source**: `review.md` cycle 1, Correctness review Note 1 `[note]`; the cycle-1 gate run.
- **Change requested**: no — "That flake predates this plan, and no `TODO.md` entry names it; it is a candidate for the proposed backlog."
- **Suggested section**: `## Bugs`
- **Pre-existing**: yes — this branch does not touch the spec; its one server edit (`internal/server/auth.go` delegating the cookie name rule) landed after the red run.

## Decisions (the developer, 2026-12-01)

1. The claude-version issue-capture spec sometimes sees status `unknown` — filed: TODO.md § Bugs, "The claude-version issue-capture spec sometimes sees status `unknown`"
