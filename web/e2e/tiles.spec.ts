import { expect, test } from "./helpers/fixtures";
import { envelopedSessionStart, rawNotification, rawUserPromptSubmit } from "./helpers/payloads";
import {
  envelopeOpts,
  getState,
  launchSession,
  scratchDirectory,
  type SessionObject,
} from "./helpers/session";
import {
  dragTileOnto,
  expectAllTileGeometrySettled,
  expectTileGeometryMatchesTmux,
  liveTile,
  TerminalSocketTracker,
  terminalRegion,
  tileStateDot,
  tilesGridOrder,
} from "./helpers/terminal";
import {
  chooseTileLimit,
  enterTiles,
  gridSessionIds,
  gridTiles,
  liveTileById,
  offScreenChip,
  openMenu,
  removeFromTileMenu,
  stopFromTileMenu,
  tileSessionActions,
  tileTabs,
} from "./helpers/tiles-tabs";

// The code-breakup E2E split merged the
// Tiles-view tests that used to live in actions.spec.ts (Stop/Remove from a tile, the
// m4-reconcile work and their review fix-cycle follow-ups) and
// in views.spec.ts (limit/promotion/socket-count/drag-reorder, the m2-terminal and
// move-tiles) into one file scoped to the Tiles view. See actions.spec.ts's and
// views.spec.ts's file headers for what stayed in each. The grouped Tiles plan
// (grouped-tile-view) rewrote the strip- and density-toolbar tests here against the tab bar,
// the off-screen chips and the Settings tile limit; its new journeys are in tiles-tabs.spec.ts,
// tiles-controls.spec.ts and hide-ended.spec.ts.
//
// Daemon shape (docs/conventions.md §Testing): every test here takes the per-test
// `daemon` fixture (helpers/fixtures.ts), not a shared one — Tiles grid membership and
// the tile limit are a function of the daemon's TOTAL session count, and prefs (including the
// persisted view) are global per daemon, so a test sharing a daemon with a neighbour
// would leak into that neighbour's expected grid/limit/view. Two tests also restart or
// kill their daemon.
//
// The display properties — a drag's feedback classes, focus surviving a drag reorder, the
// backward drag and a drag released off the grid — are render tests in
// web/render/tiles.spec.ts since 2026-10-20 (plans/_audit/relevel/shortcuts-views-tiles.md):
// tile order and membership are per-window client state, so what a drag or a click does to
// the grid for a given snapshot needs no daemon to falsify. What stays here is every
// journey: Stop and Remove round-trips, tile-limit PUTs, tmux geometry, hooks changing a tile
// and the daemon going down.

// Five sessions at the 2×2 limit: one tile is Stopped from its menu, then Removed from it, while
// the WebSocket is proxied so the `sessionRemoved` frame itself is observed.
test("Tiles: Stop from a tile's menu keeps the tile in its slot as the dead surface, and Removing it drops the tile and broadcasts sessionRemoved (E11, E12, REQ-3, REQ-8)", async ({
  page,
  request,
  daemon,
}) => {
  const dirs = await Promise.all(Array.from({ length: 5 }, () => scratchDirectory()));
  try {
    // Observe the actual `sessionRemoved` WS frame. Transparently proxy the dashboard's one
    // WebSocket and record every server-to-page text frame; must be registered before
    // navigation (Playwright: "only WebSockets created after this method was called will be
    // routed"). Setting `server.onMessage` disables the route's default forwarding, so each
    // captured message is re-sent to the page manually to keep the connection transparent.
    const wsFrames: string[] = [];
    await page.routeWebSocket(/\/ws(\?.*)?$/, (ws) => {
      const server = ws.connectToServer();
      server.onMessage((message) => {
        if (typeof message === "string") wsFrames.push(message);
        ws.send(message);
      });
    });

    await page.goto(daemon.dashboardUrl);
    const titles = dirs.map((_, i) => `tile-end-${i}`);
    const sessions: SessionObject[] = [];
    for (const [i, dir] of dirs.entries()) {
      const session = await launchSession(page, daemon, {
        directory: dir.path,
        title: titles[i] ?? "",
      });
      sessions.push(session);
      await request.post(daemon.ingestURL("hook"), {
        data: envelopedSessionStart(`claude-tile-end-${i}`, await envelopeOpts(session, daemon)),
      });
    }

    await enterTiles(page);

    // 5 sessions at the 2x2 limit: 4 tiles, 1 off-screen chip.
    await expect(gridTiles(page)).toHaveCount(4);
    const onScreen = await gridSessionIds(page);
    const offScreen = sessions.find((s) => !onScreen.includes(s.id));
    if (!offScreen) throw new Error("expected exactly one session off screen");
    const byId = (id: number | undefined): SessionObject => {
      const found = sessions.find((s) => s.id === id);
      if (!found) throw new Error(`no session ${id}`);
      return found;
    };
    const stopped = byId(onScreen[0]);
    const neighbourSession = byId(onScreen[1]);
    const titleA = stopped.title ?? "";
    const tileA = liveTile(page, titleA);

    await test.step("Tiles: Stop from a tile's menu keeps the tile in its slot as the dead surface and leaves other tiles' geometry untouched (E11, REQ-3, REQ-8)", async () => {
      await expect(tileA).toBeVisible();
      const orderBefore = await gridSessionIds(page);

      // The 2x2 grid settles as one shared reflow after the view switch, so a tmux read
      // taken the instant tileA is visible can capture a mid-reflow size and then disagree
      // with the settled one ("expected 80, received 84" under suite load). Wait until every
      // tile's footer agrees with tmux in the same poll pass before taking the baseline.
      await expectAllTileGeometrySettled(
        page,
        daemon,
        onScreen.map((id) => ({ title: byId(id).title ?? "", tmuxTarget: byId(id).tmuxTarget })),
      );
      const neighbourGeometry = async (): Promise<string> => {
        const width = await daemon.tmuxDisplay(neighbourSession.tmuxTarget, "#{window_width}");
        const height = await daemon.tmuxDisplay(neighbourSession.tmuxTarget, "#{window_height}");
        return `${width}x${height}`;
      };
      const neighbourGeometryBefore = await neighbourGeometry();

      // The tile has no Stop button of its own: the card menu behind ⋯ is the way.
      await expect(
        tileA.locator(".tfoot").getByRole("button", { name: /^(Stop|Resume|Remove)/ }),
      ).toHaveCount(0);
      await stopFromTileMenu(page, tileA);

      // The tile stays in its slot (REQ-3), not removed and not replaced.
      await expect(tileA).toBeVisible({ timeout: 15_000 });
      expect(await gridSessionIds(page)).toEqual(orderBefore);
      await expect(tileA.locator(".marker")).toHaveText("stopped", {
        timeout: 15_000,
      });
      await expect(tileA.getByText(/^ended /)).toBeVisible();
      await expect(tileA.locator(".endcap")).toContainText(/session ended/i);

      // A dead tile's *cloned* `.dead-surface` (`#dead-surface-template`), distinct from
      // Focus's static `#dead-surface`. `toBeVisible()` alone would have stayed green through
      // an opacity-0 defect, so read the computed style: both the cap's Resume button and its
      // `.acts-row` must resolve to opacity 1.
      const tileResumeBtn = tileA.locator(".endcap").getByRole("button", { name: "Resume" });
      await expect(tileResumeBtn).toBeVisible();
      await expect(tileResumeBtn).toHaveCSS("opacity", "1");
      await expect(tileA.locator(".endcap .acts-row")).toHaveCSS("opacity", "1");

      // The menu of the ended tile offers Resume and Remove (the same card menu a rail card opens).
      await tileSessionActions(tileA).click();
      await expect(
        openMenu(page).getByRole("menuitem", { name: "Resume", exact: true }),
      ).toBeVisible();
      await expect(
        openMenu(page).getByRole("menuitem", { name: "Remove…", exact: true }),
      ).toBeVisible();
      await page.keyboard.press("Escape");

      // The neighbour's tmux geometry is exactly what it was before the Stop (Stop on A never
      // resizes B). Polled rather than read once, so a tmux read that lands while the grid is
      // still repainting the dead tile is retried; a real, persistent change to B's window
      // still fails once the expect timeout runs out.
      await expect.poll(neighbourGeometry).toBe(neighbourGeometryBefore);
    });

    await test.step("Tiles: Removing a dead tile from its menu drops the tile, leaves the off-screen session reachable and broadcasts sessionRemoved (E12, REQ-8)", async () => {
      await removeFromTileMenu(page, tileA);

      // The removed session's tile is gone, and the session that was off screen is still
      // reachable — a tile or a chip. (The plan is silent on whether a Remove refills the free
      // slot, so neither is asserted.)
      await expect(liveTile(page, titleA)).toHaveCount(0);
      await expect(
        liveTileById(page, offScreen.id).or(offScreenChip(page, offScreen.title ?? "")),
      ).toBeVisible({ timeout: 15_000 });

      const state = await getState(page, daemon);
      expect(state.sessions.some((s) => s.id === stopped.id)).toBe(false);

      // The WS broadcast itself, observed directly rather than inferred: exactly one
      // `sessionRemoved` frame for this session's id, matching kb:anchor/ws.session-removed's
      // shape (`{ "type": "sessionRemoved", "id": <number> }`).
      const removedFrames = wsFrames
        .map((raw) => {
          try {
            return JSON.parse(raw) as unknown;
          } catch {
            return null;
          }
        })
        .filter(
          (msg): msg is { type: string; id: number } =>
            msg !== null &&
            typeof msg === "object" &&
            (msg as { type?: unknown }).type === "sessionRemoved",
        );
      expect(removedFrames).toHaveLength(1);
      expect(removedFrames[0]).toEqual({
        type: "sessionRemoved",
        id: stopped.id,
      });
    });
  } finally {
    await Promise.all(dirs.map((d) => d.cleanup()));
  }
});

// Two sessions in Tiles: the state dot and a priority change on hooks, typing across render ticks,
// then a killed tile. The page clock is installed before the first load so the two render ticks the
// typing step outlasts are advanced, not waited out in real time.
test("two live tiles: hooks update a tile's dot and chrome without moving it, a tile stays typable across render ticks, and killing one never misroutes keystrokes into the other (REQ-2, REQ-4, REQ-8, REQ-9, REQ-13, E5, E10)", async ({
  page,
  request,
  daemon,
}) => {
  const [dirA, dirB] = await Promise.all([scratchDirectory(), scratchDirectory()]);
  try {
    // Before anything can open a terminal socket (helpers/terminal.ts: the `websocket`
    // event only fires for connections made after the listener is attached).
    const tracker = new TerminalSocketTracker(page);
    await page.clock.install();
    await page.goto(daemon.dashboardUrl);
    const sessionA = await launchSession(page, daemon, {
      directory: dirA.path,
      title: "tile-prio-a",
    });
    const sessionB = await launchSession(page, daemon, {
      directory: dirB.path,
      title: "tile-prio-b",
    });

    await page.getByRole("button", { name: "Tiles", exact: true }).click();
    await expect(page.getByRole("button", { name: "Tiles", exact: true })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    await expect(tileTabs(page)).toBeVisible();
    const tileA = liveTile(page, "tile-prio-a");
    const tileB = liveTile(page, "tile-prio-b");
    await expect(tileA).toBeVisible();
    await expect(tileB).toBeVisible();

    await test.step("a tile's state dot title tracks the state word, and updates on a real state change (E10, REQ-9)", async () => {
      const dot = tileStateDot(page, "tile-prio-b");
      await expect(dot).toHaveAttribute("title", "started");

      const claudeId = "claude-tile-prio-b";
      await request.post(daemon.ingestURL("hook"), {
        data: envelopedSessionStart(claudeId, await envelopeOpts(sessionB, daemon)),
      });
      await request.post(daemon.ingestURL("hook"), { data: rawUserPromptSubmit(claudeId) });
      await request.post(daemon.ingestURL("hook"), {
        data: rawNotification(claudeId, "p1", "permission_prompt"),
      });

      await expect(dot).toHaveAttribute("title", "needs input", { timeout: 15_000 });
    });

    // The grid is slot-stable: a priority change updates chrome only, and the only thing that
    // ever moves a tile's DOM node is a user drag.
    await test.step("a priority change updates a live tile's chrome but never moves it in the Tiles grid (REQ-2, E5)", async () => {
      await request.post(daemon.ingestURL("hook"), {
        data: envelopedSessionStart("claude-tile-prio-a", await envelopeOpts(sessionA, daemon)),
      });
      await expect(tileA).not.toHaveClass(/s-blocked/);

      const orderBefore = await tilesGridOrder(page);
      expect(orderBefore).toHaveLength(2);
      expect(orderBefore).toContain("tile-prio-a");
      expect(orderBefore).toContain("tile-prio-b");

      // A genuine priority change — `needs_input` sorts first under §3.4.
      await request.post(daemon.ingestURL("hook"), {
        data: rawUserPromptSubmit("claude-tile-prio-a"),
      });
      await request.post(daemon.ingestURL("hook"), {
        data: rawNotification("claude-tile-prio-a", "p1", "permission_prompt"),
      });

      // Chrome DOES update — the tile's state class flips to the needs-input token.
      await expect(tileA).toHaveClass(/s-blocked/, { timeout: 15_000 });

      // ...but the DOM order is byte-for-byte the same: no `insertBefore`, no node move.
      expect(await tilesGridOrder(page)).toEqual(orderBefore);
    });

    const regionA = terminalRegion(page, "tile-prio-a");
    const regionB = terminalRegion(page, "tile-prio-b");

    await test.step("a live tile stays typable across the 1s render tick (REQ-8, Critical 2 regression)", async () => {
      await expect(regionA).toContainText("MUSTER-STUB-READY", { timeout: 15_000 });

      // A whole-grid rebuild on every 1s `setInterval(render, 1000)` tick would re-parent the
      // mounted surface and blur its textarea within ~1s of a click. Click in, then run the
      // page's clock past two full render ticks before typing, so a regression of the
      // whole-grid-rebuild bug would reliably drop these keystrokes.
      await regionA.click();
      await page.clock.runFor(2_200);
      await page.keyboard.type("still-typeable");
      await page.keyboard.press("Enter");
      await expect(regionA).toContainText("stub-echo:still-typeable", { timeout: 15_000 });
    });

    await test.step("killing one of several live tiles ends only that tile without misrouting keystrokes into another (REQ-2/REQ-4/REQ-13, Critical 3 regression)", async () => {
      await expect(regionB).toContainText("MUSTER-STUB-READY", { timeout: 15_000 });
      // Precondition for the post-kill count below: both tiles hold a live terminal socket.
      await expect
        .poll(() => tracker.liveCount, { message: "waiting for both tiles' terminal sockets" })
        .toBe(2);

      await daemon.killTmuxWindow(sessionA.tmuxTarget);

      // With `detach-on-destroy off`, killing A's tmux session never sent A's PTY an EOF — its
      // attach client hopped onto B's tmux session instead, so no 4001 ever arrived and
      // keystrokes typed into A's tile landed in B's pane. A's socket must close (4001) while
      // B's stays open, and A's tile must settle on the dead surface. Not the "session ended"
      // overlay: that is a ~25 ms transient the `alive:false` render pass replaces — see
      // terminal.spec.ts for the measurements.
      await expect
        .poll(() => tracker.liveCount, {
          message: "waiting for A's terminal socket to close (4001); B's stays open",
        })
        .toBe(1);
      await expect(tileA.locator(".endcap")).toContainText(/session ended/i);
      await expect(regionA).toHaveCount(0);
      // The footer marker is alive-driven, not geometry-driven, so it flips to "stopped" the
      // same pass the ended state lands.
      await expect(tileA.locator(".marker")).toHaveText("stopped");

      // The misrouting bug: B must still have exactly ONE attach client (never two from A's
      // client hopping over), and typing into B's own tile must still reach only B.
      await expect
        .poll(() => daemon.tmuxDisplay(sessionB.tmuxTarget, "#{session_attached}"), {
          message: "waiting for B to still have exactly one attach client, not two",
        })
        .toBe("1");

      await regionB.click();
      await page.keyboard.type("TYPED-INTO-B");
      await page.keyboard.press("Enter");
      await expect(regionB).toContainText("stub-echo:TYPED-INTO-B");
      await expect(tileB.locator(".marker")).toHaveText("live");
    });
  } finally {
    await Promise.all([dirA.cleanup(), dirB.cleanup()]);
  }
});

// Seven sessions: the socket count in Focus and Tiles, then raising the limit to 3×2 (two of the
// three off-screen sessions arrive and refit, one stays off with its geometry untouched), then a
// chip swap into the active tile.
test("open terminal sockets follow the live tiles, raising the tile limit refits the tiles that stay and the sessions that arrive while one left off screen keeps its geometry, and a chip swap demotes exactly the active tile (E8, E9, E10, E11, REQ-4, REQ-5, REQ-16, INV-1)", async ({
  page,
  daemon,
}) => {
  const tracker = new TerminalSocketTracker(page);
  const dirs = await Promise.all(Array.from({ length: 7 }, () => scratchDirectory()));
  try {
    await page.goto(daemon.dashboardUrl);
    const titles = dirs.map((_, i) => `geo-${i}`);
    const sessions: SessionObject[] = [];
    for (const [i, dir] of dirs.entries()) {
      sessions.push(
        await launchSession(page, daemon, { directory: dir.path, title: titles[i] ?? "" }),
      );
    }
    const sockets = async (n: number) => {
      await expect.poll(() => tracker.liveCount).toBe(n);
      // The browser-side socket count alone can't see a server-side divergence (a leaked
      // attach client the browser already stopped counting), so cross-check with a
      // daemon-side tmux oracle: `#{session_attached}` summed across this run's socket.
      await expect.poll(() => daemon.totalAttachedClients()).toBe(n);
    };

    await test.step("open terminal-socket count equals the live tiles in Focus and Tiles (E11, INV-1)", async () => {
      // Focus: exactly one live surface exists — the other six are snapshot rail cards.
      await expect(page.locator('[aria-label^="Terminal: "]')).toHaveCount(1);
      await sockets(1);

      await enterTiles(page);
      await expect(gridTiles(page)).toHaveCount(4);
      await sockets(4);
    });

    const onBefore = await gridSessionIds(page);
    const offBefore = sessions.filter((s) => !onBefore.includes(s.id));
    const continuing = sessions.find((s) => s.id === onBefore[0]);
    if (!continuing) throw new Error("expected a tile to continue across the limit change");

    await test.step("raising the tile limit from 2×2 to 3×2 fills the free slot from the off-screen session and refits it (E8, REQ-16)", async () => {
      // Tile footers show real geometry, and it is the session's real tmux geometry: the
      // Focus->Tiles switch moved it into its tile.
      await expect(liveTile(page, continuing.title ?? "").getByText(/\d+\s*×\s*\d+/)).toBeVisible();
      await expectTileGeometryMatchesTmux(
        page,
        daemon,
        continuing.title ?? "",
        continuing.tmuxTarget,
      );
      expect(offBefore).toHaveLength(3);
      for (const s of offBefore) await expect(offScreenChip(page, s.title ?? "")).toBeVisible();
    });

    const baselineWidth = new Map<number, string>();
    for (const s of offBefore) {
      baselineWidth.set(s.id, await daemon.tmuxDisplay(s.tmuxTarget, "#{window_width}"));
    }
    const continuingBaselineWidth = await daemon.tmuxDisplay(
      continuing.tmuxTarget,
      "#{window_width}",
    );

    await chooseTileLimit(page, "3×2");
    await expect(gridTiles(page)).toHaveCount(6);
    const onAfter = await gridSessionIds(page);
    const arrived = offBefore.filter((s) => onAfter.includes(s.id));

    await test.step("raising the tile limit from 2×2 to 3×2 fills the free slot from the off-screen session and refits it (E8, REQ-16): the arrivals", async () => {
      expect(arrived).toHaveLength(2);
      for (const s of arrived) {
        await expect(liveTile(page, s.title ?? "")).toBeVisible();
        await expect(offScreenChip(page, s.title ?? "")).toHaveCount(0);
        // The limit change is also this session's arrival on screen — its tmux window must
        // actually be resized to this tile's geometry, not just render a plausible footer.
        await expectTileGeometryMatchesTmux(page, daemon, s.title ?? "", s.tmuxTarget);
      }
    });

    await test.step("a tile limit change leaves a still-off-screen session's tmux geometry untouched and refits the tiles that stay (E10, INV-1)", async () => {
      // A session that stays on screen across the limit change must have its geometry actually
      // moved (2x2's grid has 2 columns, 3x2 has 3): its footer equals a FRESH tmux reading,
      // and that reading differs from the pre-change baseline.
      await expectTileGeometryMatchesTmux(
        page,
        daemon,
        continuing.title ?? "",
        continuing.tmuxTarget,
      );
      const continuingAfterWidth = await daemon.tmuxDisplay(
        continuing.tmuxTarget,
        "#{window_width}",
      );
      expect(continuingAfterWidth).not.toBe(continuingBaselineWidth);

      const stillOff = offBefore.filter((s) => !onAfter.includes(s.id));
      expect(stillOff).toHaveLength(1);
      const stayed = stillOff[0];
      if (!stayed) throw new Error("expected exactly one still-off-screen session");
      const after = await daemon.tmuxDisplay(stayed.tmuxTarget, "#{window_width}");
      expect(after).toBe(baselineWidth.get(stayed.id));
    });

    await test.step("open terminal-socket count equals the live tiles after a limit change (E11, INV-1)", async () => {
      await sockets(6);
    });

    await test.step("clicking an off-screen chip swaps it into the active tile and demotes exactly that tile's session (E9, REQ-4, REQ-5)", async () => {
      const before = await gridSessionIds(page);
      const off = sessions.find((s) => !before.includes(s.id));
      if (!off) throw new Error("expected exactly one off-screen session");
      const offTitle = off.title ?? "";

      // The active tile defaults to the grid's first tile: the chip takes its slot.
      await offScreenChip(page, offTitle).click();

      await expect(liveTile(page, offTitle)).toBeVisible();
      await expect(offScreenChip(page, offTitle)).toHaveCount(0);
      await expect
        .poll(() => gridSessionIds(page))
        .toEqual(before.map((id, i) => (i === 0 ? off.id : id)));

      // The arriving session's tmux window must actually be resized to its new tile's geometry.
      await expectTileGeometryMatchesTmux(page, daemon, offTitle, off.tmuxTarget);

      // Exactly the replaced session is demoted, to a chip — the grid stays at the limit.
      const demoted = sessions.find((s) => s.id === before[0]);
      if (!demoted) throw new Error("expected the first tile's session");
      await expect(offScreenChip(page, demoted.title ?? "")).toBeVisible();
      await expect(gridTiles(page)).toHaveCount(6);
    });

    await test.step("open terminal-socket count equals the live tiles after a chip swap (E11, INV-1)", async () => {
      await sockets(6);
    });
  } finally {
    await Promise.all(dirs.map((d) => d.cleanup()));
  }
});

// The Tiles grid stops re-sorting
// itself on every render (m2-terminal's `promote`/`applyDensity` auto-sort, the same
// re-sort behind the m4-reconcile focus-on-reorder Minor); only a drag reorders it. Every
// test below takes the `daemon` fixture for the same reason as the rest of this file:
// order and density are both functions of the daemon's total session count/state, which
// would leak across parallel tests sharing one daemon.
test("a drag reorders the grid forward without touching tmux geometry, and still reorders it while the daemon is down (E1, E3, E4, E9, REQ-8)", async ({
  page,
  daemon,
}) => {
  const dirs = await Promise.all(Array.from({ length: 4 }, () => scratchDirectory()));
  try {
    await page.goto(daemon.dashboardUrl);
    const titles = dirs.map((_, i) => `mv-fwd-${i}`);
    const sessions: SessionObject[] = [];
    for (const [i, dir] of dirs.entries()) {
      sessions.push(
        await launchSession(page, daemon, { directory: dir.path, title: titles[i] ?? "" }),
      );
    }

    await page.getByRole("button", { name: "Tiles", exact: true }).click();
    await expect(tileTabs(page)).toBeVisible();
    for (const t of titles) {
      await expect(liveTile(page, t)).toBeVisible();
    }

    const orderBefore = await tilesGridOrder(page);
    expect(orderBefore).toHaveLength(4);
    const [slot1, slot2, slot3, slot4] = orderBefore;
    if (!slot1 || !slot2 || !slot3 || !slot4) throw new Error("expected 4 distinct tile titles");

    // Baseline: every live tile's real tmux geometry before the drop.
    //
    // A freshly-launched 2x2 grid does not arrive at its final fitted size the instant
    // its tiles become visible: the initial refit reaches tmux asynchronously (same race
    // `expectTileGeometryMatchesTmux`'s doc comment describes for a density change), and
    // it settles as one shared reflow across all four tiles together rather than tile by
    // tile — a diagnostic trace read tmux=130x25 (pre-fit) -> 84x11 (footer already ahead,
    // reading 10) -> 84x10 (both agree, held for 9+ subsequent seconds), on every tile at
    // once. Capturing "before" synchronously right after `toBeVisible()` (as this test
    // originally did) races that settle. Waiting per tile in a sequential loop is *also*
    // insufficient — an early-matched tile can still be invalidated by a later shared
    // reflow that finishes while a later tile in the loop is still being waited on; this
    // reproduced an off-by-one "before" vs "after" height on 8/8 repeated runs. Waiting
    // for every tile to agree with a fresh tmux read *simultaneously*
    // (`expectAllTileGeometrySettled`) closes both races: it only returns once no tile is
    // mid-reflow. This changes when the baseline is captured, not what is asserted — the
    // invariant under test (a pure reorder never touches geometry) is unchanged.
    const byTitle = new Map(titles.map((t, i) => [t, sessions[i]]));
    const geometryEntries = titles.map((t) => {
      const s = byTitle.get(t);
      if (!s) throw new Error(`no session object for ${t}`);
      return { title: t, tmuxTarget: s.tmuxTarget };
    });
    await expectAllTileGeometrySettled(page, daemon, geometryEntries);

    const widthBefore = new Map<string, string>();
    const heightBefore = new Map<string, string>();
    for (const t of titles) {
      const s = byTitle.get(t);
      if (!s) throw new Error(`no session object for ${t}`);
      widthBefore.set(t, await daemon.tmuxDisplay(s.tmuxTarget, "#{window_width}"));
      heightBefore.set(t, await daemon.tmuxDisplay(s.tmuxTarget, "#{window_height}"));
    }

    // Edge Case 2 forward case: [A,B,C,D], drop A on C -> [B,C,A,D].
    await dragTileOnto(page, slot1, slot3);

    await expect
      .poll(() => tilesGridOrder(page), { timeout: 15_000 })
      .toEqual([slot2, slot3, slot1, slot4]);

    // Both drag-feedback classes are cleared once the drop completes.
    await expect(page.locator("article.tile.dragging")).toHaveCount(0);
    await expect(page.locator("article.tile.drop-target")).toHaveCount(0);

    // Geometry is untouched by a pure reorder — read the tmux oracle fresh on
    // both sides (not the tile footer, which a stale value would satisfy just as well).
    for (const t of titles) {
      const s = byTitle.get(t);
      if (!s) throw new Error(`no session object for ${t}`);
      const widthAfter = await daemon.tmuxDisplay(s.tmuxTarget, "#{window_width}");
      const heightAfter = await daemon.tmuxDisplay(s.tmuxTarget, "#{window_height}");
      expect(widthAfter).toBe(widthBefore.get(t));
      expect(heightAfter).toBe(heightBefore.get(t));
    }

    await test.step("a drag still reorders the grid while the daemon is down (E9, REQ-8)", async () => {
      const orderNow = await tilesGridOrder(page);
      const [n1, n2, n3, n4] = orderNow;
      if (!n1 || !n2 || !n3 || !n4) throw new Error("expected 4 distinct tile titles");

      await daemon.kill();
      const banner = page.getByRole("alert");
      await expect(banner).toBeVisible({ timeout: 15_000 });

      // Ordering is client-only state — a drag while the banner shows still reorders the
      // grid, exactly per Edge Case 2's forward case.
      await dragTileOnto(page, n1, n3);
      await expect.poll(() => tilesGridOrder(page), { timeout: 15_000 }).toEqual([n2, n3, n1, n4]);
    });
  } finally {
    await Promise.all(dirs.map((d) => d.cleanup()));
  }
});
