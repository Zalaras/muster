# Render Tests: sweep-2026-12-18-1

**Plan**: sweep-2026-12-18-1
**Verdict**: authored
**Pack**: kb: pack 5640 words (budget 30000)

## Summary

Red-first. Tests created: 3 | Passing: 0 | Failing: 3 (red, on assertions, as the plan's Proof expects)

## Tests

| File | Test Name | Criterion | What It Verifies | Status |
|------|-----------|-----------|------------------|--------|
| `diff.spec.ts` | an ⓘ after Branch says it compares with the default branch ... names the base (R1, REQ-3) | R1 | button "How Branch picks its base" after Branch; hover and focus show the text | red: button not visible |
| `diff.spec.ts` | reopening the viewer shows the scope last chosen ... (R2, REQ-4) | R2 | Branch stays pressed after Claude switch and reload | red: aria-pressed "false" |
| `diff.spec.ts` | a remembered scope with no changes still opens, reading No changes (R3, REQ-5) | R3 | Uncommitted pressed, No changes shown | red: aria-pressed "false" |

## Fixtures used

- `diff`: changes in both scopes (R2).
- `diff-branch-only`: empty Uncommitted, branch base `main @ <sha>` (R1, R3).

## Handoff

None

## Notes

No existing test replaced.

## Test Run Output

```
3 failed
  diff.spec.ts:386 viewer > an ⓘ after Branch ... (R1, REQ-3)   expect(info).toBeVisible() failed
  diff.spec.ts:411 viewer > reopening the viewer ... (R2, REQ-4) Expected "true", Received "false"
  diff.spec.ts:434 viewer > a remembered scope ... (R3, REQ-5)   Expected "true", Received "false"
```
