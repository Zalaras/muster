# Doc Reconcile: sweep-2026-12-13-3

**Verdict**: reconciled
**Pack**: not recorded (no claims to promote)
**Features derived**: notifications, groups, rail, focus, launch, past-sessions, settings, tiles, surfaces, rename (plan header: tiles, settings, rail, groups, launch, past-sessions, notifications, focus; touches: surfaces, drop, rename)

## Claims
None. The delta states no doc change (pure extractions inside existing modules); web-implementation.md carries `doc-delta: none`. No spec edited.

## Diagrams
| Diagram | Depicts (changed files) | Action |
|---------|-------------------------|--------|
| kb:diagram/web-components | changed web/src modules | unchanged — import lines identical to main (recorded in doc-delta.md) |

doc-checks.py printed no `kb:diagram/`, `deviation:` or `doc-delta:` line.

## Contradictions
None

## For the orchestrator
None

## Checks
`make gen-kb && make check-kb`: kb: 834 records, 34 features, 0 problem(s); all checks pass. No spec touched.
