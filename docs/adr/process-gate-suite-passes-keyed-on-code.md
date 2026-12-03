---
id: process-gate-suite-passes-keyed-on-code
type: decision
status: superseded
date: 2026-12-01
summary: The gate ledger keys a suite's PASS on the code alone, so a docs-only commit re-runs the docs checks and reuses every suite, the full E2E sweep included.
features: []
tags: [pipeline, testing, user-decision]
files: [.claude/skills/orchestrate/scripts/gates.sh, .claude/skills/orchestrate/scripts/gates_test.py, .claude/skills/orchestrate/SKILL.md]
tests: []
refs: [kb:adr/process-e2e-gates-scoped-full-sweep-once-at-completion, kb:adr/process-gates-run-once-by-orchestrator-before-review, kb:adr/process-cycle-gates-affected-only, plan:gate-run-cost]
supersedes: []
---
**Context.** The ledger keyed every PASS on the whole working tree, so any commit discarded all
of them. In the global-terminal run (2026-12-01) the cycle-2 gate ran the whole E2E suite green;
the commits after it changed only docs and plan files, and Final Validation still re-ran every
suite: 29 minutes of gates behind a 22-minute wait for the gate lock. A docs-only fix to a red
kb check likewise re-ran the Go tests and the render sweep.

**Options.** (A) Keep one whole-tree key. (B) Key suites on the tree outside `plans/`, as the
completion record does. (C) Key suites on the code alone, with the documents a test reads named.

**Decision.** C. A build, lint, test, render or E2E command is keyed on the tree without `plans/`,
`docs/`, the prose under `.claude/`, the root-level documents and every nested `CLAUDE.md`;
markdown under a code directory stays in, since it is test data. Go commands add the documents a
Go test reads (`README.md`, `docs/conventions.md`), and a fast check fails when a test climbs to
a document that is not listed. Every other command keeps the whole-tree key. B was not enough:
the commits between an approved review and Final Validation are mostly under `docs/`.

**Consequences.** Final Validation after a full-sweep cycle gate and docs-only commits costs the
docs checks and the race suite. A cycle whose e2e line was scoped still pays the one full sweep.
A test that starts reading a document must be listed or the guard goes red. A document read by
a web test would not be caught by the guard; none is today.
