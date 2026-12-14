---
id: connection
type: spec
status: active
date: 2026-09-12
summary: Token and cookie auth, the /ws hello and snapshot, protocol version, connection banner, Claude version readout.
features: [connection]
tags: [auth, security]
go: [cmd/musterd/**, internal/clientauth/**, internal/opener/**, internal/server/server*.go, internal/server/respond*.go, internal/server/nullable*.go, internal/server/auth*.go, internal/server/ws*.go, internal/server/state*.go, internal/server/bgloop*.go, internal/server/claudeversion*.go, internal/server/staticserve_test.go, internal/server/fakes_test.go, internal/server/helpers_test.go, internal/server/renderfix*.go, internal/store/renderfix.go, internal/webui/**]
web: [web/src/features/connection*.ts, web/src/ws*.ts, web/src/protocol/**, web/src/api/**, web/src/app*.ts, web/src/dom*.ts, web/src/main.ts, web/src/popout/**, web/src/connection/**, web/src/render/banner*.ts, web/src/style.test.ts, web/render/helpers/harness.ts, web/render/helpers/hosts.ts, web/render/helpers/geometry.ts, web/render/helpers/fixture-lookup.ts, web/render/harness.spec.ts, web/render/connection.spec.ts, web/render/helpers/connection.ts]
e2e: [web/e2e/auth.spec.ts, web/e2e/resilience.spec.ts, web/e2e/claude-version.spec.ts, web/e2e/embedded.spec.ts, web/e2e/helpers/daemon.ts, web/e2e/helpers/db.ts, web/e2e/helpers/fixtures.ts, web/e2e/helpers/gatelock.ts, web/e2e/masthead-update-dot.spec.ts, web/e2e/helpers/connection.ts, web/e2e/helpers/prefs.ts, web/e2e/helpers/ws-frames.ts]
protocol: [transport, ws, ws.hello, ws.snapshot, ws.claude-code]
refs: [kb:adr/connection-ui-token-reusable-not-one-time, kb:adr/ingest-separate-token-in-url-path, kb:adr/connection-commands-http-ws-push-only, kb:adr/connection-whole-object-session-upserts, kb:adr/connection-banner-only-after-first-hello, kb:adr/connection-protocol-bumps-only-on-shape-change, kb:adr/connection-installed-claude-classified-never-refused, kb:adr/connection-claude-version-watched-and-pushed, kb:adr/connection-claude-version-readout-short-unknown-fixed-width, kb:adr/connection-dashboard-embedded-in-binary, kb:adr/connection-missing-web-build-fails-fast, kb:adr/connection-dashboard-auto-opens-on-terminal, kb:adr/surfaces-tmux-preflight-at-startup, kb:adr/theme-banner-tokens-not-rose, kb:adr/connection-health-dot, kb:adr/connection-health-dot-hues-kept, kb:adr/connection-dot-red-during-update-confirmation, kb:adr/update-restart-reloads-dashboard, kb:adr/stack-http-stdlib-net-http, kb:adr/stack-websocket-coder, docs/design/ux-flows.md]
---
Connection is the daemon's front door and the dashboard's link to it.

## Transport and auth

The daemon binds `127.0.0.1` on `-port`, else the profile's saved port (`<data-dir>/port`),
else 8765; on a terminal it offers to save a differing flag-given port, and saving
`-port default` clears it. It serves the dashboard, UI API, state and terminal WebSockets,
ingest and an unauthenticated health check (`kb:anchor/transport`, `kb:anchor/http`). The dashboard is embedded in the binary; a
directory flag overrides it for development, and a binary with neither exits at startup
naming both remedies (kb:adr/connection-dashboard-embedded-in-binary,
kb:adr/connection-missing-web-build-fails-fast).

Two random tokens are generated at first run and kept in the kv table. The UI token is
carried in the launcher's URL and exchanged at `GET /auth` for a strict same-site,
HTTP-only cookie named by the daemon's port, so two daemons on one host never sign each
other out (kb:adr/connection-auth-cookie-named-by-port); the token stays valid at that
endpoint for the install's life (kb:adr/connection-ui-token-reusable-not-one-time). Every API, socket and static request
without the cookie is refused, and a WebSocket upgrade with a foreign Origin is rejected.
The ingest token is separate and lives in the hook URL path
(kb:adr/ingest-separate-token-in-url-path). Nothing else authenticates: the accepted
residual risk is same-user malware reading the token file, which could read Claude
Code's credentials anyway. Secrets stay out of any file Muster writes into a
repository, and hook payloads are never logged where they are world-readable.

## The state stream

Commands travel over HTTP; the WebSocket pushes state one way
(kb:adr/connection-commands-http-ws-push-only). On every connect the server sends
`kb:anchor/ws.hello`, then `kb:anchor/ws.snapshot`, then live deltas; there is no replay.
The hello carries the protocol version, the daemon version and the latest Claude Code
classification (`unknown` also covers "not checked yet"). The snapshot is the same object as `GET /api/state`. A dashboard tab's upgrade carries `?tab=<id>` (8-64 of A-Za-z0-9-), the id the daemon targets a `notify` at (kb:spec/notifications); the `doc.html` pop-out sends none. Sessions arrive as
whole objects and the client sorts them (kb:adr/connection-whole-object-session-upserts).
The protocol version bumps only when an existing field changes shape
(kb:adr/connection-protocol-bumps-only-on-shape-change); a client that does not know the
version shows a fatal "reload the dashboard" state.

## What the dashboard shows

The masthead's status readout is a health dot: yellow while connecting before the first hello
and during the dashboard's own update restart, green when connected, red once the connection is
lost. Its word (`connecting…`, `connected`, `reconnecting…`) is screen-reader text and its detail
is on hover; its colours are the dedicated `--health-ok`, `--health-pending` and `--health-down`
tokens (kb:adr/connection-health-dot, kb:adr/connection-health-dot-hues-kept). A socket lost
after a hello raises the full-width daemon-down banner, on its own banner tokens, until a hello
returns, except after an update restart, when the banner reads as updating (kb:spec/update). The
dot agrees with the banner, except that a socket lost during the confirmation banner's ≤ 3 s is
red beside the neutral banner (kb:adr/connection-banner-only-after-first-hello,
kb:adr/theme-banner-tokens-not-rose, kb:adr/connection-dot-red-during-update-confirmation,
docs/design/ux-flows.md "Degraded and honest states").
Masthead controls are disabled while down. One client module owns reconnection with backoff.
The reader pop-out (`/doc.html`) shares the same rule and the same connection state: it
reads `connecting…` until its own first hello and follows the dashboard's live theme
broadcasts (kb:adr/connection-banner-only-after-first-hello, kb:spec/reader).

The masthead's Claude Code readout renders the classification of the installed version
against the verified range: unknown as the words "claude unknown" with the hover text "The
Claude Code version check failed or hasn't completed yet", verified plainly, below and above
with a warning glyph and hover text; the daemon serves identically in all four
(kb:adr/connection-installed-claude-classified-never-refused, kb:spec/canary). The readout
keeps one 18ch width whatever it shows (the notice label `claude 2.1.316→318`), right-aligned,
so the masthead controls beside it do not move when it changes live; in the notice shape the
version-warning glyph sits outside the box, clear of the Settings control
(kb:adr/connection-claude-version-readout-short-unknown-fixed-width).
When a live session runs an older Claude Code than the installed one, the readout becomes a
button with a neutral dot (`claude <oldest>→<installed patch>` when major.minor match, e.g.
`claude 2.1.316→318`, else `claude →<installed>`; `claude ↻N queued` while restarts wait),
opening a panel with Ignore and Restart… (kb:spec/actions); Ignore lasts for the tab and the
installed version (kb:adr/restart-notice-is-the-claude-version-readout).
The readout updates live: the daemon checks the version in the background once it is serving,
re-checks whenever the `claude` binary file changes (a stat every 30 s; `claude --version` runs
once per new identity, bounded at 30 s) and pushes each new result in a `claudeCode` message
(`kb:anchor/ws.claude-code`, kb:adr/connection-claude-version-watched-and-pushed). A daemon that
cannot resolve `claude` logs "could not resolve the claude binary; keeping the last claude code
version result" once per unresolved stretch, not on every look; the line carries the held
result's status (and installed version when one is held). A `claude --version` that fails or is
unparseable logs "could not determine claude code version".

## Startup

tmux is checked before anything else and a missing or broken one is fatal
(kb:adr/surfaces-tmux-preflight-at-startup). When stdin is a real terminal the daemon opens
the dashboard in the browser through a tokenised URL (kb:adr/connection-dashboard-auto-opens-on-terminal).

## Scale and platform

Three to six concurrent sessions, one user, one machine, localhost. The daemon survives
the dashboard closing; sessions survive the daemon (kb:spec/lifecycle).
