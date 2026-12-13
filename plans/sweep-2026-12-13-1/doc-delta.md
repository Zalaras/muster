# Doc delta: sweep-2026-12-13-1

From the plan: **No doc change.** No behaviour changes; the four extractions (`lastPinnedSessionId`,
`controlKeyOf`, `tipAction`, `sizenoteState`) stay in their own modules and no module moves directory.

No impl or test log carries a `doc-delta:` line.

To verify: kb:diagram/web-components depicts changed files (render/focuskeep.ts, focusview.ts,
hovertip.ts, sessions.ts and test files). Expected: still true, since no module was added, moved or
re-layered and no import edge changed.

## Diagrams

kb:diagram/web-components: unchanged — compared the import lines of every changed web/src file against main: only test-file imports changed, no non-test import edge was added or removed, and no module was added, moved or re-layered; all changes sit inside the render/ node.
