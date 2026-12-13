# Web Implementation: sweep-2026-12-13-4

**Plan**: sweep-2026-12-13-4
**Mode**: initial
**Pack**: not run (small track)

## Changes

| File | Action | What and Why |
|------|--------|--------------|
| `web/scripts/unit-lint.sh` | edited | rule 2 fails over every test file; `location` dropped; document/window stubs counted only in files naming a construction member; `unit-lint: seam <reason>` escape for casts; census on same rules; header rewritten; `changed_tests` removed |
| `Makefile` | edited | web-lint help says the stand-in rule fails |
| `.claude/skills/orchestrate/scripts/gates.sh` | edited | `run_warn unit-dom` line and header clause removed |

## Decisions

design: one `standins FILE` function (awk, patterns passed via ENVIRON so backslashes survive) shared by the failing rule and the census; `code_lines` kept for the sleep rule.

## Handoff

**Build status**: `npx tsc --noEmit` exits 0; W1-W6 all exit 0 (census `0 of 126`)
**E2E smoke**: no spec authored
None
