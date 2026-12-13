# Minor check: sweep-2026-12-13-b-4

Cycle 1's Minors rode the cycle's fix waves (the verdict was needs-changes). The maintainability
reviewer is not in the delta re-review (its part carried no Critical or Major), so each of its
Minors is checked here against `git diff 1780ef49..HEAD` and the issue's "a fix must make true".

| Minor | Commit | Satisfied how |
|---|---|---|
| maintainability Minor 1 — `web/src/render/sessions.ts:cardTip:raw owner unlike siblings` | cdecc6fa | `createTimerTip()` in `web/src/render/sessions.ts` returns a narrow `TimerTip { attach(timer, card), refresh, close }` that owns its model (the timer's accessible description) and its close region (the card), as `createNoteMarkerHover` and `createGroupPopover` do; `CardRenderOptions.timerTip` is that type and `web/src/features/rail.ts` calls `createTimerTip()` — `rg -n 'HoverTip<\|createHoverTip' web/src/features/rail.ts web/src/render/sessions.ts` leaves only the wrapper's own import and call. |
| maintainability Minor 2 — `web/src/render/hovertip.ts:cancelPending:duplicated timer cancel` | cdecc6fa | `close()` calls `cancelPending()`; `grep -n clearTimeout web/src/render/hovertip.ts` prints one line (`:30`, inside `cancelPending`). |
| maintainability Minor 3 — `web/src/features/launch.ts:file:filelen without reason` | 187955bb | `web-implementation.md` § Decisions carries a `size:` line for both files: each is one dialog or section controller whose helpers share its closure state, both were over the threshold on `main` (532, 884), and this change added 1 and 6 lines. No split made to silence the warning. |
| browser Minor 1 — `web/render/shortcuts.spec.ts:E9-placeholders:rendered-not-textContent` (tagged `[e2e-specs]`; routed to render-tests, whose file it is) | f829128a | Both placeholder lines are asserted by `innerText`; `render-tests.md` § Fix Attempt 1 shows the assertion red in a throwaway copy with the wrapping spans removed (`expect(received).toBe(expected)`), green on this tree. |
