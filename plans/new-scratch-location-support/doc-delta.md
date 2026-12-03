# Doc Delta — new-scratch-location-support

Seeded from plan.md `## Doc Delta`, amended by the orchestrator after review cycle 1 (code Major 1, code Major 2). The implementation logs carry no `doc-delta:` lines beyond the plan's.

**reader** — becomes true:
- `docs/features/reader/spec.md` § Scratchpad cites both kb:fact/scratchpad-dir-per-session-id and kb:fact/scratchpad-dir-under-s-folder (the new fact record, now on the branch) for the folder's shape.

**reader** — stops being true:
- nothing in the spec (the section never states the shape; it already says the daemon keeps the folder the current Claude session id named).

**protocol** (`docs/protocol.md`, `scratchpadDir` comment, ~lines 1862-1864) — stops being true:
- "Only a well-formed value moves it: absolute, clean, last element "scratchpad", parent named for the hook's session_id." — the parent need not be the session id any more.

**protocol** — becomes true:
- A well-formed value is absolute, clean, last element "scratchpad", and either has its parent named for the hook's session_id (through Claude Code 2.1.334) or sits at `s/<exactly 12 ASCII digits>/scratchpad` (from 2.1.335); both are accepted on every daemon, by path shape. The comment's fact citation names both kb:fact/scratchpad-dir-per-session-id and kb:fact/scratchpad-dir-under-s-folder. The example value may stay old-shape or become new-shape; either is accepted.
