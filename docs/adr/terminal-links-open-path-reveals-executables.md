---
id: terminal-links-open-path-reveals-executables
type: decision
status: accepted
date: 2026-12-01
summary: ⌘-clicking a path opens it through the daemon with the Mac's default app; apps, installers and executables are only revealed in Finder, never run.
features: [terminal-links]
tags: [security, ux]
files: []
tests: []
refs: [plan:global-terminal]
supersedes: []
---
**Context.** ⌘-clicking a path in any terminal opens it with macOS `open`. `open` launches an `.app` and runs a `.command` script, and the paths come from terminal output that Claude or any tool may print. One click would then start arbitrary code.

**Options.** (A) Open everything, as the prototype did. (B) Refuse executables outright. (C) Reveal executables in Finder and open everything else.

**Decision.** C. Revealed rather than opened: an app bundle (a directory ending `.app`), a regular file with any execute bit, or a file whose extension is, case-insensitively, one of `.app .command .tool .terminal .pkg .mpkg .workflow .action .prefpane .jar .fileloc .inetloc`. A symlink is classified by its target. Everything else that exists opens, with folders opening in Finder. The reply says which happened, and the notice reads `Opened` or `Shown in Finder`.

**Consequences.** A script someone meant to run takes one more step, which is the point. The open command sits behind a daemon flag, `-open-cmd`, so E2E records the call instead of opening real windows.
