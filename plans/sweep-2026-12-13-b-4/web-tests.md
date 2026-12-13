# Web Tests: sweep-2026-12-13-b-4

**Plan**: sweep-2026-12-13-b-4
**Verdict**: pass
**Pack**: see `go tool kb pack --plan sweep-2026-12-13-b-4 --role web-tests`

## Summary

Tests created: 8 rows (one `it.each`) | Passing: 8 | Failing: 0 (suite 3644 passed; tsc, build clean)

## Tests

| File | Test Name | Criterion | What It Tests | Status |
|------|-----------|-----------|---------------|--------|
| `web/src/shortcuts.test.ts` | chordLabel derives every shown chord from the binding table | W1 | new-group ⌥⌘G, new-session ⌥⌘N, launch-parent-dir ⌘↑, toggle-view ⌘\, focus-neediest ⌥⌘0, find ⌘F, an unbound action and the empty string give "" | pass |

## Handoff Received

None

## Notes

- Replaced "the rail menu shows the ⌥⌘G chord" in `web/src/features/groupscopy.test.ts` by the W1 row; its `NEW_GROUP_CHORD` import is removed.
- `chordLabel` takes the action's type string (`ShortcutAction["type"]`); the plan says the page's spans hold `data-chord` = action type. `chordLabel` is now a direct import. Rows added for the unbound-action behaviour the impl Decisions name (returns "").

## Test Run Output

```
Test Files  126 passed (126)
Tests  3644 passed (3644)
```
