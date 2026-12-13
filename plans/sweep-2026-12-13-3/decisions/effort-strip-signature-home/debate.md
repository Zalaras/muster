# Debate: effort-strip-signature-home

### Turn 1 — advocate-a (argument)

Opening, so no opponent point yet to steelman. The strongest case for B that I can see: REQ-2 names `src/sessions/effort.ts` for `effortStripSignature` (plan.md:85, :108), the fakedom-c triage chose it "beside `EffortStripPart`" (fakedom-c.md:164), and the log records the move as `design:`, not `deviation:`. That case says a plan's named location should be followed unless it is formally deviated from.

Why A is right:

1. **What the function is.** It is a DOM memo key: `renderEffortStrip` writes it to `strip.dataset["signature"]` and skips `replaceChildren` when it matches (render/effortstrip.ts:23-26). Its one caller is that builder. `sessions/CLAUDE.md` scopes sessions to "every derivation the views display". A memo key is not displayed. The sibling memo keys all sit with their builders in `render/`: `tilestabs.ts:56`, `railsections.ts:120`, `restartpanel.ts:54`. `conventions.md` § Design says "Match the siblings … or says in Decisions why it diverges". B would diverge, and no Decisions line gives a reason. The triage's reason, "beside `EffortStripPart`", is not one. `render/effortstrip.ts:2` already imports that type, so A puts the key next to its type's consumer. B puts it next to its type's producer.

2. **One owner per concept** (§ Design). The key is correct only if it tells apart everything `buildSentence` renders, which is `bold` and `text` (effortstrip.ts:4-11). In my judgement, keeping the key and `buildSentence` in one 27-line file is one owner. B splits that contract across two directories, so a change to how a part renders has to remember a file in `sessions/`.

3. **The plan's own pattern for the same kind of extraction is A.** REQ-2 puts every other builder-only pure helper beside its builder in `render/`: `dragStep` in `render/dragreorder.ts`, `anchoredPosition`/`pointPosition` in `render/anchored.ts`, `radioChoice`/`adjacentTab` in `render/settings.ts` (plan.md:82-85). `effortStripSignature` is the one exception, and the plan gives no reason for it. A makes REQ-2 consistent with itself.

4. **REQ-2's substance is met under A.** REQ-2 asks for "plain exported functions with table tests", with the DOM writers calling them "and behave as before" (plan.md:80, :87). The function is exported (effortstrip.ts:13), and its table is at `render/effortstrip.test.ts:18-24`. W3 runs `src/render/`, so it covers that table, and W1 and W3 pass (review.md:67, :69). review-work marks REQ-2 `pass` (review.md:28).

5. **Cost.** A is the approved cycle-2 tree and needs no change. B re-opens an approved branch to restore a placement that maintainability already flagged once (cycle1 Minor 3), and it would need a Decisions reason that nobody has written yet.

### Turn 2 — advocate-b (concession)

Steelman of A: `effortStripSignature` is a DOM memo key with one caller, `renderEffortStrip` (effortstrip.ts:23-26). To be correct it must tell apart every field `buildSentence` renders (effortstrip.ts:4-11). Keeping it in the same 27-line file gives that contract one owner. It also matches the three `dataset["signature"]` siblings in `render/`, and REQ-2's substance (exported, table-tested, W1/W3 green) is met.

Before conceding, I tested the best version of B:

- **"Beside `EffortStripPart`" as one owner** (fakedom-c.md:164). This fails. The key does not have to agree with the type's fields. It has to agree with what the builder reads, and the builder is in `render/`. A field added to the type that `buildSentence` ignores should not change the key. A field `buildSentence` starts reading must change it, and that edit happens in `render/effortstrip.ts`. A's point 2 holds.
- **The plan as written.** REQ-2 does name `src/sessions/effort.ts` (plan.md:85, :108). But the plan gives no reason for that home, and `conventions.md` § Design asks for one when code diverges from its siblings. The process gap is real: the log says `design:` where a `deviation:` line was warranted. The remedy for that gap is a log line, not moving the code.
- **`render/CLAUDE.md`'s "A DOM-free … decision lives in `features/`, not here."** That rule names `features/`, not `sessions/`, so it gives B no support. Maintainability cycle-1 Note 1 already sends that rule's drift to doc-reconcile.

Two corrections, so the record is accurate:

- Option B's wording, "the only memo key outside `render/`", holds only for `dataset["signature"]` keys. `features/restart.ts:116` already keeps a placement memo `signature` in a controller closure. It is a different kind of key, so it does not rescue B.
- A's point 3 overstates slightly. REQ-2 also puts builder-called helpers outside `render/`: `tileFooter` and `tileChromeModel` in `sessions/card.ts`, and `notifyStackTop` in `features/notify.ts` (plan.md:80-87). The distinction still favours A. Those helpers produce displayed text or a displayed position, which fits `sessions/CLAUDE.md`'s "derivations the views display". A memo key is not displayed.

I concede: A's argument that the signature's correctness contract is with `buildSentence`, not with `EffortStripPart`. That makes `render/effortstrip.ts` its one owner (§ Design "One owner per concept"), consistent with its `dataset["signature"]` siblings. B would split that contract across two directories with no reason given.
