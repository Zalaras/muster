# Render Tests: sweep-2026-12-13-b-3

**Plan**: sweep-2026-12-13-b-3
**Verdict**: pass
**Pack**: kb: pack 19019 words (budget 30000)

## Summary

Tests created: 1 step | Passing: 1 | Failing: 0

## Tests

| File | Test Name | Criterion | What It Verifies | Status |
|------|-----------|-----------|------------------|--------|
| `notes.spec.ts` | step "a link in the rendered note opens in a new tab (R1, REQ-4)" inside the R9 malformed-frontmatter test | R1 | a note holding `[x](https://example.com)` renders a link with target=_blank and rel containing noopener | pass (green on today's tree, as a pin) |

## Fixtures used

- `notes` — the notes-plain session.

## Handoff

None

## Notes

Pin only, no absence assertion and no reader link assertion (developer's ruling). The step extends the existing R9 test; its note text gained one link paragraph.

## Test Run Output

```
render-lint: clean
23 passed (10.7s)
```

## Fix Attempt (review cycle 1)

Review Major 1 (edge case 1 untested): added `reader.spec.ts` "a pop-out opened with a missing or malformed session query shows the unknown-session notice (R2, REQ-6)". It loads `doc.html` with no query, `?session=`, `?session=not-a-session-id` and `?path=a.md`, and asserts the `role=status` "unknown session" notice is visible each time (positive assertion only; no socket-absence check).

The implementation Fix Attempt is a refactor and adds no user-facing display behaviour; I agree, so nothing else was asserted. No tests deleted.

Run (`make web-build`, then the plan's R2 command): `150 passed (49.7s)`. The gate lock was not taken.
