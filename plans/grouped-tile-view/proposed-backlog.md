# Proposed backlog — grouped-tile-view

Proposals only; nothing here is filed to `TODO.md` (kb:adr/process-backlog-entries-are-the-users-to-file).

### Tiles: judge the "any visit records the grid" rule in use
**Change requested**: no — a watch item for the developer, who chose B to judge it after use.
Source: review cycle 4, correctness note 1. Under kb:adr/tiles-visited-empty-tab-records-grid, a page that enters Tiles while the daemon has no sessions records All as an empty grid, and grids last for the page, so sessions launched later from Focus come back to Tiles as chips, not tiles. This matches amended REQ-2 but is wider than the decision's stated consequence (sessions dragged onto an empty tab). If it grates in use, the narrower rule is: a visit records the grid only once the tab has had a member, or a launch into the tab fills it.

### Tiles: off-screen chips stay enabled while the daemon is down
**Change requested**: no — observed outside the delta by review-browser (cycle 2 note).
With the daemon down, the off-screen chips stay clickable while the other controls are disabled.

## Decisions (the developer, 2026-12-04)

1. Judge the "any visit records the grid" rule in use — not doing (the developer: "All good"; judging B in use, no item filed).
2. Off-screen chips stay enabled while the daemon is down — not doing (the developer: "All good").
