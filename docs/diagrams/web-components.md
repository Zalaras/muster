---
id: web-components
type: diagram
status: active
date: 2026-11-04
kind: component
summary: The dashboard's modules by directory — three Vite entries over one app seam, features above render, derivation below, protocol at the bottom.
features: []
tags: [ux]
files: [web/src/**, web/vite.config.ts, web/index.html, web/doc.html, web/note.html]
tests: []
refs: [kb:diagram/containers, kb:adr/process-composition-roots-registration-only, kb:adr/reader-popout-is-a-second-page, kb:adr/notes-own-window-is-a-third-page, kb:adr/connection-commands-http-ws-push-only, plans/_audit/diagrams-from-code.md]
---
Drawn from `import` statements at directory granularity: `features/`, `render/`,
`sessions/`, `terminal/`, `reader/`, `markdown/`, `confirm/`, `connection/`, `protocol/` and `api/` are one node each, the root
modules are their own; `popout/` is drawn as its two modules, since one folder node would close a loop with `features/`. `protocol/` and `api/` have no barrel (`docs/conventions.md`).

Three Vite entries (`web/vite.config.ts`), each a composition root that only wires
(kb:adr/process-composition-roots-registration-only): `main.ts` for the dashboard,
`doc.ts` for the pop-out reader , which is a second page rather than a route
(kb:adr/reader-popout-is-a-second-page), `note.ts` for a session's note window
(kb:adr/notes-own-window-is-a-third-page). All register `wsapp.ts`'s mapping, and no feature imports another: the mutual
needs of actions, tiles, focus and surfaces are resolved through thunks in `main.ts`. The
graph is acyclic but no longer a single line down: `render/`, `terminal/`, `reader/`, `markdown/` and
`api/` all sit below `features/`, and `render/`/`terminal/`/`features/` each reach `api/`
directly too. `app.ts` is the seam all of those reach for shared state (including
`ConnectionStatus`, moved here off `render/masthead.ts` to cut a cycle), and it depends on
nothing above `sessions/`/`protocol/` but a type import of `terminal/`'s `SurfaceKind`, which
imports nothing back, so no loop closes back up.

This opens the Dashboard box of kb:diagram/containers. Three modules talk to
the daemon, matching kb:adr/connection-commands-http-ws-push-only: `api/` holds the only
`fetch`, `ws.ts` the state socket, and `terminal/pane.ts` the one WebSocket
constructed outside `ws.ts`, per live terminal. `localStorage` is reached through one seam,
`storage.ts`'s `readJson`/`writeJson`, by reader memory, the first-paint theme hint and
unsaved note drafts, never session state; `sessionStorage` by the update restart handoff
(kb:adr/update-restart-reloads-dashboard) and the note panel's per-tab, per-session places. `protocol/` is imported by every layer for wire types,
so those seven wires sit on its box rather than drawn. `dragmime.ts` is the other root-level
leaf, owned by neither render nor terminal. `popout/link.ts` is a leaf, as is `connection/`.

```mermaid
C4Component
    title Component diagram for the Dashboard

    Container_Boundary(dashboard, "Dashboard") {
        Boundary(ctl, "Entries and controllers") {
            Component(main, "main.ts", "entry", "Dashboard composition root: inits every controller, owns render order")
            Component(features, "features/", "modules", "Stateful per-feature controllers (update has two: Settings panel, restart banner/reload; restart is the Claude-restart panel and dialog), a stateless handle (effort: the dismiss call, wired by focus and tiles), sub-controllers handed their elements by their owner (launch: launchresume, launchgroup, launchplugin; groups: groupsselect, groupsdialogs; reader: readerfind, readerscroll; diff: diffviewer, diffcomments, diffreviewui), plus DOM-free helpers (tiles' hideended among them, shared with rail and groups) (reader's scratch re-scan tracker, readerscratch, among them) each owned by one controller, and the notes modules beside notes.ts: notesedit (editing and saving, shared with the note window), noteswindows (window handles), notespage (the note window's controller)")
            Component(doc, "doc.ts", "entry", "Pop-out reader composition root; builds no reader markup, render/readerstructure.ts does")
            Component(note, "note.ts", "entry", "Note window composition root")
            Component(wsapp, "wsapp.ts", "mapping", "The WS-to-app mapping every entry registers, then layer their own handlers on top of")
        }
        Boundary(rnd, "Render and seam") {
            Component(confirm, "confirm/", "modules", "The confirm-dialog owner: wiring and close-on-status, registered once from main.ts")
            Component(render, "render/", "modules", "DOM only — view-model in, DOM out; one menu builder serves every menu")
            Component(app, "app.ts", "seam", "Session store, shared state (incl. ConnectionStatus), typed event bus, render phases")
        }
        Boundary(leaves, "Leaves") {
            Component(protocol, "protocol/", "modules", "Wire types and parsers for protocol version 2, split per concept, no barrel; imported by every layer, wires not drawn")
            Component(ws, "ws.ts", "WebSocket", "The state socket to musterd, backoff, dispatch")
            Component(api, "api/", "modules", "The only fetch to musterd, one file per endpoint family, no barrel; ApiResult, never throws")
            Component(terminal, "terminal/", "modules", "xterm.js surfaces, the per-terminal socket to musterd, shell key translation, drop wiring, link detection, copy on select, the shell activity reducer and the terminals-list revision a window has seen")
            Component(dom, "dom.ts", "helpers", "Element lookup and construction (el, button)")
            Component(reader, "reader/", "modules", "Nav tree, per-session memory, find matching, freshness, diagram zoom arithmetic, status notices, claude-section chips and re-scan rules — pure, no DOM")
            Component(markdown, "markdown/", "modules", "The markdown owner: sanitized parse and outline, frontmatter, heading slugs, the diagram pass and the lazily loaded mermaid engine, behind render.ts")
            Component(popoutstart, "popout/start.ts", "helper", "Pop-out page start: theme, update-restart, the tick, connection state, the socket client")
            Component(popoutlink, "popout/link.ts", "pure", "The ?session= link builders and each pop-out page's query parse; imports nothing")
            Component(sessions, "sessions/", "modules", "Pure derivation — view-models, sort, rail sections, tile math and tab/grid derivation, the hide-ended rule, formatters, a path basename")
            Component(theme, "theme.ts", "registry", "Theme choice; first-paint hint")
            Component(shortcuts, "shortcuts.ts", "pure", "Keyboard chord table")
            Component(storage, "storage.ts", "seam", "The one localStorage/sessionStorage read/write-JSON seam")
            Component(connection, "connection/", "pure", "The three shared connection words (unreachable, connecting, reconnecting); imports nothing")
            Component(dragmime, "dragmime.ts", "const", "The drag-reorder MIME marker, owned by neither render nor terminal")
        }
    }

    Rel(main, features, "inits")
    Rel(main, ws, "constructs")
    Rel(main, wsapp, "registers")
    Rel(main, app, "creates")
    Rel(main, render, "drop guard")
    Rel(main, confirm, "registers close-on-status")
    Rel(doc, features, "reader, connection, theme, update")
    Rel(doc, ws, "constructs")
    Rel(doc, wsapp, "registers")
    Rel(doc, dom, "mounts host")
    Rel(doc, popoutstart, "page start")
    Rel(doc, popoutlink, "query parse")
    Rel(doc, app, "creates")
    Rel(note, features, "notes page, connection, theme, update")
    Rel(note, popoutstart, "page start")
    Rel(note, popoutlink, "query parse")
    Rel(note, ws, "constructs")
    Rel(note, wsapp, "registers")
    Rel(note, app, "creates")
    Rel(wsapp, app, "store/state writes")
    Rel(wsapp, ws, "handlers")

    Rel(features, render, "DOM writers")
    Rel(features, api, "commands")
    Rel(features, terminal, "surfaces")
    Rel(features, reader, "tree, memory, notice, claude")
    Rel(features, markdown, "render entry")
    Rel(features, popoutlink, "link builders")
    Rel(popoutstart, features, "connection, theme, update-restart")
    Rel(popoutstart, ws, "socket client")
    Rel(features, sessions, "derivation")
    Rel(features, app, "state, events")
    Rel(features, dom, "lookup")
    Rel(features, theme, "theme")
    Rel(features, shortcuts, "chords")
    Rel(features, connection, "connection words")
    Rel(render, connection, "connection words")
    Rel(reader, connection, "connection words")

    Rel(features, confirm, "restart confirm")
    Rel(render, confirm, "dialog wiring")
    Rel(confirm, app, "status event")
    Rel(render, api, "snapshot load")
    Rel(render, terminal, "segment types")
    Rel(render, reader, "tree types, find matcher, notice, zoom")
    Rel(render, markdown, "render entry (reader host content, notes)")
    Rel(render, sessions, "view-models")
    Rel(render, app, "status type")
    Rel(render, dragmime, "sets on dragstart")
    Rel(terminal, api, "locate drop, open path")
    Rel(terminal, dragmime, "checks on drop")
    Rel(reader, sessions, "freshness")
    Rel(reader, app, "connection state")
    Rel(reader, storage, "per-session memory")
    Rel(reader, api, "listing type")
    Rel(theme, storage, "first-paint hint")
    Rel(features, storage, "restart handoff, note drafts, panel memory, Claude-restart Ignore")
    Rel(app, sessions, "SessionStore")
    Rel(app, terminal, "SurfaceKind type")

    UpdateRelStyle(main, app, $offsetY="-22")
    UpdateRelStyle(main, ws, $offsetX="70", $offsetY="-10")
    UpdateRelStyle(features, reader, $offsetY="-20")
    UpdateRelStyle(render, terminal, $offsetY="22")
    UpdateRelStyle(features, api, $offsetY="-18")
    UpdateLayoutConfig($c4ShapeInRow="1", $c4BoundaryInRow="3")
```
