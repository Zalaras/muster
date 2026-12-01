# Web Tests: Global terminal and terminal links

**Plan**: global-terminal
**Verdict**: pass
**Pack**: kb: pack 25305 words (budget 30000)

## Summary

Tests created: ~90 new/changed cases across 11 files | Passing: 3605 (whole suite, 127 files) | Failing: 0
`npx tsc --noEmit` clean, `npm test` green, `npm run build` green.

## Tests

| File | Test Name | What It Tests | Status |
|------|-----------|---------------|--------|
| `features/viewstate.test.ts` | shownView / chooseTerminal / chooseView / toggleView | Terminal sends no prefs patch; patch only when view differs from persisted; toggle from Terminal returns to persisted | pass |
| `terminal/links.test.ts` | stripLineSuffix, isOpenableUrl, findPathLinks, linkHint, openPathNotice | `:line[:col]` drop, http(s)-only, absolute/`~/` paths only, no match in URLs / relative / lone `/`, notice texts | pass |
| `terminal/copy.test.ts` | selectionToCopy, copySelection | empty/whitespace copies nothing; clipboard refusal silent | pass |
| `api/globalshell.test.ts` | ensureGlobalShell, openPath | decode, malformed bodies, 409/500/400/404 envelopes | pass |
| `terminal/overlay.test.ts` | shellEnded overlay | text and 4001 -> endedKind | pass |
| `terminal/shellkeys.test.ts` | isClearChord | Cmd+K only | pass |
| `render/masthead.test.ts` | renderViewSwitcher / renderDensityControl | Terminal pressed alone; density hidden in Terminal | pass |
| `render/update.test.ts` | renderRestartImpact, initRestartConfirm | `Terminal` named first and counted | pass |
| `api/update.test.ts` | fetchRestartImpact | `globalShell` boolean required | pass |

## Handoff Received

- `render/masthead.test.ts`: added `terminalButton` to the fake elements; new Terminal-pressed and density-hidden cases.
- `render/update.test.ts`: all call sites take a `RestartImpact` via an `impact()` helper; two new global-shell cases.
- `api/update.test.ts`: fixtures gain `globalShell`; new true / missing / non-boolean cases.

## Notes

- `features/globalterminal.ts` needs `requireElement` DOM and a pane; its behaviour (ensure, reattach, focus, ended-click) is covered by render/E2E (`e2e/global-terminal.spec.ts`), not unit tests. Its pure decisions are small enough to live inline; no implementation-bug raised.
- `pane.ts` link/copy wiring is DOM and xterm; its pure halves are tested above.
- Impl handoff reports 15 E2E failures in terminal-links.spec.ts from a spec locator defect (`row.hover()` intercepted by `.xterm-screen`); that is e2e-validate's, not mine.

## Test Run Output

```
 Test Files  127 passed (127)
      Tests  3605 passed (3605)
```
