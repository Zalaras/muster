# Doc delta: sweep-2026-12-13-b-2

Seeded from plan.md § Doc Delta; the implementation log's one `doc-delta:` line adds nothing to it.

**actions** — becomes true:
- An open confirm dialog closes when the daemon connection's status changes.
- A confirmed restart disables its sessions' card menu items until the daemon answers, like a batch Stop or Remove.

**groups** — becomes true:
- Deleting a group with Stop and remove them disables its members' card menu items until the daemon answers.

**diagram** (`docs/diagrams/web-components.md`, kb:diagram/web-components) — becomes true: a
`confirm/` folder holds the confirm-dialog owner (`confirm/dialog.ts`: the wiring and the
close-on-status rule, registered once from `main.ts`), used by the actions, update,
groups-dialogs and Terminals-panel controllers through their `render/` builders and by the restart
controller directly (`features/restart.ts` calls it); the restart panel
opens through `render/popover.ts`; restart and the groups dialogs hand their batch to the actions
controller's batch entry. Stops being true: restart's import of groups' copy module.

**directory guides** (hand-written halves, not generated): `web/src/features/CLAUDE.md` and
`web/src/render/CLAUDE.md` name `render/confirm.ts` as the confirm dialogs' home and exemplar
("elements/handlers in, a controller out"); the wiring it showed now lives in `confirm/dialog.ts`.

**From review cycle 1** (maintainability Note 8): `web/src/confirm/` has no directory guide, where
`reader/`, `sessions/` and `terminal/` each have a `CLAUDE.md`; doc-reconcile decides whether the
one-module folder needs one. The amended REQ-7 (3e0d693b) also moved the batch Stop/Remove dialog
copy from `features/groupscopy.ts` to `features/actionscopy.ts`, so the actions controller no
longer imports groups' copy module — an edge the diagram or the guides may name.
