# Muster

Go daemon (`musterd`) + web dashboard (Vite + TypeScript, **no framework**) that manages
Claude Code sessions running in tmux. Personal tool for the developer, macOS only, single user.

## Knowledge — records, read through `kb`

Project truth is typed records under `docs/`, found with `go tool kb` — never by
browsing: `docs/adr/` (decisions; `accepted` binds, `proposed` is a plan's not-yet-landed
choice, `superseded`/`rejected` are history — don't re-litigate them or reintroduce cut
features), `docs/facts/` (**measured** Claude Code facts with the versions they hold on; they
beat Claude Code's official docs, which have been wrong), `docs/lessons/` (retro learnings,
per role), `docs/diagrams/` (system-wide mermaid diagrams; feature ones sit inline in the
feature spec), `docs/runbooks/`, `docs/features/<name>/` (one folder per feature; its `spec.md`
frontmatter is the registry), `docs/protocol.md` (the daemon↔UI contract, stable anchors) and
`docs/conventions.md` (settled code patterns — change it there first). `SPEC.md` is the
product spec; where an accepted ADR and SPEC prose disagree, the ADR is newer and wins. Every
`INDEX.md`, `contract.md`, `.claude/rules/*.md` and CLAUDE.md trailer marked GENERATED comes
from `make gen-kb` — never edit one. Start with `kb for <path>` (what governs a file) or
`kb pack --plan <name> --role <role>` (what a pipeline role needs); cite records as
`kb:<type>/<slug>`. `TODO.md` is the backlog; `docs/history/` is how things got here, never
current state.

## Commands

- `make help` lists everything: `build`, `check` (lint + unit + `check-kb`, which covers `refs`, +
  `check-render-fixtures`), `web-test`, `render-test`, `e2e`, `canary`, `web`.
- Frontend: `nvm use` in the repo root first (Node pinned 24.24.0); then work in `web/`.
- Dependency updates: `/deps` (developer-run only) — report, upgrade within each major, re-verify pins, try to drop overrides.

## Workflow — the build pipeline

Feature work goes through the multi-agent pipeline, not ad-hoc editing. Work whose requirements
cannot be written unseen starts with `/proto <name> "<desc>"`: a throwaway prototype on
`proto/<name>` the developer works until accepted, whose log feeds step 1 and whose code is never
landed (kb:adr/process-prototype-first-track).

1. `/spec <name> "<desc>"` — optional interview naming the features it touches and stating
   requirements as observable consequence → `plans/<name>/spec.md`, `Status: Approved`.
2. `/plan-work <name>` — interactive plan with protocol-contract delta, Testable UI
   Elements, a Doc Delta and an Automated Checks block → `plans/<name>/plan.md`. User approves.
3. `/orchestrate <name>` — in its own worktree, `../muster-<name>` on `plan/<name>`, made by
   `make worktree NAME=<name>` from the primary checkout (which stays on `main` for `/land`) and
   entered by the same session with `EnterWorktree` (no second session; `ExitWorktree` to land);
   runs e2e-specs (authoring) → daemon-impl ∥ web-impl →
   daemon-tests ∥ web-tests ∥ render-tests → e2e-validate → gates (orchestrator, once; E2E scoped to the plan's
   specs) → review-work ∥ review-browser ∥ review-maintainability (Opus; merged into one computed
   verdict) → doc-reconcile → Final Validation (the one full E2E sweep), with fix waves and
   `orchestration-state.json` resume. Only a merged review verdict of `approved` reaches
   doc-reconcile, and only its `reconciled` plus a green full sweep completes the run.
4. `/fix --bugs | --tweaks | #N … | "<title>" … [--max N] [--parallel N] [--batch-size N]` — the small
   track as a sweep over `## Bugs` and `## Tweaks`: research every entry in parallel, **one stop** for every
   diagnosis and question, batches (same file → same batch; four by default), then
   `scripts/sweep.py` runs each batch as a fresh `claude -p "/fix-batch <sweep> <n>"` in its own
   worktree — red test → green, gates, the reviewers the diff needs, reconcile, Final
   Validation, retro — and squash-merges each completed branch onto local `main`, ticking its
   entries. A batch never asks; a missed question fails it with the question written out, and
   `resume` re-runs it. Then `/land --sweep <sweep>`.
5. `/work-status [name]` — where things stand.
6. `/triage [N|--all|--audit]` — pulls open GitHub issues into `TODO.md` (a `bug` under
   `## Bugs`, anything else under `## Tweaks`, with a validated summary and labels) and audits the two lists. An issue is triaged iff its
   `issues/N` link is in `TODO.md` or `docs/history/todo-done.md`; triage never closes an
   issue, and commits its `TODO.md` edit (`docs(triage): …`, no push).
7. `/land <name>` — squash-merges the approved `plan/<name>` branch to `main` with a
   conventional subject carrying `closes #N`, pushes (cutting a release, which closes the
   issues), and deletes the branch. `/land --sweep <sweep>` is the one push for a sweep the
   loop already landed, with every batch's proposals put to the developer.
8. `/retro <name>` — run in the session that ran `/orchestrate`, once it completes and before
   step 7's `/land` merges the branch away: names what the run cost and proposes the smallest
   pipeline-doc change (net ≤ 0 lines) that would have prevented it, or says nothing needs
   changing. Commits `docs(retro)` on the plan branch, riding its squash merge.

Boundaries the pipeline enforces (also binding outside it): impl agents never edit
tests; test agents never edit implementation; nobody changes the daemon↔UI protocol
(`docs/protocol.md` / a plan's Protocol Contract; `docs/features/*/contract.md` is generated
from it by `make gen-kb`, never edited) unilaterally; every agent leaves the
tree compiling; claims need evidence (paste the failing output, don't assert) — and
claimed *effects* need measurement (the `ls -l` or the observed DOM, not the diff). A
`blocked`/`implementation-bug` verdict naming a real obstacle is a good outcome; the failure is
a green verdict hiding one. Never `sleep`, poll, or go idle waiting on a backgrounded command — the
harness wakes only the **main session**, so agents run gates in the foreground (kb:lesson/subagent-never-woken-by-harness).

The pipeline buys parallel daemon∥web tracks behind a protocol contract. Use `/orchestrate` when
the work changes the daemon↔UI protocol, adds a feature spec, or adds a UI surface that needs a
Testable UI Elements table; every other change to the shipped artifact (`docs/conventions.md`
§ Commits) is `/fix` (kb:adr/process-fix-sweep-soft-batch-cap). Work that releases nothing —
`tools/`, `internal/triage`, `kb.yaml`, skills, agents, docs — is a plan and a commit.

## Hard rules

- All Claude-Code-format knowledge (hook payloads, status-line JSON, CLI flags,
  transcript paths) lives in `internal/claudecode/` — never let it leak into other
  packages. If a fix wants to leak outward, the boundary is being violated.
- NEVER derive session state by parsing terminal output — hooks, the status line, and (for
  interrupts only, which emit no hook) the transcript's interrupt line (kb:adr/lifecycle-interrupt-read-from-transcript).
  tmux `capture-pane` is a test oracle and display source, never a state source.
- Hook delivery is best-effort, at-most-once, unordered, and carries no timestamps:
  design for loss, assign `seq` at ingest, return 200 immediately and process
  asynchronously, use 1–2 s hook timeouts (never 5).
- Session identity keys on the tmux target, never Claude's `session_id` (`/clear` mints
  a new one in the same pane).
- tmux ALWAYS via a dedicated socket (`tmux -L muster`, or a per-test socket) — never
  the user's default server. Sizing: `pty.Setsize` **and** `resize-window`;
  `resize-pane` exits 0 and silently no-ops on single-pane windows (kb:adr/surfaces-shared-attach-single-pty).
- NEVER read or modify `~/.claude/settings.json` / `settings.local.json` — the developer's
  live sessions depend on them. Isolation is always a project-scoped
  `.claude/settings.json` in a scratch repo. `CLAUDE_CONFIG_DIR` breaks subscription
  OAuth — do not use it.
- Any test or spike that launches a real `claude` burns the developer's real subscription:
  always pass the pinned test model, `--model "$(make -s test-model)"` (one file holds it,
  `internal/claudecode/claudecodetest/testmodel.json`; never write the id out), keep prompts
  trivial ("say hi"), and kill the session when done — an orphan keeps burning.
- Never log hook payloads (they contain prompt text) anywhere world-readable.
- Never `git config user.*` in this repo **or any worktree of it** — worktrees share
  `.git/config`. Scratch repos are `git init` in a
  temp dir, or pass `-c user.name=… -c user.email=…` per command; `.githooks/pre-commit`
  refuses a repo-local override.

## Testing bar

A test lives at the cheapest level that falsifies it (kb:adr/process-test-levels-journey-property-logic):
journeys across the live daemon are E2E (real daemon, scratch repo); what the display shows for a
state is a render test (`web/render/`, fixtures generated from the daemon, no daemon running); logic
(state machine, reconcile, JSON merge) is unit-tested. `make canary` gates any Claude Code version bump — run it
through `/claude-code-upgrade`; the ritual it follows is `docs/claude-code-versions.md`.

## Doc upkeep (end of every session)

- Work item finished → tick it and move its block from `TODO.md` to `docs/history/todo-done.md` (same heading).
- Decision made or changed → an ADR in `docs/adr/` (one decision each; `accepted` on `main`,
  `proposed` on a plan branch — `/orchestrate` flips it at Completion). Superseding one sets
  `supersedes`; never edit an accepted ADR's decision.
- Measured Claude Code fact learned → a fact record in `docs/facts/` with the version it was
  measured on (`verified`) and the test that guards it (`guard`).
- Lesson learned (a cost with a cause) → a lesson record in `docs/lessons/` via `/retro`, never
  a sentence in an agent file.
- Behaviour changed that a feature spec describes → `docs/features/<name>/spec.md` and
  `docs/protocol.md` say what is true **now**, via `/doc-reconcile` (the pipeline runs it as a
  step). Edit the sentence, delete what stopped being true; never append history.
- Code changed whose diagram `kb for <path>` names → the diagram (record or inline in the
  spec) is updated in the same commit, or it is now wrong.
- Then `make gen-kb && make check-kb`; generated files ride the same commit as the record.
