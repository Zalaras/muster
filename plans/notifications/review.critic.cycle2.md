# Review critic: notifications

**Cycle**: 2
**Range**: 6e6b521b3c03ad8b6098307bd4e0e4bf4ab90f7f..HEAD
**Read**: 11 findings across code, browser, maintainability

## Struck

| id | part | reason the diff contradicts it | hunk |
|---|---|---|---|
| docs/adr/notifications-memory-recorded-per-transition.md:Decision:silent settle unstated | code | The range already adds the sentence the finding asks for to the ADR's Decision (commit d4872cb6). | `docs/adr/notifications-memory-recorded-per-transition.md:18` `+**Decision.** B. ... is recorded silently, and so is every change that moves a session's current event without notifying (a resume, a death after shutdown has quiesced notifications), so the row always equals the session's current event` |

## Kept
10 findings stand; no comment on them.
