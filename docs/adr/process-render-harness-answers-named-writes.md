---
id: process-render-harness-answers-named-writes
type: decision
status: accepted
date: 2026-12-12
summary: A render test opts into one named API write with dashboard.allowWrite and asserts what was sent; every other write still answers 404.
features: []
tags: [testing, pipeline]
files: [web/render/helpers/harness.ts, web/render/helpers/diff.ts, web/render/CLAUDE.md, .claude/agents/render-tests.md, .claude/agents/e2e-specs.md, docs/conventions.md]
tests: []
refs: [kb:adr/process-render-harness-diff-writes-default-404, kb:adr/process-render-fixtures-generated-from-daemon, kb:adr/process-test-levels-journey-property-logic, kb:adr/process-tests-grow-by-rows-and-shrink-by-replacement, plans/_audit/test-audit-2026-12-12/audit-e2e.md]
supersedes: []
---
**Context.** The render harness answers every unmocked `/api/**` with `404`, and its CLAUDE.md
said a test that needs a write to succeed is a journey. So UI behaviour that issues one PUT or POST
(a chord that creates a group, a drag that sends an order, a view switch) had nowhere to go but
E2E: a daemon, a page and a launch per test (the 2026-12-12 audit, gap 9 and §2.2, estimates
100–130 such tests). The diff viewer's render tests already answered their review writes with
`204` by hand (kb:adr/process-render-harness-diff-writes-default-404).

**Options.** (A) Keep writes E2E-only. (B) The harness answers writes by default. (C) A test opts
into a named write; the harness answers that method and path only, and records every write the page
sent.

**Decision.** C. `dashboard.allowWrite(method, path, { status, body })` answers one write route
(`*` is one path segment); `dashboard.writes()` lists every non-GET `/api/**` request with its
parsed body. The default stays `404`, so a test that forgets the opt-in cannot pass on a write that
never succeeded. UI behaviour that issues one write and reads nothing from the daemon after it
except a fixture frame is a render test: it asserts what was sent, and any state after it comes
from `dashboard.send` with a frame a fixture recorded. The journey that proves the daemon applies
the write stays E2E, once per write.

**Consequences.** `diff.ts` answers the review writes through `allowWrite`. The ⌥⌘G chord test
(from `groups-focus.spec.ts`) and the manual-order drag focus test (from `terminal.spec.ts`) moved
to `web/render/`. A reply body is built from an object a fixture recorded, never a hand-written state.
A behaviour that needs a state no fixture holds after the write stays E2E until a scenario
records it.
