# Decision: effort-strip-signature-home

**Outcome**: A — keep `effortStripSignature` in `render/effortstrip.ts` (exported), its table test in `render/effortstrip.test.ts`, beside its `dataset["signature"]` siblings in `render/`.
**Reached by**: consensus (advocate-b conceded in turn 2)
**Decisive argument**: The key's correctness contract is with what `buildSentence` renders (`render/effortstrip.ts:4-11`), not with the `EffortStripPart` type: "A field added to the type that `buildSentence` ignores should not change the key. A field `buildSentence` starts reading must change it, and that edit happens in `render/effortstrip.ts`." So `render/effortstrip.ts` is its one owner (docs/conventions.md § Design "One owner per concept"), and a memo key is not a displayed derivation (`sessions/CLAUDE.md`).
**Dissent to honour**: The web-impl log recorded the move as a `design:` line where a `deviation:` against REQ-2's named location was warranted; this decision and its ADR are that record.
**Landed in**: plans/sweep-2026-12-13-3/plan.md (REQ-2 and Affected Files amended), docs/adr/focus-effort-strip-signature-beside-its-builder.md
**Roles**: none (the shipped tree already matches A)
