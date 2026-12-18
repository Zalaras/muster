# Proposed backlog: sweep-2026-12-18-1

### The diff side panel keeps the other scope's files after a failed read

- **Summary**: with musterd unreachable, switching scope shows the read error but the Files list still lists the previous scope's files.
- **Source**: `review.cycle1.md` browser Note 1 — "after the Uncommitted read fails, the side panel still lists the Branch read's `feat.txt` under Files while Uncommitted is pressed and the body says `Couldn't read the diff: musterd unreachable`."
- **Change requested**: no — "No change requested here."
- **Suggested section**: Bugs
- **Pre-existing**: yes; this branch does not touch the Files list or the load-error path.

## Retro proposals (unattended batch — for the developer at `/land --sweep`)

### plan-lint names the deletions when a Doc Delta grows a spec at its word budget

- **Summary**: plan-lint FAILs a Doc Delta that adds to a spec within 50 words of `spec_words` unless the block names what it deletes.
- **Source**: retro of sweep-2026-12-18-1. The diff spec stood at the 1000-word budget; the plan's Doc Delta added two sentences and named no deletions. doc-reconcile (18m40s, the run's longest step) trimmed eleven unrelated true sentences to fit, two of which changed meaning ("Resolve folds it with Reopen and Delete" — Delete is offered only once the folded row is opened; the ended-session sentence dropped). The orchestrator caught and repaired them (commit "keep the Resolve and ended-session sentences true"). `.claude/agents/doc-reconcile.md` § Step 3 already says a delta that cannot fit is `blocked`, not an editorial call; it was not followed. Sink: a plan check (kb:adr/process-planner-findings-land-in-plan-checks), `plan-lint.sh` with a case in its test.
- **Change requested**: yes — a `plan-lint.sh` rule.
- **Suggested section**: Tooling
- **Pre-existing**: no code touched; pipeline tooling.

### Render harness fails a page holding a repeated element id

- **Summary**: an afterEach in the render harness asserts every `[id]` in the page is unique, so a per-instance builder with a fixed id is caught at the gate.
- **Source**: retro of sweep-2026-12-18-1, findings ledger rows 1–2 (cause impl, earliest agent-exit): `buildBaseNote` gave every diff viewer's tip `id="dv-info-tip"`; it cost review cycle 2 and one fix wave. No rule or check covers repeated ids; a zero-exception rule belongs in a check, and the check is test code, so it is the developer's to file.
- **Change requested**: yes — test-harness code.
- **Suggested section**: Tooling
- **Pre-existing**: the harness is unchanged by this branch.

## Decisions (the developer, 2026-12-18)

1. The diff side panel keeps the other scope's files after a failed read — filed: TODO.md § Bugs, "The diff side panel keeps the other scope's files after a failed read".
2. plan-lint names the deletions when a Doc Delta grows a spec at its word budget — already done: e552ff45 (rule 13 reads any delta layout; a warning, not a failure). Not filed.
3. Render harness fails a page holding a repeated element id — filed: TODO.md § Tooling and docs, "A repeated element id reaches review".
