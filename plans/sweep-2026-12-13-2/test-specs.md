# E2E Test Specs: sweep-2026-12-13-2

**Plan**: sweep-2026-12-13-2
**Mode**: validate (attempt 1) — step lines only, no new journeys
**Pack**: kb: pack 28355 words (budget 30000)
**Decisions read**: none (no `decisions/` directory)
**Verdict**: pass
**Tests created**: 0 (lines added to 3 existing tests)
**Live run**: 23/23 passing (`make e2e SPECS='e2e/masthead-indicators.spec.ts e2e/update.spec.ts'`)

## Tests

| File | Test Name | Criterion, Requirement | What It Verifies | Live run |
|------|-----------|------------------|------------------|----------|
| web/e2e/update.spec.ts | a newer release badges Settings, … Update swaps the binary … (step "clicking Update swaps the on-disk binary…") | E1, REQ-4 (gap 1), REQ-3 | `#settings-update` has `aria-busy="true"` after the `Downloading` line and no longer after `Updated to v…` | 23/23; soak 140/140 (N=10) |
| web/e2e/update.spec.ts | Update and restart keeps both Claude sessions … (step "Update and restart reloads the page…") | E1, REQ-3 | the `Updated to v${NEW_VERSION}.` banner carries `.neutral` | same run |
| web/e2e/update.spec.ts | `musterd -update` while the daemon runs is detected within one tick … | E1, REQ-3 | a restart confirm left open closes when the daemon is killed (`app.on("status")` → `restartConfirm.close()`, features/update.ts:111) | same run |
| web/e2e/masthead-indicators.spec.ts | an update restart that outlasts the banner's 30 s window turns the dot from pending to red … | E1, REQ-5 (pending→down) | across pending→down the `.sr-only` word node is the same node, receives 0 mutations, while data-health and title are observed changing (≥2 host writes proves the observer is live) | same run; soak 90/90 (N=10) |

## Deleted Tests

None.

## Fixture Changes

No changes needed. `updateSection` (helpers/update.ts) was already exported and is now imported.

## Coverage

| Requirement | E2E |
|-------------|-----|
| REQ-3 (b rows: section aria-busy pair, banner `.neutral`, confirm close-on-daemon-down, open-twice, masthead #3) | the four rows above; open-twice deleted, see Notes |
| REQ-4 | update.spec.ts "clicking Update swaps…" step |
| REQ-5 (pending→down) | masthead-indicators.spec.ts pending→red test |

## Repairs

None. No assertion was deleted, skipped, or weakened.

## Notes

- **Open-twice (update.test.ts "open() twice does not re-showModal") — deleted, no E2E line.** Code path: `initRestartConfirm().open` (web/src/render/update.ts) guards `if (!elements.dialog.open) elements.dialog.showModal()`. In a real DOM the guard is a no-op: measured in the Chromium the harness uses, `d.showModal(); d.showModal()` on one `<dialog>` does not throw and leaves `open === true`. The button that calls `open` sits inside the Settings dialog, which is inert behind the open modal confirm, so a user cannot trigger it twice either. web-tests may delete the unit test on this citation.
- **Masthead #3 wording.** The plan says "rewrites only the word". The pending and down descriptions both carry the word `reconnecting…` (features/connectionhealth.ts:18, :23); only data-health and title change. The old unit test pinned exactly that ("keeps the same word and so does not touch it"), so the E2E step asserts the word node is untouched while the other two fields change.
- Close-on-daemon-down went in the `-update` test because that test reaches an enabled Restart now without a restart of its own and its daemon is torn down at the end; killing there disturbs no later step.
- Red proof of the `wordWrites === 0` absence by breaking `renderConnectionStatus` was not run: the task forbids editing `web/src`. The observer's liveness is proven in the same test instead (`hostWrites >= 2`), and the word node's observer uses the same option set that any `textContent` write triggers.
- Soak: masthead-indicators 90/90 (55.2 s), update 140/140 (5.4 m).

## Test Run Output

```
Running 23 tests using 4 workers
  23 passed (37.7s)
```

## Fix Attempt 1 (review cycle 1)

Review Major 1 `[e2e-specs]`: the Settings-button attribute removal was only checked on a dev install that never sets the attributes, so it could not fail.

- web/e2e/update.spec.ts, step "unchecking the toggle clears the badge and available version; …": after `settingsBadgeDot` goes hidden, added `not.toHaveAttribute("aria-label")` and `not.toHaveAttribute("data-update")` on the Settings button. The step before asserts both are present (`aria-label="Settings, update available"`, `data-update="available"`), so the pair now goes shown to cleared and fails if `renderSettingsBadge`'s removal branch is deleted. No new test; no assertion removed or weakened.
- The red proof by breaking `renderSettingsBadge` was not run: the task forbids editing `web/src`. The earlier step in the same test proves both attributes are set before the uncheck.
- The `web/render/update.spec.ts` dev-install lines stay as the render-level pin that nothing badges there.
- Run: `make e2e SPECS='e2e/update.spec.ts'` -> `14 passed (34.9s)`.

