---
id: process-unit-lint-fails-on-dom-stand-ins
type: decision
status: accepted
date: 2026-12-13
summary: A hand-built DOM stand-in in any Vitest file fails unit-lint; a seam cast carries a reasoned `unit-lint: seam` comment.
features: []
tags: [pipeline]
files: [web/scripts/unit-lint.sh, docs/conventions.md, Makefile, .claude/skills/orchestrate/scripts/gates.sh]
tests: []
refs: [plan:sweep-2026-12-13-4, kb:adr/process-test-levels-journey-property-logic, kb:adr/shortcuts-match-event-code-in-pure-module, plans/_audit/test-audit-2026-12-12/fake-dom-triage/]
supersedes: []
---
**Context.** `unit-lint.sh` warned, never failed, on a Vitest file that hand-builds a DOM stand-in,
and only for files the branch changed, while 32 files did it (census, 2026-12-13). Sweep
sweep-2026-12-13 parts 1–3 retired the 25 real ones. The 7 left plus notify's stubs build no page:
`location` stubs, `document`/`window` stubs that only answer visibility, title and focus, and plain
records cast to a DOM type to feed a pure helper typed wider than it reads.

**Options.** (A) Keep warning. (B) Fail over the whole tree, and tell seams from stand-ins by
narrowing production parameter types and injecting seams. (C) Fail over the whole tree, and tell
them apart in the lint: drop `location`, count a `document`/`window` stub only in a file that names
a construction member, and let a cast that is a seam say so with `// unit-lint: seam <why>`.

**Decision.** C (the developer, at the sweep's one stop: false positives fixed in the lint's
patterns only, no production change). A warning let 32 files accumulate; with the census at 0 a
failure costs nothing today and stops the next one. A cast cannot be told from a stand-in by
pattern, so the escape needs a reason a reviewer can check; a bare `seam` still fails.

**Consequences.** `make web-lint` (so `make check` and the gates' web-lint) fails a stand-in in any
test file; the gates' `unit-dom` warn line is gone. `--census` stays the read-only listing and should
read 0. A reviewer checks that each `unit-lint: seam` reason is true of its cast.
