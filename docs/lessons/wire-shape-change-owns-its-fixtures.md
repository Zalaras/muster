---
id: wire-shape-change-owns-its-fixtures
type: lesson
status: active
date: 2026-10-05
summary: A required key added to the snapshot forced fixture repairs in two features outside the plan's header; the gate refused them until the developer widened it.
features: []
tags: [pipeline]
roles: [planner, orchestrator]
files: []
tests: []
refs: [plan:groups, plans/groups/decisions/features-header-widened/decision.md, kb:adr/process-features-header-widens-for-forced-fixture-repairs]
---

**What happened.** The groups plan added two required snapshot keys. Two other features' tests
built that snapshot literally, and the features-scope gate refused their repairs until the
developer widened the header.

**What changed.** Unit tests take a shared wire shape from a factory and `make web-lint` fails one
that spells it out, so those no longer break.

**What a plan still owns.** Three E2E specs state the daemon's whole answer, literal on purpose,
and the impact report lists a spec only when it quotes a changed route or message type, so it can
miss them. Check them by hand when the Protocol Contract adds a key, and name the owning feature
in the header:

- `web/e2e/shell.spec.ts` (surfaces) — the whole empty-daemon `/api/state` snapshot: a new
  snapshot, usage, prefs or update key edits it.
- `web/e2e/views.spec.ts` (views) — the whole prefs object: a new prefs key edits it.
- `web/e2e/terminals.spec.ts` (surfaces) — each terminal route's reply, key by key: a new reply
  key edits it.

A new Session key touches none of them.
