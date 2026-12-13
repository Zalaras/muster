# Doc delta: sweep-2026-12-13-3

From the plan: **No doc change.** No behaviour changes; the extractions (`tileFooter`,
`tileChromeModel` in sessions/card.ts; `radioChoice`, `adjacentTab`, `dragStep`, `anchoredPosition`,
`pointPosition`, `effortStripSignature`, `launchFooterView`, `resumeFooterView`, `pastHeadText` in
their render/ modules; `notifyStackTop` in features/notify.ts) sit in existing modules and no module
moves directory. The one placement decision is recorded as kb:adr/focus-effort-strip-signature-beside-its-builder.

No impl or test log carries a `doc-delta:` line (web-implementation.md: `doc-delta: none.`).

## Diagrams

kb:diagram/web-components: unchanged — the import lines of every changed non-test web/src file
(features/notify.ts, render/{anchored,dragreorder,effortstrip,launch,launchpast,settings,tiles}.ts,
sessions/card.ts) are identical to main's: no edge added or removed, no module added, moved or re-layered.
