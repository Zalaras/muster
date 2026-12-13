# Doc Reconcile: sweep-2026-12-13-b-4

**Verdict**: reconciled
**Pack**: kb: pack 15690 words (budget 30000)
**Features derived**: rail, groups, shortcuts, launch, notes (plan header: rail, groups, notes, shortcuts; touches launch, focus, usage)

## Claims

| Feature | Claim | Verified against | Action |
|---------|-------|------------------|--------|
| groups | Popover follows its header on re-render, shows current states, closes when header gone | `web/src/render/grouppopover.ts` (refresh via `createHoverTip`), `web/src/features/rail.ts:214-216` | added |
| shortcuts | Every shown chord derives from the binding table | `web/src/shortcuts.ts:chordLabel`, `web/src/render/chords.ts:fillChords`, `features/shortcuts.ts:24`, `features/groups.ts:379`, `features/launch.ts:379`, `web/index.html` data-chord spans | added |
| rail, notes, focus | No sentence change | specs compared with `hovertip.ts` users | unchanged |

## Diagrams

| Diagram | Depicts (changed files) | Action |
|---------|-------------------------|--------|
| kb:diagram/web-components | web/src/render/*, features/*, shortcuts.ts | unchanged — files inside already-drawn modules, no edge changed |

## Contradictions
None

## For the orchestrator
- [orchestrator] `web/src/render/CLAUDE.md` Owns line does not name `chords.ts` (outside my boundary); add it if wanted.
- Touched features (launch) changed no behaviour claim; no promotion needed.

## Checks
make gen-kb && make check-kb: 841 records, 34 features, 0 problem(s); all checks pass. doc-checks prints no kb:diagram line.
Words: groups 935, shortcuts 293.
