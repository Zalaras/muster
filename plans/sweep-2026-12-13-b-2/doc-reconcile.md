# Doc Reconcile: sweep-2026-12-13-b-2

**Verdict**: reconciled
**Pack**: kb: pack 22106 words (budget 30000)
**Features derived**: actions, groups (plan header: actions, groups; touches update, surfaces, connection)

## Claims

| Feature | Claim | Verified against | Action |
|---------|-------|------------------|--------|
| actions | An open confirm dialog closes when the daemon connection's status changes. | `web/src/confirm/dialog.ts:closeConfirmsOnStatus`, registered at `web/src/main.ts:51` | added |
| actions | A confirmed restart disables its sessions' card menu items until the daemon answers. | `web/src/features/restart.ts:confirm` calls `actions.runBatch`; `web/src/features/actions.ts:track` holds the ids in `inFlight` until the request settles | added |
| groups | Deleting a group with Stop and remove them disables its members' card menu items until the daemon answers. | `web/src/features/groupsdialogs.ts:confirmDelete` passes the members to `deps.runBatch`, the same `track` path | added |

The actions spec's `web:` glob for `web/src/confirm/*.ts` was already in place from the branch. Nothing to delete from either spec.

## Diagrams

| Diagram | Depicts (changed files) | Action |
|---------|-------------------------|--------|
| kb:diagram/web-components | `web/src/confirm/dialog.ts`, `web/src/features/*`, `web/src/render/*`, `web/src/main.ts` | added a `confirm/` node and the edges main, features, render to confirm and confirm to app; prose names the users. Trimmed older prose to fit the 300-word budget. |

## Contradictions
None.

## For the orchestrator
- [orchestrator] The restart-disable claim changes behaviour of actions, already in `**Features**`; the update change is wiring only. Nothing to promote.
- `web/src/features/CLAUDE.md` does not name `confirm.ts`, left alone. `web/src/render/CLAUDE.md` exemplar line now reads "copy it (wiring: `confirm/dialog.ts`)"; that file is outside my listed boundary but the delta named it.
- `web/src/confirm/` has no directory guide; not added (one 33-line module, covered by `kb for` and the diagram).
- `doc-checks.py` prints no `kb:diagram/`, `deviation:` or `doc-delta:` lines.

## Checks
- `make gen-kb`: kb: all generated files fresh.
- `make check-kb`: kb: 841 records, 34 features, 0 problem(s).
- Word counts: actions spec 888, groups spec 913 (budget 1000); `web/src/render/CLAUDE.md` at its 400-word budget.
- Commits: `e06ab11a` (specs and render guide), `a5327deb` (diagrams).
