---
name: boundary-audit
description: "Whole-repo audit for capabilities with more than one owner: two read-only agents (dashboard, daemon) find code living in one feature but used by others and functionality written in more than one place, then one stop files every finding into TODO.md on the developer's answers. Run when /land says it is due."
argument-hint: "[--since <report>]"
allowed-tools: Read, Write, Edit, Grep, Glob, Bash, Agent
---

> Maintainer note: the per-change rules (docs/conventions.md § Design: one owner per concept, a
> second user gets its own owner, an extraction moves every copy) only see a diff. This is the
> whole-repo pass that catches what got past them (kb:adr/process-boundary-audit-and-import-warning).
> The first one is `plans/_audit/isolation-2026-12/report.md`.

Run from the primary checkout on `main`. It edits nothing but its report and, at the end,
`TODO.md`.

## 1. The previous report

`ls -d plans/_audit/isolation-*/report.md | sort | tail -1` (or `--since`). Read its findings and
note the TODO entries filed from it that are still open (`rg -n 'isolation-' TODO.md`).

## 2. Two read-only agents, one message

`general-purpose`, one for `web/src` (+ `web/*.html`) and one for the Go daemon (`cmd/`, `internal/`).
Each is told, verbatim as needed:

- **Read only**: no edits, no commits, no builds; `rg`, reads and `git log` only.
- **The measure** is conventions § Design's ownership rules, judged by the boundary, not by drift or
  bugs — a copy that still agrees is a finding.
- **Look for**: a module owned by one feature (folder `CLAUDE.md` **Owns**/**Features**, `go tool kb
  owners`) imported by another; two call sites chaining the same shared helpers; the same rule,
  constant, wording, storage key, path computation, timeout or plumbing (popover, hover tip, dialog,
  socket, page boot) written in more than one place; a hand-rolled copy of something an owner
  already provides; Claude Code format outside `internal/claudecode`; a test helper or locator
  copied between `web/e2e/helpers/` and `web/render/helpers/` instead of re-exported. Web: also run
  `go tool kb owners` over the import graph. Go: `go list -f '{{.ImportPath}}: {{join .Imports " "}}' ./...`.
- **Skip** what the previous report already lists and is still open in `TODO.md` (give them the
  list), `tools/` (standalone developer tools) and the Claude Code wire shapes the TypeScript E2E
  helpers may spell (kb:adr/ingest-wire-shaped-fixtures-via-claudecodetest).
- **Per finding**: title; `file:line` for every copy with pasted `rg` evidence; consumers; drift seen or
  "none yet"; the commit that made the second copy (`git log --format='%h %ad %s' --date=short`);
  the proposed owner (folder + entry point). Ranked by maintenance cost. Plus a short "checked and
  fine" list for coverage. Under 900 words; never assert without evidence.

## 3. The report

Spot-check the top claims of each agent yourself (the `rg` they cite). Write
`plans/_audit/isolation-<YYYY-MM-DD>/report.md` in the shape of the previous one: the causes behind
the findings, a table per side (finding, drift, since, proposed owner), new vs carried, and what was
checked and fine. Commit it alone: `docs(audit): boundary audit <date>`.

## 4. One stop, then file

In plain words, one line per finding: what is written twice (or lives in the wrong feature) and
the owner it should have. Every finding is proposed (feedback: boundaries, not symptoms); the
developer answers per number — yes, not doing, or a changed wording. File each yes at the end of
`## Tweaks` (`## Bugs` when the drift already shows to a user; `## Enhancements` when it changes the
protocol) as `- [ ] **Title** — what is in more than one place. Expected: one owner … From the
boundary audit (\`plans/_audit/isolation-<date>/report.md\`). Filed <date>.` — symptom and expected
behaviour, no cause or line numbers. Commit `docs(todo): file the boundary audit's findings`.
Then offer `/fix` over them.
