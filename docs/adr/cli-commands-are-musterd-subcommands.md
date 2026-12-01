---
id: cli-commands-are-musterd-subcommands
type: decision
status: accepted
date: 2026-12-01
summary: The command-line client is subcommands of the musterd binary, not a second binary; with no command word musterd starts the daemon as before.
features: [cli, connection]
tags: [user-decision]
files: []
tests: []
refs: [plan:cli-wrapper]
supersedes: []
---
**Context.** A command-line client over the daemon's HTTP API needs a name to type. The release
builds one binary, the installer places one file and the self-updater replaces one file.

**Options.** (A) A second binary beside the daemon's. (B) Command words on the existing binary:
a first argument that is a command runs the client, anything else starts the daemon.

**Decision.** B, the developer's choice. The release, the installer and the self-updater stay as
they are, and the client can never be a different version from the daemon binary on disk.

**Consequences.** A first argument that is neither a flag nor a known command becomes a usage
error; before this it was ignored and the daemon started. A command word must come first, so a
daemon flag ahead of one is refused too. A client command runs before any daemon startup step:
no tmux check, no data directory write.
