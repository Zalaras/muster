---
id: daemon-components
type: diagram
status: active
date: 2026-09-15
kind: component
summary: The Go packages inside the musterd binary and which imports which, grouped as domain, server and adapters.
features: []
tags: [store, tmux, state-machine]
files: [cmd/musterd/**, internal/**]
tests: []
refs: [kb:diagram/containers, kb:adr/nongoal-generic-agent-abstraction-layer, kb:adr/stack-terminal-backing-tmux, kb:adr/process-composition-roots-registration-only, kb:adr/update-release-knowledge-in-selfupdate-package, plans/_audit/diagrams-from-code.md]
---
Components inside the `musterd` binary and their responsibilities. Every edge is a real import,
drawn from the import blocks, not from prose; the absent edges are the architecture.

`internal/store`, `internal/tmux`, `internal/tty` and `internal/claudecode` import no
domain or server package — leaf adapters, which is what keeps Claude-Code-format knowledge inside one package
(kb:adr/nongoal-generic-agent-abstraction-layer). `internal/session` never imports
`internal/server`: it declares its own `PaneChecker`, `PaneSnapshotter` and `TmuxSessions` ports and
`*tmux.Client` satisfies them, injected by the composition root. Ingest is `internal/server/ingest.go`, not a package.

`internal/boundedwait`, `internal/keyedlock`, `internal/atomicfile`, `internal/opener` and `internal/pathutil` are shared primitives with no internal
imports, pulled out once each stopped being one caller's helper: `boundedwait.Wait`
is the bounded-wait-with-warn shutdown tail (`server`'s ingest queue, background-loop and
update-apply stops; `session.Manager.Stop`'s liveness poll); `keyedlock.Locks[K]` is the
per-id/per-target lock (`session.Manager`'s row locks, `server`'s shell and terminal
registries); `pathutil` is path containment and resolve-or-clean; `opener` runs the `-open-cmd` program for `cmd/musterd`'s auto-open and `server`'s open-path route. `internal/evict` is the same move one level lower: its `Oldest` rule serves
`server`'s issue-capture store and `internal/reader`'s `WriteLog`, since `internal/reader`
must not import `internal/server` for it. `internal/reader` itself is a small domain
package, not an adapter: a session's markdown scope, confinement and write-log rules,
pure filesystem logic with no logger, extracted from `internal/server` to be testable
without an HTTP server.

This opens the musterd box of kb:diagram/containers; the outside systems stay there;
an adapter's description names what it reaches, and only imports are wires. The loop worth
following is still `claude` posting its own hooks back to the ingest endpoint: the daemon writes
the wrapper scripts, tmux hosts the pane, and state arrives over HTTP rather than from the
terminal.

Not shown, because they are other containers: `tools/triage` and `tools/versions`
(`.goreleaser.yaml` builds only `./cmd/musterd`), and the knowledge tool, the external module
`github.com/Zalaras/kb` run as `go tool kb` (kb:adr/knowledge-kb-tool-is-a-separate-module).

```mermaid
C4Component
    title Component diagram for musterd

    Container_Boundary(musterd, "musterd") {
        Boundary(root, "Domain, bridges and the composition root") {
            Component(session, "internal/session", "Go", "State machine and in-memory registry; its own tmux ports")
            Component(usage, "internal/usage", "Go", "Usage-sample aggregation")
            Component(reader, "internal/reader", "Go", "A session's markdown scope, confinement and write-log rules")
            Component(bridge, "internal/termbridge", "creack/pty", "PTY lifecycle for one attach")
            Component(ghissue, "internal/ghissue", "GitHub API, gh", "Issue creation")
            Component(cmd, "cmd/musterd", "main", "Flags, data dir, preflight, http.Server, restart loop; hands a command word to the client")
            Component(cli, "internal/cli", "net/http client", "Client commands: one HTTP request to a running daemon, printed")
        }
        Boundary(srv, "Server") {
            Component(server, "internal/server", "net/http", "Routes, four WebSockets, the ingest queue, one type per feature")
        }
        Boundary(adapters, "Adapters") {
            Component(gitutil, "internal/gitutil", "git", "The one lock-free git runner; repo, branch and worktree detection")
            Component(gitdiff, "internal/gitdiff", "git", "A checkout's diff, counts and fingerprint, read-only")
            ComponentDb(store, "internal/store", "database/sql", "Row gateway and forward-only migrations over SQLite")
            Component(tmuxpkg, "internal/tmux", "tmux CLI", "Dedicated-socket tmux driver")
            Component(ttypkg, "internal/tty", "TIOCGETA ioctl", "Reads a pane tty's line discipline to tell work from waiting")
            Component(cc, "internal/claudecode", "Go", "The only package that knows Claude Code's wire format; reads its files, the Keychain and the usage API")
            Component(webui, "internal/webui", "embed.FS", "Embedded dashboard assets")
            Component(locate, "internal/locate", "mdfind", "Dropped-file resolution")
            Component(selfupd, "internal/selfupdate", "minisign", "Release check, verify and apply from GitHub Releases")
        }
        Boundary(prim, "Shared primitives") {
            Component(boundedwait, "internal/boundedwait", "Go", "Bounded wait-with-warn shutdown tail")
            Component(keyedlock, "internal/keyedlock", "Go", "Per-key lock, generic over the key type")
            Component(evict, "internal/evict", "Go", "Generic map-eviction rule")
            Component(atomicfile, "internal/atomicfile", "Go", "Atomic file replace: temp, sync, rename")
            Component(opener, "internal/opener", "Go", "Runs the -open-cmd program: default, timeout, exec")
            Component(pathutil, "internal/pathutil", "Go", "Path containment and resolve-or-clean (symlinks resolved, else cleaned)")
            Component(clientauth, "internal/clientauth", "Go", "The tokens file (name, shape, default data dir, atomic write and read), the auth cookie's name rule and the pane variable names")
        }
    }

    Rel(cmd, server, "constructs, serves")
    Rel(cmd, store, "opens")
    Rel(cmd, tmuxpkg, "preflight")
    Rel(cmd, cc, "wrapper scripts, version, interrupt checker")
    Rel(cmd, webui, "serves")
    Rel(cmd, locate, "constructs")
    Rel(cmd, selfupd, "classifies, re-execs")
    Rel(cmd, atomicfile, "saved port")
    Rel(cmd, cli, "runs a command word")
    Rel(cmd, clientauth, "writes the tokens file, default data dir")
    Rel(cli, clientauth, "reads the tokens file, names the cookie, reads the data-dir env var")
    Rel(tmuxpkg, clientauth, "MUSTER_DATA_DIR and MUSTER_SESSION env var names")
    Rel(cc, clientauth, "MUSTER_SESSION env var name")
    Rel(clientauth, atomicfile, "tokens file write")
    Rel(cmd, opener, "dashboard auto-open")
    Rel(server, opener, "open-path route")
    Rel(cmd, pathutil, "resolves the executable path")
    Rel(server, pathutil, "resolves paths")
    Rel(session, pathutil, "location and added-dir containment")
    Rel(reader, pathutil, "confinement")
    Rel(gitutil, pathutil, "resolves git dirs")
    Rel(cc, pathutil, "plan and transcript paths")
    Rel(selfupd, pathutil, "install path")

    Rel(server, session, "applies inputs")
    Rel(server, usage, "records samples")
    Rel(server, bridge, "attaches")
    Rel(server, ghissue, "files issues")
    Rel(server, gitutil, "detects repo")
    Rel(server, gitdiff, "reads diffs")
    Rel(server, store, "events, rows")
    Rel(server, tmuxpkg, "spawns, kills")
    Rel(server, ttypkg, "reads line discipline")
    Rel(server, cc, "parses payloads, checks the version")
    Rel(server, webui, "serves")
    Rel(server, locate, "resolves drops")
    Rel(server, selfupd, "polls, applies")
    Rel(server, reader, "scope, confine, list markdown")
    Rel(server, boundedwait, "shutdown wait tails")
    Rel(server, keyedlock, "shell, terminal locks")
    Rel(server, evict, "issue-capture eviction")
    Rel(server, clientauth, "names the auth cookie and both pane env vars")

    Rel(session, store, "persists rows")
    Rel(session, tmuxpkg, "liveness, kill")
    Rel(session, cc, "StateInput")
    Rel(session, boundedwait, "liveness-poll stop")
    Rel(session, keyedlock, "per-row lock")
    Rel(usage, store, "persists samples")
    Rel(bridge, tmuxpkg, "attach argv, resize")
    Rel(reader, evict, "write-log eviction")
    Rel(gitdiff, gitutil, "runs git, lists files")
    Rel(cc, atomicfile, "wrapper scripts, plugin")
    Rel(server, atomicfile, "settings write")
    Rel(selfupd, atomicfile, "binary install")

    UpdateRelStyle(usage, store, $offsetY="-22")
    UpdateRelStyle(session, tmuxpkg, $offsetY="20")
    UpdateRelStyle(session, store, $offsetY="-20")
    UpdateLayoutConfig($c4ShapeInRow="1", $c4BoundaryInRow="3")
```
