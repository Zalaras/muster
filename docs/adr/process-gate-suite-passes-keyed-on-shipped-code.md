---
id: process-gate-suite-passes-keyed-on-shipped-code
type: decision
status: accepted
date: 2026-12-03
summary: The gate ledger keys a suite's PASS on the shipped product's code alone, so a docs or developer-tooling commit reuses every suite.
features: []
tags: [pipeline, testing, user-decision]
files: [.claude/skills/orchestrate/scripts/gates.sh, .claude/skills/orchestrate/scripts/gates_test.py]
tests: []
refs: [kb:adr/process-e2e-full-sweep-once-after-approval, plan:new-scratch-location-support]
supersedes: [process-gate-suite-passes-keyed-on-code]
---
**Context.** The ledger keyed suites on everything outside the documents, so pipeline tooling
counted as code. Landing new-scratch-location-support (2026-12-03), the retro's `gates.sh` edit
and a `tools/versions` fix committed after Final Validation discarded every suite PASS, and the
`--main` gate re-ran the race suite, the render sweep and the whole E2E suite: 22 minutes for a
tree whose shipped code Final Validation had already proven.

**Options.** (A) Keep tooling in the suite key. (B) Key suites on the shipped product's code:
drop `.claude/`, `scripts/`, `spikes/` and the `tools/` programs, keeping `tools/renderfix`,
which writes the render fixtures from the server code.

**Decision.** B, the developer's call: only the shipped product matters to the gate. The suite
key is the tree without `plans/`, `docs/`, `spikes/`, `.claude/`, `scripts/`, every `tools/`
program but `renderfix`, the root-level documents and every nested `CLAUDE.md`; markdown under a
code directory stays in. The Go documents and their guard, and the whole-tree key for every other
command, are unchanged.

**Consequences.** A tooling change alone no longer re-runs the Go tests of the `tools/` programs
inside `make test-race` until shipped code changes or the ledger expires; `make check` and a
`--fresh` gate still run them. A new
`tools/` program counts as shipped code until it is listed in `SUITE_EXCLUDE`.
