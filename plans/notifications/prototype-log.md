# Prototype log — notifications

- Started: 2026-12-01
- Weekly usage at start: not recorded (the read at start was refused and never retried; an
  earlier "6%" written here had no reading behind it)
- Description: A way to do notifications that respects system and browser permission settings.
  Preferably outside the browser (system level) since Muster may not be open, unless a hybrid
  is better. Users control how notifications work in Muster settings, persisted. The prototype
  is buttons to fire each notification plus the settings, so turning one off and pressing its
  button shows nothing — no real session setup needed.

## Starting shape (round 0)
- Settings dialog gains a Notifications section: Notify me (master), Deliver through
  Auto / macOS / Chrome, one checkbox per event (needs input, permission prompt, turn finished,
  session ended, usage passes 90%), Play a sound, Stay quiet while looking at the dashboard.
- Permission rows: Chrome's state (allowed / blocked / not asked, with an Allow button) and
  macOS (set in System Settings, with a button that opens it).
- Test area: a delay (now, 5, 15, 30 s) and a button per event; a log under it says what
  happened to each press (sent to macOS / Chrome, or suppressed and why).
- Auto = Chrome while a dashboard tab is open and allowed, macOS otherwise.
- Settings survive a daemon restart.

### Round 1 — 2026-12-01
- Asked: tidy the Settings dialog — split it into General and Notifications tabs; the
  notifications view was squashed and hard to test from.
- Changed: Settings has two tabs, General (theme, rail card, updates) and Notifications; the
  dialog remembers the last tab. Notifications opens wider in two columns: left is Notify me,
  Deliver through, Behaviour (sound, quiet while looking) and Permission (Chrome state chip
  with Allow, macOS with Open); right is "Notify me when" — one row per event with its on/off
  box and a Fire button on the same row — then the delay (Now / 5 s / 15 s / 30 s) and a
  fixed-height log of what each press did, coloured sent / suppressed / waiting.

### Round 2 — 2026-12-01
- Asked: (1) toggle switches instead of tick boxes; (2) clicking a macOS notification opened
  Script Editor — it should open Muster at the relevant session; (7) so it needs to be its own
  app, since macOS lists it under Script Editor; (3) why was a notification "dropped by the
  browser" without being offered a choice, and is the browser route an OS notification or an
  in-page one; (4) say "browser", not "Chrome" — users run other browsers (the developer uses
  Waterfox); (5) in Waterfox, allowed, the log said sent, but nothing appeared; (6) Muster needs
  an icon before notifications ship — separate work, but a first try is welcome.
- Changed: every on/off is a toggle switch. A small **Muster** app now posts the
  notifications: macOS lists it as "Muster" with its own icon, asks permission for it on the
  first notification, and the Settings tab shows its real status (Allowed / Not asked yet /
  Off in macOS) with Allow and macOS settings buttons. Clicking one of its notifications focuses
  that session in an open dashboard tab and raises the browser, or opens the dashboard at that
  session when no tab is open. Deliver through is Auto / Muster app / Browser; Auto = the Muster
  app, falling back to the browser only when macOS has the app turned off. The browser row
  names the browser actually in use. A browser notification also shows an in-page toast while
  the dashboard is in view (clicking it focuses the session), and the log now says why a
  browser one may not show: the browser itself can be off in macOS Notifications, which the
  page cannot detect. Drop reasons in the log say what to do ("not allowed — use Allow").
  First-pass icon: three amber session cards on a dark tile, middle one raised, over a rail line.
- Answered: the browser route is the browser's own notification, which macOS shows under the
  browser's name — so it fails silently if the browser is off in macOS (likely the Waterfox
  case). The earlier "dropped" happened because the browser permission was Blocked and
  delivery was browser-only; the browser never re-asks once blocked.
- Changed mind: system notifications via the OS script runner → a Muster-owned app, because
  the notification must carry Muster's name and icon and open the session on click.

### Round 3 — 2026-12-01
- Asked: (1) clicking a Muster notification did not bring the browser back — it must take you
  to the relevant place in the dashboard; do notifications group as more arrive, or is that the
  OS? (2) the feedback overlay loses unsent notes when the tab is closed for testing; (3) three
  delivery options — In page (the dashboard itself), Browser (Chrome, Firefox…), System (the
  Muster app) — with Auto trying System, then Browser, then In page.
- Changed: Deliver through is Auto / Muster app / Browser / In page, each explained beside the
  choice; Auto falls through Muster app → browser → in page, whichever is allowed first, and
  the log names the fallback taken. In page shows a card in the dashboard (icon, title,
  session, dismiss ×; clicking it focuses the session); it waits while the tab is in the
  background, the tab title shows "(n)" for waiting cards, and it times out 8 s after you can
  see it; Play a sound gives it a short chime. Browser notifications no longer also show the
  card. Clicking a Muster app notification now raises the browser the dashboard is open in
  (the one in use, not the default) with the session focused, or opens the dashboard at the
  session when no tab is open. macOS notifications now stack per session.
- Answered: grouping is the OS's — macOS stacks notifications per app, and within the app by a
  thread Muster chooses; Muster now chooses the session.
- Tooling (not the feature): unsent feedback notes are kept across reloads and closed tabs.

### Round 4 — 2026-12-01
- Asked: (1) clicking a Muster notification still neither reopens the tab nor switches to it;
  (2) the icon makes no sense for the name or what Muster is — give it a proper go.
- Changed: a click now raises the browser the dashboard is actually open in (Waterfox, though
  it calls itself Firefox to web pages) with the session focused; if the dashboard tab still
  is not in view a moment later (a background tab, a minimised window) it opens the dashboard
  at that session in that same browser; with no tab open it opens one there. The Permission
  row names the real browser. Three icon candidates, chosen from the Notifications tab, which
  rebuilds the Muster app with the pick: **Rally flag** (a muster point — an amber pennant
  carrying a terminal prompt >_ on a pole), **Ranks** (sessions drawn up in a 3×3 formation,
  one glowing with a prompt, stepping forward to call you), **Muster roll** (a roster
  clipboard, two names ticked, one glowing, still to answer). Rally flag is the default.
- Out of scope for the spec: the icon. The picker is prototype scaffolding only — Muster gets
  one icon, designed once in a separate session; it is **not** a user setting and the
  notifications spec must not include an icon choice. The spec only needs "notifications carry
  Muster's icon".
- Known limit: a browser cannot be told from outside to switch to an existing tab (Firefox and
  Waterfox have no scripting for it), so a background dashboard tab is replaced by a new one
  at the session; the old tab stays open.

### Round 5 — 2026-12-01
- Asked: never open a new Muster tab when one is already open and the user is simply on a
  different tab. Also (chat): the icon picker is prototype-only — Muster will get one icon,
  designed in its own session; it is not a setting and stays out of the spec.
- Changed: with a dashboard tab open, clicking a Muster app notification never opens another
  tab: it raises the browser that holds the tab, the tab focuses the session, and if the tab
  is behind another tab its title gains a "→" marker until you switch to it. A new tab opens
  only when no dashboard tab is open at all.
- Tried and dropped: a hand-off page that switches to the existing tab. Browsers only let a
  page reach a named tab it opened (or that opened it), so two independently opened tabs
  cannot find each other; it opened a blank popup instead. Switching to the exact tab from
  outside is possible only in Chrome, Edge and Safari (AppleScript, after a one-time macOS
  Automation prompt) — not in Firefox or Waterfox. A browser notification's own click *can*
  switch to its tab in every browser.
- Changed mind: replacing a background tab with a new one → keep the one tab, raise the
  browser and mark the tab, because duplicate dashboards are worse than one extra switch.

### Round 6 — 2026-12-01
- Asked: add usage notifications and a Claude Code upgrade one.
- Changed: "Notify me when" is grouped. **Sessions**: needs input, permission prompt, turn
  finished, session ended. **Usage**: 5-hour usage passes N% (default 80%), weekly usage passes
  N% (default 90%) — each with its own threshold picker (50/75/80/90/95/100%), greyed while
  that event is off — and usage limit resets (off by default). **Claude Code**: Claude Code is
  updated, saying old → new version and whether Muster has verified the new one yet. Usage
  notifications name the threshold and when the window resets; usage and Claude Code
  notifications carry no session and stack under their own group, not a session's. Every
  event has its own Fire button. The old single "usage passes 90%" is gone.

## Done — 2026-12-01
- Weekly usage at end: 36%
- Accepted states: plans/notifications/prototype/ (settings-general-tab, settings-notifications-tab, in-page-notification; icon-candidate-flag for reference only — the icon is out of scope).
