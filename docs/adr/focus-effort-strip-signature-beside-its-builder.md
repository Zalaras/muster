---
id: focus-effort-strip-signature-beside-its-builder
type: decision
status: accepted
date: 2026-12-13
summary: The effort strip's rebuild signature lives beside its DOM builder in render/effortstrip.ts, like the other dataset memo keys, not in sessions/effort.ts.
features: [focus]
tags: [consensus]
files: [web/src/render/effortstrip.ts]
tests: []
refs: [plan:sweep-2026-12-13-3, plans/sweep-2026-12-13-3/decisions/effort-strip-signature-home/decision.md]
supersedes: []
---
**Context.** Retiring the fake-DOM effort-strip test needed the strip's private rebuild signature exported as a plain function. The fake-DOM triage and the plan homed it in `sessions/effort.ts` beside the `EffortStripPart` type; maintainability review moved it back beside its builder, and the plan's named location then disagreed with the code.

**Options.** (A) Keep it in `render/effortstrip.ts`, exported, tested in `render/effortstrip.test.ts`. (B) Move it to `sessions/effort.ts` as the plan stated.

**Decision.** A, by consensus. The signature must change exactly when what `buildSentence` renders changes, so its owner is the builder's file, not the type's; it is a memo key, not a displayed derivation, so `sessions/` does not fit; and the other `dataset["signature"]` keys (`render/tilestabs.ts`, `render/railsections.ts`, `render/restartpanel.ts`) sit beside their builders.

**Consequences.** The plan's REQ-2 names `render/effortstrip.ts`. Unlike its siblings it is exported, only so its table test can call it.
