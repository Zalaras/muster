# Decision: reveal-launchers

**Reached by**: user decision
**Date**: 2026-12-01
**Review item**: cycle 1, code, Decision item 1 — `internal/server/openpath.go:revealExtensions:jar runs via open`

## Question

Should the open-path reveal list also cover `.jar`, `.fileloc` and `.inetloc`, which macOS `open`
runs or follows (a `.jar` via Jar Launcher where Java is installed; a location file can point at
a local executable)?

## Options

- (A) Keep the plan's nine extensions and narrow the contract's "It never runs the target" to the listed kinds.
- (B) Add `.jar` (and `.fileloc`, `.inetloc`) to `revealExtensions` and to the contract and ADR list.

## Outcome

**B.** The developer chose to reveal `.jar`, `.fileloc` and `.inetloc` in Finder rather than open
them, keeping the contract's promise that a ⌘-click never runs the target. Landed by the
orchestrator in `docs/protocol.md` (open-path), the plan's REQ-13 (amended inline) and
kb:adr/terminal-links-open-path-reveals-executables; recorded as
kb:adr/terminal-links-open-path-reveals-launchers. daemon-impl adds the three extensions to
`revealExtensions` in review cycle 1's fix wave; daemon-tests covers them in wave 2.
