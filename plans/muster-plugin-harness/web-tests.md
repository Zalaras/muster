# Web Tests: Muster plugin harness

**Plan**: muster-plugin-harness
**Verdict**: pass
**Pack**: kb: pack 29338 words (budget 30000)

## Summary

Tests created: 63 new cases in 3 new files and 3 extended files, plus 4 adapted files | Passing: 3919 (whole suite, 140 files) | Failing: 0

`npx tsc --noEmit`, `npm test` and `npm run build` all exit 0.

## Tests

| File | Test Name | Criterion | What It Tests | Status |
|------|-----------|-----------|---------------|--------|
| `src/api/launch.test.ts` | launchSession sends plugin: true/false; resumeFromList sends plugin: true/false | W1 | request body carries `plugin` on New and Resume | pass |
| `src/api/launch.test.ts` | decodes lastPlugin / past-session plugin; rejects missing, string, number | W1 (REQ-15) | boolean-or-null decode, all-or-nothing | pass |
| `src/features/launchrestore.test.ts` | initialRestore / defaultRestore over 16 touched combos; repoRestore lastPlugin map | W1 (REQ-10) | `plugin` restored only when untouched; null -> off | pass |
| `src/features/launchpluginchoice.test.ts` | pluginForPick, pluginHint | REQ-13, REQ-14 | switch and hint per pick and tab | pass |
| `src/protocol/session.test.ts` | plugin: carries true/false; rejects undefined/null/string/number | REQ-4 | required boolean on Session | pass |
| `src/features/actionsunread.test.ts` | shows no error ... when the daemon answers 409 not_idle | W2 | dispatch markUnread leaves `#action-error` untouched on 409 | pass |
| `src/features/actionsunread.test.ts` | sends unread false for markRead | W2 | dispatch seam | pass |

## Handoff Received

- `src/api/launch.test.ts`: PastSession literals gain `plugin`, repo literals gain `lastPlugin`.
- `src/features/launchpastlist.test.ts`: `makeSession` helper gains `plugin: null`.
- `src/features/launchrestore.test.ts`: Repo gains `lastPlugin`; Touched gains `plugin`; combos widen to 16; expectations include `plugin`.
- `src/sessions/testfixtures.ts`: `makeSession` gains `plugin: false` (the impl log said write refused for web-impl).

## Notes

- W1's last step (switch state to request) lives in `launch.ts` DOM code (`plugin.checked()`); the unit tests pin the api serialisation and the restore logic. The switch-to-request journey is E1 in E2E.
- W2 is unit-tested by mocking the DOM seams of `initActions` (`../dom`, `../render/actionerror`, `../render/confirm`); no E2E covers `409 not_idle` (test-specs.md says Vitest only).
- No `dupl` repetition kept.

## Test Run Output

```
 Test Files  140 passed (140)
      Tests  3919 passed (3919)
```

## Fix Attempt 1

Pre-review fixes: launchrestore.test.ts reformatted by Biome (19404caf; make web-lint exit 0), and plan ids removed from five test comments (criterion ids stay in the Tests table). No design, size or doc-delta lines.
