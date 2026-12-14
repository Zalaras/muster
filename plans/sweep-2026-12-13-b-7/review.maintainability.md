# Maintainability review: sweep-2026-12-13-b-7

**Plan**: sweep-2026-12-13-b-7
**Verdict**: approved
**Cycle**: 1
**Pack**: kb: pack 18071 words (budget 30000)
**Scope**: 6 files from `git diff main...HEAD -- cmd internal web/src ':!*_test.go' ':!*.test.ts'` (5 Go files plus the generated trailer of `internal/server/CLAUDE.md`)

## Files

| File | Siblings opened | design: line | Size warnings | Result |
|------|-----------------|--------------|---------------|--------|
| internal/opener/opener.go (new) | internal/tmux/preflight.go (the shape it says it matches), internal/server/notifybrowser.go, internal/locate/spotlight.go, internal/atomicfile, internal/pathutil | yes ("leaf stdlib-only package; shape matches `tmux.Preflight`/`preflighter`") | none | Minor 1 |
| cmd/musterd/open.go | main.go, preflight.go, stdin.go | covered by the opener line | none | pass |
| cmd/musterd/main.go | open.go, preflight.go | n/a (one-line flag default) | funlen ×2 (`parseFlags`, `runDaemon`), filelen 586 > 500; no reason given | Minor 2 |
| internal/server/openpath.go | notifybrowser.go, locate.go, server.go:240 | covered by the opener line | none | pass |
| internal/server/note.go | ingest.go:20, locate.go:17-20, diffreview.go:119 | no `design:` line needed (a constant, explained by kb:adr/notes-request-bounded-by-own-cap) | none | pass |
| internal/server/CLAUDE.md | — | generated trailer (`make gen-kb`) | none | pass |

**Reuse check (question 1 and 8, reverse).** `rg -n 'exec\.Command' --type go cmd internal -g '!*_test.go'` lists one remaining runner of the open program, the new owner:

```
internal/opener/opener.go:20:		return exec.CommandContext(ctx, name, args...).Run()
internal/locate/spotlight.go:34 … internal/server/notifybrowser.go:75 … (mdfind, lsof/ps, git, tmux, gh — other programs, each with its own seam)
```

`rg -n '"open"|opener\.|openCmd' --type go cmd internal -g '!*_test.go'` shows the flag default (`cmd/musterd/main.go:177`) and both callers (`cmd/musterd/open.go:20`, `internal/server/openpath.go:49`) now go through `internal/opener`; no `"open"` literal for the program is left in `cmd`/`internal`. The extraction moved both in-scope copies (§ Design "An extraction moves every copy"). The two callers sit in two features (connection, terminal-links) and the owner is its own package, per § Design "A capability with a second user gets its own owner".

**Shared state (question 3).** None introduced. `opener.Run` builds a fresh `runner` per call; `openDashboard`'s goroutine captures only immutable arguments and the logger.

**Layering (question 4).** `server.go:240` is unchanged (`register(s, newOpenPathFeature(cfg.OpenCmd, nil, cfg.Logger))`); the `main.go` change is a flag default. No composition-root logic. `internal/opener` imports only the stdlib.

## Issues

### Critical

### Major

### Minor
1. **[daemon-impl]** `internal/opener/opener.go:9-12` exports `Timeout`, which nothing outside the package reads (`rg -n 'opener\.Timeout' --type go cmd internal` returns nothing; the package's own test hard-codes `10*time.Second`). The `design:` line says the shape matches `tmux.Preflight`/`preflighter`, but that sibling keeps its bound unexported and on the seam: `const preflightTimeout = 2 * time.Second` (`internal/tmux/preflight.go:15`) and `timeout time.Duration` as a `preflighter` field (`:28`). The divergence has no reason in Decisions (§ Design "Match the siblings"). A fix must leave the package's exported surface holding only what a caller uses, or state in Decisions why `Timeout` is public.
   id: internal/opener/opener.go:Timeout:exported-without-caller-diverges-from-preflighter | confidence: 70
2. **[daemon-impl]** `cmd/musterd/main.go` is a touched file with three size warnings in the gates' `21-size.log` (`parseFlags` 58 > 40 statements, `runDaemon` 48 > 40, file 586 lines > 500), and `daemon-implementation.md` `## Decisions` gives no reason for them (§ Design "Size is read, not obeyed"; kb:adr/process-size-linters-warn-never-fail). The warnings predate the branch (main has 585 lines; this branch adds one import line), so the fix is a reason line in Decisions that says so and holds. It is not a split.
   id: cmd/musterd/main.go:size-warn:no-reason-in-decisions | confidence: 85

### Notes
1. **[note]** `kb:diagram/daemon-components` does not show `internal/opener` or its two import edges (`cmd/musterd → internal/opener`, `internal/server → internal/opener`). It belongs under "Shared primitives" beside `atomicfile`/`pathutil` (no internal imports), and the prose list of shared primitives above the diagram should name it. This is for doc-reconcile.
2. **[note]** Outside the scope: `tools/runs/main.go:57` still runs `open` on its URL through its own `output` helper, a third copy of the idea that `internal/opener` now owns. `tools/runs` is a separate developer-tool binary, not shipped, and the plan names it. If it is ever brought onto the owner, it is a small extraction proposal for the run.
3. **[note]** `internal/opener` builds its production run func as an inline closure in `newRunner`. Its siblings name theirs (`runCommand` at `internal/tmux/preflight.go:42`, `runBrowserCommand` at `internal/server/notifybrowser.go:74`). This is taste and needs no change.
4. **[note]** `internal/server/openpath.go` keeps its own `openRunner` seam above `opener.Run`, which is right. The server tests need a no-fork injection point, and the timeout and default-program rules are now tested once, in `internal/opener`, instead of per caller. One consequence: with a zero-value `Config{}`, the `open_cmd` log field at `openpath.go` logs `""` where it used to log `open`, because the default now applies inside `opener.Run`. Production always passes the flag default, so this only reaches test logs.
