# E2E Test Specs: sweep-2026-12-13-b-2

**Plan**: sweep-2026-12-13-b-2
**Mode**: authoring (red-first)
**Pack**: kb: pack 25965 words (budget 30000)
**Verdict**: authored
**Tests created**: 0 new tests; 2 existing journeys extended by a step each
**Live run**: 36/38 passing across the two files (both reds are the red-first proofs; the 36 are the unchanged tests of the two files)

## Tests

| File | Test Name | Criterion, Requirement | What It Verifies | Live run |
|------|-----------|------------------------|------------------|----------|
| web/e2e/claude-restart.spec.ts | two idle behind sessions restart in place from the readout panel and a current bystander is untouched (E1, ...) — steps "while the restart request is held, both restarting cards' menus show Stop… disabled (REQ-5)" and "once the request settled, a restarted card's menu enables Stop… again (REQ-5)" | E1, REQ-5 (e4 restart) | `POST /api/sessions/restart` held with `page.route`; after confirm each restarting card's menu has Stop… disabled; after release and restart, enabled | ran-red-at-authoring — `Locator: getByRole('menu').getByRole('menuitem', { name: 'Stop…', exact: true })  Expected: disabled  Received: enabled` (claude-restart.spec.ts:120) |
| web/e2e/groups.spec.ts | Delete group… with Stop and remove them removes every member, stops the live ones first and leaves another group's sessions alone (REQ-5, I3, E7) — step "while the delete request is held, a member card's menu shows Stop… disabled (REQ-6)" | E1, REQ-6 (e4 group delete) | `DELETE /api/groups/<id>` held; after confirming Stop and remove them, the live member's card menu has Stop… disabled; release, then the test's existing assertions follow unchanged | ran-red-at-authoring — `Expected: disabled  Received: enabled` (groups.spec.ts:466) |

Both stop on the "Stop… is disabled" assertion while the request is held, as the plan's Proof names. The filtered re-runs each end `1 failed`; the first, unfiltered run of the two files ended `2 failed, 36 passed`.

## Deleted Tests

None.

## Fixture Changes

No changes needed. `cardMenu`, `cardMenuItem` and `openCardMenu` come from the existing `helpers/rail-menu` re-export.

## Coverage

| Requirement | E2E Tests |
|-------------|-----------|
| REQ-5 | two idle behind sessions restart in place ... (E1) |
| REQ-6 | Delete group… with Stop and remove them removes every member ... (E7) |

## Handoff

None.

## Test Run Output

```
claude-restart.spec.ts:51  ... Error: expect(locator).toBeDisabled() failed
  Locator:  getByRole('menu').getByRole('menuitem', { name: 'Stop…', exact: true })
  Expected: disabled
  Received: enabled
groups.spec.ts:418  ... › while the delete request is held, a member card's menu shows Stop… disabled (REQ-6)
  Expected: disabled
  Received: enabled   (34 × locator resolved, unexpected value "enabled")
```

## Notes

The restart step is in the existing E1 journey (two idle behind sessions rather than the plan's "one"), so no sibling test pays a second launch. The hold is released inside `confirmAndCapture`'s confirm callback so the helper still captures the request and response. After green, the held-request steps need no change.
