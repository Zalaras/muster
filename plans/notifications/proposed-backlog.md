# Proposed backlog: notifications

Follow-up this run found, **proposed only** — nothing here is filed in `TODO.md`. `/land` puts
each to the developer (kb:adr/process-backlog-entries-are-the-users-to-file). The one `TODO.md`
entry this run wrote is the native-app item the approved plan's § Out of scope names verbatim.

### A card shown before the tab went to the background gets a fresh 8 s when the tab returns
**Summary**: a card already showing when the tab is hidden clears ~4 ms after the tab is visible again, unlike after a modal.
**Source**: `review.browser.cycle3` — review.md cycle 3, browser Note 1 (`[note]`)
**Change requested**: no — "REQ-19 only requires that a card arriving while the tab is hidden waits, and that still works. Making the two behave the same would be a backlog choice for the developer."
**Suggested section**: Tweaks
**Pre-existing**: no — this branch's card clock (`web/src/features/notifycards.ts:tick`)

### A waiting in-page card says how long ago its event happened
**Summary**: a card that waited in a hidden tab shows its event with no age, so it can read as current long after.
**Source**: review.browser.cycle1 Note 3 (`[note]`)
**Change requested**: no — "REQ-19 asks for exactly this wait and the browser channel has the same property. No change requested; it is worth a sentence if the developer wants waiting cards to carry their time."
**Suggested section**: Tweaks
**Pre-existing**: no — this branch's in-page cards

### Send test notification names a full outbox instead of reporting "off"
**Summary**: `POST /api/notify/test` returns `reason: "off"` when the chosen socket's outbox is full; the contract has no reason for that case.
**Source**: review.code.cycle1 Note 3 (`[note]`), daemon-implementation.md Decisions
**Change requested**: no — "a contract gap for the planner, not a defect to route."
**Suggested section**: Tweaks
**Pre-existing**: no — this branch's `notify.go:test`

### PUT /api/prefs refuses an unknown key inside `notifications`
**Summary**: `{"notifications":{"delivery":"inpage"}}` (no such key) returns success and changes nothing.
**Source**: review.browser.cycle2 Note 5 (`[note]`)
**Change requested**: no — reported as a rig observation for review-work; no change asked.
**Suggested section**: Tweaks
**Pre-existing**: partly — the prefs merge's handling of unknown top-level keys predates this branch; the `notifications` object is new

### Switching Tiles → Focus while the daemon is down
**Summary**: with the daemon down, the Focus view button from Tiles left Tiles showing; connected, it switches.
**Source**: review.browser.cycle2 Note 3 (`[note]`)
**Change requested**: no — "I did not investigate whether this is intended while the daemon is down."
**Suggested section**: Bugs (if not intended)
**Pre-existing**: yes — outside this branch's diff

## Decisions (the developer, 2026-12-02)

1. filed: TODO.md § Tweaks, "A notification card showing before the tab was hidden clears at once on return"
2. filed: TODO.md § Tweaks, "A notification card that waited in a hidden tab shows no timestamp"
3. filed: TODO.md § Tweaks, "Send test notification reports "off" when the outbox is full"
4. not doing
5. filed: TODO.md § Bugs, "Focus from Tiles does nothing while the daemon is down"
