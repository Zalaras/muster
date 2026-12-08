---
id: rail
type: spec
status: active
date: 2026-09-12
summary: Rail cards, attention versus manual order, pin, drag reorder, session count.
features: [rail]
tags: [ux]
go: [internal/server/rail*.go, internal/session/railorder*.go]
web: [web/src/features/rail.ts, web/src/render/sessions*.ts, web/src/sessions/testfixtures*.ts, web/src/render/repolines*.ts, web/src/render/actionbutton*.ts, web/src/render/dragreorder*.ts, web/src/render/keyedreorder*.ts, web/src/sessions/card*.ts, web/src/sessions/railorder*.ts, web/src/sessions/reorder*.ts, web/src/sessions/format*.ts, web/src/sessions/paths*.ts, web/src/sessions/sort*.ts, web/src/dragmime*.ts, web/src/features/railmenu*.ts, web/src/sessions/hiddenended*.ts, web/src/features/hideended*.ts, web/src/render/cardtip*.ts, web/render/rail.spec.ts, web/render/helpers/rail.ts]
e2e: [web/e2e/rail-order.spec.ts, web/e2e/rail-cards.spec.ts, web/e2e/rail-unread.spec.ts, web/e2e/rail-layout.spec.ts, web/e2e/rail-activity.spec.ts, web/e2e/helpers/railorder.ts, web/e2e/helpers/railcards.ts, web/e2e/rail-menu.spec.ts, web/e2e/helpers/rail-menu.ts, web/e2e/rail-drag-groups.spec.ts, web/e2e/hide-ended.spec.ts]
protocol: [sessions.pin, sessions.order, sessions.unread]
refs: [kb:adr/rail-user-owned-manual-order-default, kb:adr/rail-attention-order-your-turn-before-active, kb:adr/rail-order-daemon-owned-per-session-fields, kb:adr/rail-whole-card-drag-drop-decides-pin, kb:adr/rail-current-marker-means-shown-in-focus, kb:adr/focus-rail-click-focuses-terminal, kb:adr/usage-context-gauge-shows-tokens-and-compactions, kb:adr/drop-reorder-drag-mime-custom-type, kb:adr/rail-card-title-leads-and-density-ramp-corrected, kb:adr/rail-activity-line-turn-aware-default-with-pref, kb:adr/rail-unread-inferred-from-live-terminal-client, kb:adr/rail-unread-marker-neutral-dot, kb:adr/rail-card-title-foreground-token, kb:adr/launch-bypass-offered-with-danger-guardrails, kb:adr/rail-card-menu-read-toggle-first-move-to-last, kb:adr/rail-unread-also-marked-by-hand, kb:adr/rail-cards-drag-in-both-sort-modes-selection-together, kb:adr/rail-timer-tinted-wherever-cache-warmth-known, docs/design/ux-flows.md, docs/design/design-system.md, kb:adr/rail-pin-invariant-scoped-per-section, kb:adr/rail-hide-ended-saved-pref-both-views]
---
The rail is the session list in the Focus view (Tiles has tabs and chips instead, kb:spec/tiles). Every session has a card.

The rail's ⋯ menu offers Hide ended sessions, or Show ended sessions with the number hidden. While hidden, ended cards and their summary dots and counts are absent except the focused session's, the count reads `n of m`, the rail ends in `N ended hidden · Show`, and Select's All, the number chords and the default focus skip them. The exception holds in Focus only: in Tiles no ended session is kept, so the chords and Select's pruning skip a focused ended one there too (kb:adr/rail-hide-ended-saved-pref-both-views).

## Card

A card is a wrapping title above a state row of badge, time in the current state and
pin, then the repo block of the launch directory: the folder (`<repo> /`) over the branch, each
line truncated at its end (one in compact), with a worktree marker when the directory is a
linked worktree and the directory's name alone when it is not a git checkout
(kb:adr/focus-header-readout-sized-by-text), the context gauge with absolute
tokens and the compaction counter (kb:adr/usage-context-gauge-shows-tokens-and-compactions),
and an activity line whose text `prefs.railActivity` chooses
(kb:adr/rail-activity-line-turn-aware-default-with-pref, kb:spec/settings).
While Claude works in another checkout, a `↳` block of the same shape sits under the repo block
(kb:adr/lifecycle-card-shows-launch-directory-marks-claude-elsewhere).
The title, repo line and activity line each carry their full text as a hover title. A
card whose last-known permission mode is bypass carries a danger `bypass` chip after
the title, in every state (kb:adr/launch-bypass-offered-with-danger-guardrails).
A reason line follows: the attention reason for `needs_input`, the raw error for `failed`, and the
first-launch or no-signal note for `started` (docs/design/ux-flows.md "Rail card",
"Degraded and honest states"). Unknown context reads unknown, never an empty gauge. While background work runs, `1 background task` (or `<n> background tasks`) is the card's last
line. A dead card greys out. No card renders a Stop, Resume or Remove button: a right-click, the
context-menu key or Shift+F10 opens the session's menu: one Mark as read or Mark as unread toggle by the session's state, then Stop… or Resume and Remove… (live sessions too), then Pin or Unpin, then Move to last. In Select mode a selected card opens the selection's menu instead (`Actions for N sessions`, `1 session` at one): the toggle (Mark as read when any is unread), Stop…, Remove…, then Move to, no Resume or Pin (kb:spec/actions, kb:adr/rail-card-menu-read-toggle-first-move-to-last). Where cache warmth
is known the timer fades from the foreground to grey over the cache's lifetime, is underlined in its
last 15% and names the warmth in a hover panel (kb:spec/usage,
kb:adr/rail-timer-tinted-wherever-cache-warmth-known). The panel opens 350 ms after the pointer enters the
timer, follows it as the card moves, counts down while open and closes when the pointer leaves or presses
the card; the text is the timer's accessible description, not a native title.

An idle session that finished a turn while no window had its terminal open is unread until
one attaches — the daemon infers this from its terminal registry
(kb:adr/rail-unread-inferred-from-live-terminal-client), or the developer marked it so
(kb:adr/rail-unread-also-marked-by-hand); marking a non-idle session unread is refused `409 not_idle`, and the menu treats it as no change
(kb:adr/rail-unread-on-busy-session-refused). An unread card shows a neutral dot
before the title; a read idle title renders muted, on every surface
(kb:adr/rail-unread-marker-neutral-dot, kb:adr/rail-card-title-foreground-token).

Density is `prefs.railDensity`, chosen from an icon control in the rail head: comfortable
is the reference and clamps the activity line to three lines, compact clamps the
title to one line and drops the activity line, expanded lets the activity line run to
as many lines as it needs (kb:adr/rail-card-title-leads-and-density-ramp-corrected, kb:spec/settings).

A pointer click focuses the session and its terminal; keyboard activation and the number chords only select
(kb:adr/focus-rail-click-focuses-terminal). The card whose session the Focus pane shows
carries a neutral current marker and `aria-current` (kb:adr/rail-current-marker-means-shown-in-focus). The rail head shows the sort select, the session count and the density control, then a second row of
Select, a ⋯ menu and, while a group exists, the filter (kb:spec/groups).

## Order

Two sort modes, chosen by a rail-head toggle persisted as `prefs.railSort`
(kb:spec/settings). Manual, the default, is the user-owned order: within a section a pinned block first,
then positional order, and no state change ever moves a card
(kb:adr/rail-user-owned-manual-order-default). Attention sorts a section's unpinned group by
`needs_input` longest-blocked first, `failed` most recent first, unread `idle` longest-idle
first, `started`, `planning`, `working`, then read `idle` longest-idle first
(kb:adr/rail-attention-order-your-turn-before-active). Dead sessions sort last in either
mode. Sorting is client-side over the `pinned` and `railPos` fields; the daemon persists
and broadcasts them as ordinary session upserts and never orders for display
(kb:adr/rail-order-daemon-owned-per-session-fields).

Cards drag by the whole card in both sort modes (kb:spec/groups,
kb:adr/rail-cards-drag-in-both-sort-modes-selection-together). In manual mode the drop is
insert-and-shift and its position decides pin state, and a pin control lifts a card into the pinned
block (kb:adr/rail-whole-card-drag-drop-decides-pin). That drop commits through
`kb:anchor/sessions.order` in one atomic call; the pin control uses `kb:anchor/sessions.pin`.
Reorder drags carry a custom MIME type (kb:adr/drop-reorder-drag-mime-custom-type). The
invariant that every pinned session's position precedes every unpinned one's holds within
a section and is held by the daemon (kb:adr/rail-pin-invariant-scoped-per-section).

## Groups

A session belongs to at most one group. The rail draws the groups as sections in both sort modes,
and the pin invariant holds within each; sections, select mode and the filter are kb:spec/groups.

## Does not

The rail renders no second live client and shows no cost.
