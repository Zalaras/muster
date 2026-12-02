## Doc Delta

**notifications** — new spec `docs/features/notifications/spec.md` (stub created at approval with its frontmatter; body promoted by doc-reconcile) — becomes true:
- Muster notifies the developer of eight events: Waiting for permission, Turn finished, Turn failed and Session ended (Sessions); 5-hour and weekly usage passing a threshold and a limit that reached 100 % resetting (Usage); Claude Code updated.
- The daemon decides every notification from lifecycle transitions, liveness, adopted usage and the Claude Code check, and sends it to exactly one dashboard tab, which shows it as a browser notification or an in-page card (kb:anchor/ws.notify).
- Auto delivers through the browser when that tab's browser has allowed notifications, else in page; nothing notifies when no dashboard tab is open.
- Session events are quiet while any dashboard tab is visible and focused; usage and Claude Code events are not.
- A session's last recorded event is remembered across restarts in one row deleted with the session; usage and Claude Code memory are two kv values; a restart sends only what changed while the daemon was down.
- Tabs report visibility, focus and browser permission through kb:anchor/notify.presence; Send test notification uses kb:anchor/notify.test.
- *(added in the run — decision card-stack-placement, kb:adr/notifications-card-stack-below-the-view-header)* In-page cards stack top right below the view's own header — in Focus below the mainhead and the effort strip when shown, in Tiles below the density toolbar — and below the daemon-down banner; open menus, popovers and the banner paint above the stack, and the stack is bounded by the viewport and scrolls.
- *(added in the run — decision cards-under-modals, kb:adr/notifications-card-clock-held-while-a-modal-is-open)* An in-page card clears 8 s after the developer can see it: its clock runs only while the tab is visible and no modal dialog is open, so a card that arrives or is showing under a modal stays drawn and gets its 8 s (and its chime) once the modal closes.
- *(added in the run — daemon log doc-delta)* A notify's `error` is the session's `Failure.Error` token; presence 400s name the field (`tab is required`, `visible is required`, `focused is required`, `permission must be one of …`).

**settings** — becomes true:
- The Settings dialog has two tabs, General and Notifications, and reopens on the tab last used in that browser.
- General holds the Theme, Rail card shows and Updates sections.
- Notifications holds the notification preferences (kb:spec/notifications).
- The fields are view, density, usage model, rail sort, rail density, rail activity, theme, update check and notifications, each with a daemon default.

**settings** — *(added in the run)* the Notifications tab lays out two columns when the dialog is at least 800px wide (the plan's Views text said 760px; R2 requires one column at an 800px viewport, where the dialog is 768px).

**connection** — *(added in the run — promoted to Features)* becomes true:
- A dashboard tab's `/ws` upgrade carries `?tab=<id>` (8–64 of A-Za-z0-9-), the id the daemon targets a `notify` at; the `doc.html` pop-out sends none (kb:anchor/transport).

**settings** — stops being true:
- "The Settings dialog, opened from the masthead, holds three sections."
- "The fields are view, density, usage model, rail sort, rail density, rail activity, theme and update check, each with a daemon default."

**SPEC.md** (orchestrator — already done in 98a560be; listed for verification only) — stops being true:
- §1: "There are no notifications by design — the point is to be working *in* the dashboard."
- §2: the "Notifications (macOS banners etc.)" non-goal line.
