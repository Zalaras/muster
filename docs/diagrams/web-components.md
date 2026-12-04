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
Drawn from the `import` statements at directory granularity: `features/`, `render/`,
`sessions/`, `terminal/`, `reader/`, `protocol/` and `api/` are one node each, the root
modules are their own. `protocol/` and `api/` are split per concept/endpoint family, with
no barrel (`docs/conventions.md`).

Three Vite entries (`web/vite.config.ts`), each a composition root that only wires
(kb:adr/process-composition-roots-registration-only): `main.ts` for the dashboard,
`doc.ts` for the pop-out reader, which is a second page rather than a route
(kb:adr/reader-popout-is-a-second-page), `note.ts` for a session's note window
(kb:adr/notes-own-window-is-a-third-page). All register `wsapp.ts`'s mapping, and no feature imports another: the mutual
needs of actions, tiles, focus and surfaces are resolved through thunks in `main.ts`. The
graph is acyclic but no longer a single line down: `render/`, `terminal/`, `reader/` and
`api/` all sit below `features/`, and `render/`/`terminal/`/`features/` each reach `api/`
directly too. `app.ts` is the seam all of those reach for shared state (including
`ConnectionStatus`, moved here off `render/masthead.ts` to cut a cycle), and it depends on
nothing above `sessions/`/`protocol/` but a type import of `terminal/`'s `SurfaceKind`, which
imports nothing back, so no loop closes back up.

This opens the Dashboard box of kb:diagram/containers; the daemon and `localStorage` stay on
that diagram and the module descriptions say which module reaches them. Three modules talk to
the daemon, matching kb:adr/connection-commands-http-ws-push-only: `api/` holds the only
`fetch`, `ws.ts` the state socket, and `terminal/pane.ts` the one WebSocket
constructed outside `ws.ts`, per live terminal. `localStorage` is reached through one seam,
`storage.ts`'s `readJson`/`writeJson`, by reader memory, the first-paint theme hint and
unsaved note drafts, never session state; `sessionStorage` by the update restart handoff
(kb:adr/update-restart-reloads-dashboard) and the note panel's per-tab, per-session places. `protocol/` is imported by every layer for wire types,
so those seven wires sit on its box rather than drawn. `dragmime.ts` is the other root-level
leaf, owned by neither render nor terminal.

```mermaid
C4Component
    title Component diagram for the Dashboard

    Container_Boundary(dashboard, "Dashboard") {
        Boundary(ctl, "Entries and controllers") {
            Component(main, "main.ts", "entry", "Dashboard composition root: inits 25 controllers, owns render order")
            Component(features, "features/", "71 modules", "24 stateful per-feature controllers (the update feature has two: its Settings panel and its restart banner/reload; restart is the Claude-restart panel and dialog), 1 stateless handle (effort: the dismiss call, wired by focus and tiles), 9 sub-controllers handed their elements by their owner (launch: launchresume, launchgroup; groups: groupsselect, groupsdialogs; reader: readerfind, readerscroll; diff: diffviewer, diffcomments, diffreviewui), plus 34 DOM-free helpers (tiles' hideended among them, shared with rail and groups) (reader's scratch re-scan tracker, readerscratch, among them) each owned by one controller, and three notes modules beside notes.ts: notesedit (editing and saving, shared with the note window), noteswindows (window handles, query parse), notespage (the note window's controller)")
            Component(doc, "doc.ts", "entry", "Pop-out reader composition root")
            Component(note, "note.ts", "entry", "Note window composition root")
            Component(wsapp, "wsapp.ts", "mapping", "The WS-to-app mapping every entry registers, then layer their own handlers on top of")
        }
        Boundary(rnd, "Render and seam") {
            Component(render, "render/", "59 modules", "DOM only — view-model in, DOM out; one menu builder serves every menu")
            Component(app, "app.ts", "seam", "Session store, shared state (incl. ConnectionStatus), typed event bus, render phases")
        }
        Boundary(leaves, "Leaves") {
            Component(protocol, "protocol/", "15 modules", "Wire types and parsers for protocol version 2, split per concept, no barrel; imported by every layer, wires not drawn")
            Component(ws, "ws.ts", "WebSocket", "The state socket to musterd, backoff, dispatch")
            Component(api, "api/", "16 modules", "The only fetch to musterd, one file per endpoint family, no barrel; ApiResult, never throws")
            Component(terminal, "terminal/", "12 modules", "xterm.js surfaces, the per-terminal socket to musterd, shell key translation, drop wiring, link detection, copy on select, the shell activity reducer and the terminals-list revision a window has seen")
            Component(dom, "dom.ts", "helpers", "Element lookup")
            Component(reader, "reader/", "13 modules", "Markdown render, nav tree, per-session memory, find matching, the ?session= parse, claude-section chips and scratch re-scan rules")
            Component(sessions, "sessions/", "20 modules", "Pure derivation — view-models, sort, rail sections, tile math and tab/grid derivation, the hide-ended rule, formatters, a path basename")
            Component(theme, "theme.ts", "registry", "Theme choice; first-paint hint")
            Component(shortcuts, "shortcuts.ts", "pure", "Keyboard chord table")
            Component(storage, "storage.ts", "seam", "The one localStorage/sessionStorage read/write-JSON seam")
            Component(dragmime, "dragmime.ts", "const", "The drag-reorder MIME marker, owned by neither render nor terminal")
        }
    }

    Rel(main, features, "inits")
    Rel(main, ws, "constructs")
    Rel(main, wsapp, "registers")
    Rel(main, app, "creates")
    Rel(main, render, "drop guard")
    Rel(doc, features, "reader, connection, theme, update")
    Rel(doc, ws, "constructs")
    Rel(doc, wsapp, "registers")
    Rel(doc, dom, "mounts host")
    Rel(doc, app, "creates")
    Rel(note, features, "notes page, connection, theme, update")
    Rel(note, ws, "constructs")
    Rel(note, wsapp, "registers")
    Rel(note, app, "creates")
    Rel(wsapp, app, "store/state writes")
    Rel(wsapp, ws, "handlers")

    Rel(features, render, "DOM writers")
    Rel(features, api, "commands")
    Rel(features, terminal, "surfaces")
    Rel(features, reader, "markdown, tree, query")
    Rel(features, sessions, "derivation")
    Rel(features, app, "state, events")
    Rel(features, dom, "lookup")
    Rel(features, theme, "theme")
    Rel(features, shortcuts, "chords")

    Rel(render, api, "snapshot load")
    Rel(render, terminal, "segment types")
    Rel(render, reader, "tree types, find matcher, markdown render")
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
