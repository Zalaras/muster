---
id: process-render-sweep-holds-gate-lock-exclusively
type: decision
status: accepted
date: 2026-12-01
summary: A render sweep and the wave-2 gate that runs one hold the gate lock exclusively; only unit-test runs and wave-1 gates hold it shared.
features: []
tags: [testing, pipeline, user-decision]
files: [web/playwright.render.config.ts, web/e2e/helpers/gatelock.ts, Makefile, .claude/skills/orchestrate/scripts/gates.sh]
tests: [TestRunBusyCombinations]
refs: [kb:adr/process-playwright-runs-exclusive-on-machine, kb:adr/process-render-fixtures-generated-from-daemon, kb:lesson/concurrent-e2e-across-worktrees-goes-red, docs/conventions.md]
supersedes: []
---
**Context.** The render tier was given the gate lock shared on the reasoning that it starts no
daemon and no tmux, so it could run beside unit tests
(kb:adr/process-render-fixtures-generated-from-daemon); that pairing was never measured. On
2026-12-01 two pipelines ran in two worktrees. One tree's wave gates, holding the lock shared,
ran `make check` and `make test-race` and went red twice on timing tests in packages its branch
never touched (`internal/gitutil`, `internal/tmux`, `cmd/musterd` startup bounds). Load average
was 79, with four headless Chromium workers from the other tree at the top of the process list.
The same tree was green in its next run with the machine quieter. What the other tree was running
was not identified beyond those processes; a render sweep is the Playwright run a shared holder
admits.

**Options.** (A) Leave it and re-run a red gate. (B) `make test-race` exclusive, render shared —
a wave gate holding the lock shared would then refuse its own `make test-race`. (C) The render
sweep exclusive, and the wave-2 gate with it because it runs one.

**Decision.** C, the developer's choice. Both Playwright configs hold the lock exclusively from
`globalSetup`; `make render-test` takes it exclusively; `gates.sh --wave 2` holds it exclusively
and `--wave 1` stays shared. This replaces the shared-lock clause of
kb:adr/process-render-fixtures-generated-from-daemon; the rest of that record stands.

**Consequences.** Two trees' wave-2 gates queue instead of overlapping, as do a render sweep and
another tree's unit tests; a busy lock exits 75 and is re-run. Open: two `make test-race` runs
side by side, and a wave-1 gate's authored `make test-race` beside another tree's unit tests,
are still shared and still unmeasured.
