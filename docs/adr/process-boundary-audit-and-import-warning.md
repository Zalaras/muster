---
id: process-boundary-audit-and-import-warning
type: decision
status: accepted
date: 2026-12-14
summary: /boundary-audit sweeps the repo for multi-owner capabilities, /land says when one is due, and size-warn flags cross-feature dashboard imports a branch adds.
features: []
tags: [pipeline, user-decision]
files: [.claude/skills/boundary-audit/SKILL.md, .claude/skills/land/SKILL.md, .claude/skills/retro/SKILL.md, .claude/skills/orchestrate/scripts/size-warn.sh, .claude/skills/orchestrate/scripts/xfeat-imports.py, .claude/agents/review-maintainability.md, docs/conventions.md]
tests: []
refs: [kb:adr/process-second-user-extracts-owner, kb:adr/process-extraction-moves-every-copy, kb:adr/process-size-linters-warn-never-fail]
supersedes: []
---
**Context.** The 2026-12-13 isolation audit (`plans/_audit/isolation-2026-12/report.md`) found 25 capabilities with more than one owner. The ownership rules adopted the same day act only when an agent reads them during a change, and every review sees only a diff. Measured before choosing a tool: jscpd over production `web/src` found 3, 7 and 26 clones at 100/10, 70/7 and 50/5 tokens/lines, none of them an audit pair — the copies were of ideas, rewritten as copied; Go's `dupl` missed the Go findings too. All 219 dashboard files have a kb owner and 442 cross-owner imports exist, mostly into platform modules, so only imports a branch adds are a usable signal.

**Options.** (A) Rely on the per-change rules. (B) Extend text-clone detection to production code. (C) Add a whole-repo audit on a cadence plus a warning on added cross-feature imports.

**Decision.** C, the developer's choice; B was rejected on the measurement above. `/boundary-audit` repeats the two-agent audit and files its findings on the developer's answers; `/land` prints a reminder once ten releasing commits have landed since the newest report. `xfeat-imports.py`, run by `size-warn.sh`, warns on each dashboard import a branch adds from another feature's code — `features/`/`render/` files by kb owner, other folders by their `CLAUDE.md` **Features** line, root modules, `api/` and `protocol/` exempt — and never fails. Go is left to the audit: it found no Go feature package importing another's internals. Its unit tests are `.claude/skills/orchestrate/scripts/xfeat_imports_test.py`, run by `make hooks-test`. A missing jscpd install is now a counted warning, not a NOTE, after it went unnoticed.

**Consequences.** The import warning would have caught about four of the 25 findings when they were made; the audit remains the net for copied ideas. Each audit costs two read-only agents and one stop.
