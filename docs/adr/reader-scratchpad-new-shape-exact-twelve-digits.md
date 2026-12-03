---
id: reader-scratchpad-new-shape-exact-twelve-digits
type: decision
status: accepted
date: 2026-12-03
summary: The 2.1.335 scratchpad shape is accepted only with exactly 12 ASCII digits as the folder under s/, as measured; a looser digit match was rejected.
features: [reader]
tags: [claude-code-format]
files: [internal/claudecode/files.go]
tests: []
refs: [plan:new-scratch-location-support, kb:adr/reader-scratchpad-accepted-by-shape-not-version]
supersedes: []
---
**Context.** From 2.1.335 the scratchpad folder is `<tmp>/claude-<uid>/s/<id>/scratchpad`; all 20 ids seen on the developer's machine were 12 ASCII digits. The adapter must decide how strictly to match `<id>`.

**Options.** (A) Exactly 12 ASCII digits. (B) Any non-empty run of ASCII digits.

**Decision.** A.

**Consequences.** A change to Claude Code's naming fails `make canary` and is examined through the red ritual instead of being absorbed silently. The cost is one more red canary if only the length changes.
