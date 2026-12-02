# Spec: Notifications

**Plan**: notifications
**Created**: 2026-12-01
**Features**: new: notifications, settings
**Touches**: lifecycle, usage, connection, focus
**Status**: Approved

## Goal

Tell the developer when something in Muster needs them, even when the dashboard is not open or
not in view: a session waiting for input or permission, a turn that finished, a session that
ended, usage nearing a limit, and Claude Code changing version. Delivery respects the operating
system's and the browser's permission settings, and the developer controls it from Settings;
the choices persist.

This reverses a recorded non-goal. On 2026-08-16 notifications were cut because "the point is
to be working in the dashboard" (kb:adr/nongoal-macos-notifications). The developer reopened it
on 2026-12-01: Muster is not always open or in front, so the dashboard cannot be the only
alert surface. No issue or `TODO.md` entry closes with it.

## Background & Context

- kb:adr/nongoal-macos-notifications (rejected option A — notifications) is superseded by a new
  ADR this plan records; `SPEC.md` §1 "Shape of the tool" and §2's "Notifications" non-goal
  change with it.
- **lifecycle** decides when a session needs input, waits on a permission prompt, finishes a
  turn (working → idle) or ends; notifications follow those transitions, never terminal output
  (CLAUDE.md hard rules). Hooks are best-effort and at-most-once, so a lost hook can mean a lost
  notification. kb:adr/lifecycle-attention-owned-by-raising-agent and
  kb:adr/lifecycle-idle-prompt-ends-turn-never-attention govern what counts as needing input.
- **usage** already knows the 5-hour and weekly windows, their percentages and reset times.
- **connection** already re-checks the Claude Code version when the binary changes and pushes
  it to open dashboards (kb:adr/connection-claude-version-watched-and-pushed); Muster's
  verified-version range (kb:spec/canary) says whether a version has been verified.
- **focus** already "brings a session forward" (focus in Focus view, promote in Tiles) — a
  notification click uses that behaviour.
- **settings** holds prefs as one persisted object echoed to every window
  (kb:anchor/prefs.put); the Settings dialog changes shape (tabs) here.
- Browser constraints measured in the prototype: a browser notification shows under the
  browser's own name and is silently dropped when the browser is off in macOS settings, which
  a page cannot detect; once a site is blocked the browser never asks again; nothing outside a
  browser can switch it to an existing background tab (Firefox and Waterfox not at all; Chrome,
  Edge and Safari only through AppleScript); Waterfox identifies itself to pages as Firefox.

## Scope

**In Scope:**
- Three delivery channels — the **Muster app** (a macOS notification under Muster's own name and
  icon), the **browser's** own notifications, and **In page** cards inside the dashboard — plus
  **Auto**.
- Eight events in three groups: Sessions (needs input, permission prompt, turn finished, session
  ended), Usage (5-hour passes N%, weekly passes N%, limit resets), Claude Code (updated).
- A Notifications tab in Settings with every control, permission state per channel, and a way
  to send a test notification.
- A click on any notification taking the developer to the relevant place in the dashboard.
- Settings split into General and Notifications tabs.

**Out of Scope:**
- The Muster icon. One icon is designed once, in its own piece of work; notifications only use
  it. There is no icon choice anywhere in Settings (the prototype's picker was scaffolding).
- Switching the browser to an existing background dashboard tab from outside it (not possible
  in Firefox-family browsers). Rejected alternative from the prototype: opening a new dashboard
  tab when one is already open — duplicate dashboards are worse than one extra tab switch.
- macOS notifications posted through the system script runner (they show as "Script Editor" and
  a click opens Script Editor) — rejected for a Muster-owned app.
- Notifications on other platforms, notification history inside Muster, per-session or
  per-group notification rules, quiet hours.
- The prototype's test scaffolding: per-event Fire buttons, the fire delay and the delivery log.
- A "stay quiet while looking" switch — session events are always quiet while the developer is
  in the dashboard, so the switch has nothing left to decide.

## Requirements

Journeys:
1. With notifications on, when a session starts needing the developer's input, a notification
   appears within a few seconds naming the session and what it waits for — whether or not a
   dashboard tab is open.
2. The same holds for a permission prompt, a finished turn and an ended session, each only
   while its event is on.
3. When the 5-hour or weekly usage window crosses its threshold, one notification says the
   window, the threshold and when it resets; when a window resets (if that event is on), one
   notification says sessions can run again.
4. When Claude Code changes version, one notification gives the old and new versions and
   whether Muster has verified the new one.
5. Clicking a session notification with a dashboard tab open brings that browser forward with
   the session focused; no second dashboard tab opens. If the tab sits behind another tab, its
   title carries a marker until the developer switches to it.
6. Clicking a session notification with no dashboard tab open opens the dashboard, in the
   browser it was last open in, with the session focused.
7. Clicking a usage or Claude Code notification brings the dashboard forward (or opens it)
   without changing focus.
8. Turning an event off, or turning **Notify me** off, means that event produces nothing on any
   channel; turning it back on restores it. Every setting survives a daemon restart and shows
   the same in every window.
9. The first Muster app notification makes macOS ask for permission for "Muster"; afterwards
   the Notifications tab shows the real state.
10. The developer can send a test notification from the Notifications tab and see it arrive
    through the channel Auto (or their choice) picks — or see why nothing was sent.

Properties:
11. Settings has two tabs: **General** (theme, rail card, updates — unchanged) and
    **Notifications**; the dialog reopens on the last tab used.
12. The Notifications tab shows: a **Notify me** switch; **Deliver through** Auto / Muster app /
    Browser / In page with a one-line description of each; the events grouped Sessions / Usage /
    Claude Code, each with an on/off switch, the two usage-threshold events each with a
    threshold picker (50, 75, 80, 90, 95, 100%) greyed while the event is off; **Play a sound**; a Permission section; a **Send test notification** button. All on/offs are
    switches.
13. Defaults: Notify me on; Auto; needs input, permission prompt, session ended, 5-hour (80%),
    weekly (90%) and Claude Code updated on; turn finished and usage limit resets off; sound on.
14. **Auto** uses the Muster app when macOS allows it, else the browser when a dashboard tab is
    open and the browser is allowed, else In page when a tab is open, else nothing.
15. The Permission section shows the Muster app's state (Allowed, Not asked yet, Off in macOS)
    with Allow while not asked and a button opening macOS notification settings, and the
    browser's state named for the real browser in use (Waterfox, not Firefox) with Allow while
    not allowed and, when blocked, how to unblock it. While the browser is allowed it notes the
    browser itself may still be off in macOS settings.
16. A Muster app notification carries Muster's name and icon; a session's notifications stack
    together, usage and Claude Code ones in their own stacks.
17. An In page card shows the icon, the event, the session (when there is one) and a dismiss
    control; clicking it focuses the session. While the tab is hidden it waits, the tab title
    counts waiting cards, and it clears 8 s after the developer can see it. With sound on it
    plays a short chime.
18. Session events notify only while the developer is not in the dashboard: while a dashboard
    tab is visible and focused, a session event produces nothing on any channel (the rail
    already shows it). Usage and Claude Code events notify either way. There is no "stay quiet"
    switch.

## Edge Cases & Considerations

- **Remembered, not re-sent**: Muster remembers, across restarts, the last state it notified
  about for each session, the last threshold notified per usage window, and the last Claude
  Code version notified. After a daemon restart it notifies only where the current state
  differs from that memory — so a session that began needing input while the daemon was down
  is notified once, and one already notified is not notified again. The memory changes only
  when a notification goes out; it adds nothing per hook.
- **5-second flap suppression**: a session re-entering the same notifying state within 5 s of
  its last notification for that state does not notify again; any later genuine transition
  does — answering a prompt and walking away must not cost the next one.
- **Thresholds** fire once per window crossing; they re-arm only after that window resets, and
  a threshold changed above the current value can fire again.
- **Claude Code updated** fires once per version change, not on every daemon start.
- **Several tabs open**: one notification per event, never one per tab.
- **Lost hooks** mean a lost notification; nothing retries or reconstructs it.
- **Test button**: kept in the product so the developer can tell whether Muster or something
  else (macOS, the browser) is stopping notifications; it reports what it did or why nothing
  was sent.
- **Session removed** before its notification is clicked: the click opens the dashboard
  without focusing anything.
- **Muster app not set up or unavailable**: Auto falls through to browser / In page; choosing
  Muster app explicitly shows why nothing is sent.
- **Prompt text never leaves the machine in a notification** beyond the session name and the
  event (hook payloads are never logged; notification bodies must not carry prompt text).

## Acceptance Criteria
- [ ] A session entering needs-input produces a Muster app notification naming the session with
      no dashboard tab open; clicking it opens the dashboard focused on that session.
- [ ] With a dashboard tab open in a background tab, clicking a notification raises that browser,
      focuses the session, marks the tab title, and opens no new tab.
- [ ] Each event, when switched off, produces nothing on any channel; Notify me off silences all.
- [ ] Settings persist across a daemon restart and match in two open windows.
- [ ] Auto falls through Muster app → browser → In page as permissions are removed, and the
      Permission section shows each state.
- [ ] Usage crossing a threshold notifies once per window; Claude Code version change notifies
      once.
- [ ] Settings shows General and Notifications tabs; General's controls behave as before.
- [ ] A daemon restart re-sends no notification already sent, and sends one for a session that
      began needing input while the daemon was down.
- [ ] With the dashboard visible and focused, a session event produces no notification; a usage
      event still does.
- [ ] Send test notification reports which channel it used or why nothing was sent.
- [ ] A session re-entering needs-input within 5 s of its last needs-input notification does not
      notify again; re-entering after 5 s does.
- [ ] The superseding ADR is recorded and `SPEC.md` no longer lists notifications as a non-goal.

## Feature Spec Delta

**notifications** — new feature; `/plan-work` authors `docs/features/notifications/spec.md`.

**settings** — becomes true:
- The Settings dialog has two tabs, General and Notifications, and reopens on the last tab used.
- General holds the Theme, Rail card shows and Updates sections.
- Notifications holds the notification preferences (kb:spec/notifications).
- The prefs fields include the notification preferences.

**settings** — stops being true:
- "The Settings dialog, opened from the masthead, holds three sections."
- "The fields are view, density, usage model, rail sort, rail density, rail activity, theme and
  update check, each with a daemon default." (replaced by a list that includes notifications)

**SPEC.md** — stops being true:
- §1: "There are no notifications by design — the point is to be working *in* the dashboard."
- §2: the "Notifications (macOS banners etc.)" non-goal line.

## References
- Prototype log: `plans/notifications/prototype-log.md`
- Screenshots: `plans/notifications/prototype/settings-notifications-tab.png`,
  `settings-general-tab.png`, `in-page-notification.png`
- kb:adr/nongoal-macos-notifications (superseded), kb:adr/connection-claude-version-watched-and-pushed,
  kb:adr/lifecycle-attention-owned-by-raising-agent, kb:adr/lifecycle-idle-prompt-ends-turn-never-attention,
  kb:spec/settings, kb:spec/usage, kb:spec/lifecycle, kb:spec/focus, kb:spec/canary
- Prototype branch `proto/notifications` (read-only reference; its code is not landed)
