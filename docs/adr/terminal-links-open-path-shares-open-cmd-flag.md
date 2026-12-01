---
id: terminal-links-open-path-shares-open-cmd-flag
type: decision
status: accepted
date: 2026-12-01
summary: Opening a terminal link reuses the existing -open-cmd flag (default `open`), which already auto-opens the dashboard, rather than adding a second flag.
features: [terminal-links]
tags: [ux]
files: [cmd/musterd/main.go, internal/server/openpath*.go]
tests: []
refs: [plan:global-terminal, kb:adr/terminal-links-open-path-reveals-executables]
supersedes: []
---
**Context.** The plan asked for a new `-open-cmd <path>` flag, default `/usr/bin/open`, as the seam E2E records ⌘-clicked paths through. `musterd` already has a flag of that name, default `open`: the program it runs with the dashboard URL to auto-open the browser. Two flags cannot share a name.

**Options.** (A) Reuse the one flag for both uses. (B) Add a second flag under another name.

**Decision.** A. `-open-cmd` (default `open`) is passed to the server as its open command and runs `<cmd> <path>` to open and `<cmd> -R <path>` to reveal, besides `<cmd> <url>` for the dashboard. Found by daemon-impl during the global-terminal run.

**Consequences.** One seam isolates every program the daemon would launch on the Mac. A recording script passed as `-open-cmd` would also receive the dashboard URL if auto-open fired; E2E scratch daemons pass `-open=false`, so their record holds only link opens.
