---
id: terminal-links-open-path-reveals-launchers
type: decision
status: accepted
date: 2026-12-01
summary: Opening a path also only reveals .jar, .fileloc and .inetloc in Finder, since macOS open runs a jar and follows a location file.
features: [terminal-links]
tags: [user-decision, security]
files: [internal/server/openpath*.go]
tests: []
refs: [plan:global-terminal, kb:adr/terminal-links-open-path-reveals-executables]
supersedes: []
---
**Context.** The open-path reveal list named nine extensions plus app bundles and executable files. Review found three more kinds `open` would run or follow without an execute bit: a `.jar` (Jar Launcher, wherever a Java runtime is installed) and the `.fileloc` / `.inetloc` location files, which can point at a local executable. The contract promises a ⌘-click never runs the target.

**Options.** (A) Keep the list and narrow the promise to the listed kinds. (B) Add the three extensions to the list.

**Decision.** B, by the developer during the global-terminal review. `.jar .fileloc .inetloc` join the reveal list, matched case-insensitively like the others.

**Consequences.** Opening a jar or a location file from a terminal takes one more step, from Finder. The promise "never runs the target" stays true for every launcher kind known so far; a new one found later is added the same way.
