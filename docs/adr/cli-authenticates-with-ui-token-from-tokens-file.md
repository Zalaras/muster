---
id: cli-authenticates-with-ui-token-from-tokens-file
type: decision
status: accepted
date: 2026-12-01
summary: The client reads the daemon's address and UI token from the data dir's tokens file and sends the dashboard's cookie; there is no CLI token.
features: [cli, connection]
tags: [auth, user-decision]
files: []
tests: []
refs: [plan:cli-wrapper, kb:adr/ingest-separate-token-in-url-path, kb:adr/connection-auth-cookie-named-by-port]
supersedes: []
---
**Context.** Every UI route takes only the auth cookie, whose value is the UI token. The daemon
rewrites a private tokens file in its data directory on every start, holding the dashboard
address and that token.

**Options.** (A) A third token for the client, sent as a bearer header, which needs a new auth
path and a protocol change. (B) The client reads the tokens file and sends the same cookie the
dashboard does.

**Decision.** B, the developer's choice for this step. The daemon and the protocol do not change.

**Consequences.** The daemon cannot tell a command from a dashboard click, so anything that needs
that distinction — a session cap, marking what a client launched — waits for a token of its own.
The threat model is unchanged: whoever can read the tokens file could already open the
dashboard. A second daemon is chosen by its data directory, and the cookie is named for the port
in that directory's file. The file outlives the daemon, so a refused connection is reported as
the daemon not running.
