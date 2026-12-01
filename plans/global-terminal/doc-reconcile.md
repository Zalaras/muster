# Doc Reconcile: global-terminal

**Verdict**: reconciled
**Pack**: kb: pack 27090 words (budget 30000)
**Features derived**: global-terminal, terminal-links, views, surfaces, update, shortcuts (plan header: same; Touches: lifecycle, connection, usage)

## Claims

| Feature | Claim | Verified against | Action |
|---------|-------|------------------|--------|
| terminal-links | reveal list also covers jars, .fileloc, .inetloc | `internal/server/openpath.go:revealExtensions` | added (+ADR ref) |
| terminal-links | OSC 8 link clickable on tmux 3.4+, plain text on 3.2/3.3 | `web/src/terminal/pane.ts` linkHandler; kb:adr/terminal-links-osc8-needs-tmux-3-4 (user decision) | added (+ADR ref) |
| terminal-links / protocol | open-path 400 is `bad_request`; -open-cmd shared | `openpath.go:71`, `cmd/musterd/main.go:163` | verified, no edit (spec does not mention the flag) |
| views | three segments; Terminal per-window, never persisted; chord from Terminal returns to persisted view | `web/src/features/viewstate.ts:chooseView,toggleView` | reworded |
| views | "two peer views" sentence | — | replaced |
| shortcuts | chord from Terminal returns to persisted view; ⌥⌘G inert in Terminal | `viewstate.ts:toggleView`, `shortcuts.ts:newGroup` (terminalShown) | added |
| surfaces | links/copy pointer; global shell lifetime pointer | kb:spec/terminal-links, kb:spec/global-terminal | added |
| update | confirm names global shell as Terminal | `web/src/render/update.test.ts`, protocol `update.restart-impact` `globalShell` | reworded |
| globs | frontmatter values in amendment 1 | all present in specs | verified |
| protocol | `clear` frame in terminal.shell-ws, open-path | `docs/protocol.md` | already present, verified |

## Contradictions
None

## For the orchestrator
- [orchestrator] `docs/design/design-system.md` §4 heading still reads "The two views" (views spec still cites it by that name).
- [orchestrator] kb:adr/terminal-links-osc8-needs-tmux-3-4 is still `proposed`; flip at Completion.

## Checks
`make gen-kb`: all generated files fresh. `make check-kb`: 737 records, 32 features, 0 problem(s). Words (incl. frontmatter): terminal-links 334, views 225, shortcuts 252, update 564, surfaces 1041 (body within budget; check-kb passes).
