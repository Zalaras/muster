# E2E Test Specs: sweep-2026-12-13-3

**Plan**: sweep-2026-12-13-3
**Mode**: validate (small track, REQ-3 E2E rows)
**Pack**: not used (small track)
**Verdict**: pass
**Tests created**: 0 (two existing tests extended, no new journey)
**Live run**: 28/28 passing (`make e2e SPECS='e2e/plain-shell.spec.ts e2e/rename.spec.ts'`)

## Tests

| File | Test Name | Criterion, Requirement | What It Verifies | Live run |
|------|-----------|------------------------|------------------|----------|
| web/e2e/plain-shell.spec.ts | typing exit closes the shell socket and swaps the visible surface back to Claude (E6, REQ-8) | REQ-3 (surfaceseg "indicator removed once activity returns to none") | The shell runs `sleep 2; exit`: the segment's `span.shellact` reads `data-act="busy"`, then, once the socket has closed and Claude is showing, has count 0 | ran-green |
| web/e2e/rename.spec.ts | renaming a live tile's header updates that tile, ... (E11, E12) | REQ-3 (tiles #22 "skips the title write while renaming") | With the tile rename field holding typed text, a SessionStart and a status-line post with a new `session_name` are persisted and the session's wire title becomes it; the field keeps focus, its value, its node identity (tagged) and the header stays undraggable; Enter then commits as before | ran-green |

Step choice for row 1: no step in plain-shell.spec.ts went busy at all (E1's :89/:104 only check a never-busy shell), so the nearest step that ends a shell, E6 (`exit`), was extended: its command became `sleep 2; exit` so the shell is busy first and then gone. The typed command is the only change to existing lines; every old assertion is kept.

## Deleted Tests

None.

## Fixture Changes

No changes needed (rename.spec.ts reuses `envelopedSessionStart` / `envelopedStatusLineFull` as the mainhead step at :124 does).

## Coverage

| Requirement | E2E Tests |
|-------------|-----------|
| REQ-3 surfaceseg busy -> none | plain-shell.spec.ts E6 |
| REQ-3 tiles #22 | rename.spec.ts E11/E12 |

## Repairs

None. No assertion was deleted, skipped, or weakened.

## E2E Implementation Bugs

None. Both claims passed on the current code.

## Handoff

None.

## Test Run Output

```
e2e-lint: clean

Running 28 tests using 4 workers
····························
  28 passed (19.8s)
```

## Notes

Not soaked (small track, not requested).

## Fix Attempt 1 (review cycle 1)

**Mode**: fix (attempt 1). **Verdict**: pass. **Live run**: `make e2e SPECS='e2e/rename.spec.ts'` 7/7 passing.

Minor 2 [e2e-specs]: the mid-edit step in rename.spec.ts "renaming a live tile's header ... (E11, E12)" could not fail without the `if (!isEditingName)` guard in `render/tiles.ts`. It now also asserts, after the status post and while the field is open, that the editing tile's `.ctxinfo` (found by session id, since the title text is a field value) contains the posted `77%`. That readout is written after the skipped title write, so a throw from `requireElement("button.rename", nameEl)` leaves it at "ctx unknown". No assertion was deleted, skipped or weakened; the three focus, value and identity assertions and the draggable check are unchanged.

Proof, run in a throwaway copy of the worktree under the gate lock (other agents hold uncommitted edits to `web/src` in this tree, so the guard was never touched here; `git diff` on `web/src/render/tiles.ts` shows only their `buildCardViewModel` change):

- Guard removed in the copy (`if (!isEditingName) {` became `{`), `make e2e-run SPECS='e2e/rename.spec.ts'`: red, 6 passed 1 failed:
  `Locator: article.tile[data-session-id="1"] .ctxinfo`, `Expected substring: "77%"`, `Received string: "ctx unknown"` at rename.spec.ts:288.
- Guard restored in the copy (`diff` against the real tree's tiles.ts empty): 7 passed.
- Real tree, `make e2e SPECS='e2e/rename.spec.ts'`: `7 passed (9.3s)`.

Copy deleted afterwards.
