---
id: stack-terminal-links-xterm-web-links-addon
type: decision
status: accepted
date: 2026-12-01
summary: URL detection in terminals uses xterm.js's own @xterm/addon-web-links 0.12.0, pinned beside addon-fit; path links are a hand-written link provider.
features: [terminal-links, surfaces]
tags: [deps]
files: [web/package.json]
tests: []
refs: [plan:global-terminal, kb:adr/stack-terminal-rendering-xterm-js]
supersedes: []
---
**Context.** ⌘-click on a URL needs URL detection over the xterm buffer. The xterm.js project ships a link add-on, the same one VS Code's terminal builds on. The prototype ran version 0.12.0 against xterm 6.0.0.

**Options.** (A) The `@xterm/addon-web-links` add-on. (B) A hand-written URL link provider.

**Decision.** A, pinned exactly like `@xterm/addon-fit`. Absolute and `~/` paths have no add-on, so they use a hand-written `registerLinkProvider`.

**Consequences.** There is one more pinned xterm dependency, upgraded with xterm under the same major-version rule. The `docs/conventions.md` § Stack row names it.
