# Render Tests: sweep-2026-12-13-3

**Plan**: sweep-2026-12-13-3
**Verdict**: pass
**Pack**: kb: pack 18824 words (budget 30000)

## Summary

Rows added: 4 (3 as steps in existing tests, 1 new test for a new fixture) | Passing: 92 of 92 in the four files | Failing: 0. One row not re-homed (tiles drag focus), see Implementation finding.

## Tests

| File | Test | Row | Status |
|------|------|-----|--------|
| `groups.spec.ts` | launch dialog Group row defaults... (step: reopened dialog lists the same options) | options "replaces rather than appends" | pass |
| `groups.spec.ts` | a selection of one reads in the singular... (step: `.cnt` node and its text node survive a 1.1 s tick) | selectbar "unchanged count not rewritten" | pass |
| `groups.spec.ts` | with nothing alive a selection leaves Stop... disabled and Remove... enabled (REQ-12) | selectbar Stop/Remove, `ended-pair` | pass |
| `notifications.spec.ts` | the dialog reopens on the tab last used (step: reopen does zero `muster.settingsTab` writes, observed by wrapping `Storage.setItem`) | settings #15 | pass |

## Fixtures used

- `groups-titled`, `ended-pair` (all sessions ended), `notifications`.

## Implementation Bugs

Finding (not a verdict change, row not added): tiles dragReorder "focus survives a drag". In `tiles-four`, a focused `.thead` button (Maximise) is NOT focused after `dragTileOnto`:
`Expected: focused; Received: inactive` at the post-drag `toBeFocused()` on `quad-3`'s Maximise button. The focus snapshot (`captureFocusedControl`) only tracks controls with `data-action` + `data-id` or a `data-session-id` root; tile header buttons carry neither, and no tile in the fixture holds a `button[data-action]` (second attempt: locator never resolved). The unit test only passed a hand-made snapshot through. Claim cannot hold today for header buttons; a decision for web-impl whether header buttons should be tracked. Not asserted.

## Handoff

None

## Notes

- Row 3 is a new test because it needs a different fixture; `dashboard.open` is once per test.
- No existing render tests were adapted or deleted.

## Test Run Output

```
render-lint: clean
Running 92 tests using 4 workers
  92 passed (24.6s)
```
(`npx playwright test -c playwright.render.config.ts render/tiles.spec.ts render/groups.spec.ts render/notifications.spec.ts render/surfaces.spec.ts`, after `make web-build`.)

## Orchestrator disposition (tiles drag-focus row)

Deleted under REQ-3 / answer 1 ("no observable effect"), not a bug fixed here: the snapshot only
tracks controls keyed by `controlKeyOf` (`web/src/render/focuskeep.ts:84-96`, `data-action`+`data-id`
or `data-session-id`), and no tile header control carries those keys, so in Tiles the handback has no
reachable subject today. The shared handback path is asserted in a browser by
`web/render/rail.spec.ts:1222-1228` (focused uncovered card still focused after a rail drag) and the
snapshot lifecycle by the `dragStep` table. Tracking tile header buttons is new behaviour: filed in
`proposed-backlog.md`.
