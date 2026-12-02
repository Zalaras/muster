# Proposed backlog — sweep-2026-12-01-1

Proposals only; the developer decides each at `/land --sweep`.

### CLI commands for the global terminal and for opening a terminal link's path

The plan's § Out of scope item, verbatim: A CLI command for `POST /api/global-shell`,
`GET /ws/global-shell` or `POST /api/open-path` — the developer: "they will be added with the LLM
control work".

- **Summary**: The three Terminal-view routes have left-out reasons, not CLI commands; commands come with the LLM control work.
- **Source**: `plan.md` § Out of scope; the developer's answer in `plans/sweep-2026-12-01/research/e1.md` § Answers (2026-12-02).
- **Change requested**: no.
- **Suggested section**: wherever the LLM control work is filed — a note on that entry, not a new one.
- **Pre-existing**: no — this branch added the three left-out reasons in `internal/cli/routes.go`.

### Re-measure the E2E sweep time and the harness's force-kill rate after the stop-grace fix

The plan's § Out of scope item, verbatim: Re-measuring the full E2E sweep time and the harness's
force-kill rate after this lands — the research did not measure them (they need a browser), and
this batch proves only the daemon's exit time.

- **Summary**: Confirm the full E2E sweep is back near 6–7 minutes and the harness no longer force-kills daemons.
- **Source**: `plan.md` § Out of scope.
- **Change requested**: no.
- **Suggested section**: Tweaks (Tooling).
- **Pre-existing**: n/a — a measurement, not a code change.

## Decisions (the developer, 2026-12-02)

1. CLI commands for the global terminal and for opening a terminal link's path — "CLI command is
   deferred to LLM work". filed: TODO.md § Post v1, a note on "Let an agent drive Muster".
2. Re-measure the E2E sweep time and the force-kill rate — already done: measured 2026-12-02 on the
   fix branch before the notifications merge, 813 passed in 9.7 minutes (18.5–19.1 before), no
   force-kill warning. Not filed.
