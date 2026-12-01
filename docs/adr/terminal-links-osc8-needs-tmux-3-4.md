---
id: terminal-links-osc8-needs-tmux-3-4
type: decision
status: accepted
date: 2026-12-01
summary: OSC 8 links need tmux 3.4 or newer; Muster keeps its tmux 3.2 floor and documents that older tmux shows them as plain text.
features: [terminal-links]
tags: [user-decision, tmux]
files: [internal/tmux/tmux.go, internal/tmux/preflight.go, README.md]
tests: []
refs: [plan:global-terminal]
supersedes: []
---
**Context.** Muster enables tmux's `hyperlinks` terminal feature so an OSC 8 link (a label with a URL behind it, as Claude Code prints) reaches xterm intact. That feature first exists in tmux 3.4; tmux 3.2 and 3.3 log the unknown name and ignore it, so the link arrives as its label only. Preflight accepts tmux 3.2.

**Options.** (A) Keep the 3.2 floor and document the condition. (B) Raise the floor to 3.4.

**Decision.** A, by the developer during the global-terminal review. The floor stays 3.2; the README and the terminal-links spec say OSC 8 links need tmux 3.4 or newer.

**Consequences.** Nobody on tmux 3.2/3.3 is refused at startup over a minor feature. On those versions OSC 8 labels are not clickable; plain-text URLs and paths still are, on any version.
