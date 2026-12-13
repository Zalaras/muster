import { git, type ScratchRepo } from "./helpers/card-location";
import {
  APP_PATH,
  appText,
  buttonText,
  cleanRepo,
  closeViewerButton,
  launchBoundDiff,
  standardRepo,
  STANDARD,
  SummaryPolls,
  viewer,
  writeIn,
} from "./helpers/diff";
import {
  launchBound,
  OPUS_4_5,
  postEffort,
  type EffortSession,
  wireEffort,
} from "./helpers/effort";
import { expect, settleFor, test } from "./helpers/fixtures";
// The render helper holds on page.clock, so on a journey that installed the clock the 1 s render tick
// fires at once instead of being waited out.
import { expectFocusAndNodeSurviveTick as expectFocusAndNodeSurviveClockTick } from "../render/helpers/groups";
import { createGroupViaApi, launchTitled } from "./helpers/groups";
import {
  emptyNoteLine,
  noteEditor,
  noteOnWire,
  notePanel,
  popInButton,
  popOutButton,
  putNoteViaApi,
} from "./helpers/notes";
import { bindClaude } from "./helpers/rail-menu";
import { shellSurfaceRegion, tileSurfaceButton } from "./helpers/shell";
import { activeElementInsideTerminal, liveTile, terminalRegion } from "./helpers/terminal";
import {
  chooseTileLimit,
  enterTiles,
  gridSessionIds,
  gridTiles,
  liveTileById,
  menuItem,
  newGroupTabButton,
  openMenu,
  tileBackToGrid,
  tileDiffChip,
  tileEndcap,
  tileGroupControl,
  tileMaximise,
  tileModel,
  tileNoteGlyph,
  tileSessionActions,
  tileTab,
  tilesActionsButton,
  tilesInbox,
} from "./helpers/tiles-tabs";
import { openSettingsDialog, settingsCloseButton } from "./helpers/theme";
import { NO_EFFORT_MODEL } from "../testdata/models";

// What a tile carries from Focus (plan grouped-tile-view): the note panel opened from its glyph,
// the diff chip and the viewer inside it, the model click that dismisses the effort warning,
// maximise over a session that ends, and the focus and node identity of every control. The
// header's and footer's contents, their order and their fit at either limit are render tests.
//
// Daemon shape (Fixture plan): every test takes the per-test `daemon` fixture. A note, an
// effort warning and a diff are per-session daemon state each test sets up from scratch, and
// the view and tile limit are daemon-global prefs.

const cleanups: Array<() => Promise<void>> = [];

test.afterEach(async () => {
  await Promise.all(cleanups.splice(0).map((cleanup) => cleanup()));
});

function trackRepo(repo: ScratchRepo): ScratchRepo {
  cleanups.push(repo.cleanup);
  return repo;
}

test("a tile's note glyph opens, saves and closes the note panel, one tile's panel at a time, and a popped-out panel follows the active tile (REQ-12)", async ({
  page,
  request,
  daemon,
}) => {
  await page.goto(daemon.dashboardUrl);
  const { sessions, cleanup } = await launchTitled(page, daemon, ["nt-a", "nt-b"]);
  try {
    const [a, b] = sessions;
    if (!a || !b) throw new Error("expected 2 sessions");
    for (const s of sessions) await bindClaude(request, daemon, s, `claude-${s.title}`);
    await enterTiles(page);
    await expect(gridTiles(page)).toHaveCount(2);
    const tileA = liveTileById(page, a.id);
    const tileB = liveTileById(page, b.id);
    await expect(terminalRegion(page, "nt-a")).toContainText("MUSTER-STUB-READY", {
      timeout: 15_000,
    });

    await test.step("a tile's note glyph opens the note panel under it, text typed there is saved to that session, and the second Escape closes it and returns focus to that tile's terminal (E7, REQ-12)", async () => {
      await tileNoteGlyph(tileA).click();
      await expect(notePanel(page)).toBeVisible();
      await expect(notePanel(page)).toContainText(/Note\s*·\s*nt-a/);
      // Anchored under the glyph that opened it.
      const glyph = await tileNoteGlyph(tileA).boundingBox();
      const panel = await notePanel(page).boundingBox();
      if (!glyph || !panel) throw new Error("no box for the glyph or the panel");
      expect(panel.y).toBeGreaterThanOrEqual(glyph.y + glyph.height - 4);

      await emptyNoteLine(page).click();
      await expect(noteEditor(page)).toBeFocused();
      await page.keyboard.type("## Where I am\n\nwaiting on review");
      // First Escape saves and shows the rendered note; the panel stays.
      await page.keyboard.press("Escape");
      await expect(noteEditor(page)).toHaveCount(0);
      await expect(notePanel(page).getByRole("heading", { name: "Where I am" })).toBeVisible();
      await expect
        .poll(() => noteOnWire(page, daemon, a.id))
        .toBe("## Where I am\n\nwaiting on review");
      expect(await noteOnWire(page, daemon, b.id)).toBeNull();

      // Second Escape closes it, and keyboard focus returns to that tile's terminal.
      await page.keyboard.press("Escape");
      await expect(notePanel(page)).toHaveCount(0);
      await expect.poll(() => activeElementInsideTerminal(page, "nt-a")).toBe(true);
    });

    await test.step("the glyph again closes the note panel, and opening another tile's note closes the first (REQ-12)", async () => {
      await tileNoteGlyph(tileA).click();
      await expect(notePanel(page)).toContainText(/Note\s*·\s*nt-a/);
      await tileNoteGlyph(tileA).click();
      await expect(notePanel(page)).toHaveCount(0);
      // Closing by the same glyph returns keyboard focus to that tile's terminal, as Escape does.
      await expect.poll(() => activeElementInsideTerminal(page, "nt-a")).toBe(true);

      await tileNoteGlyph(tileA).click();
      await expect(notePanel(page)).toContainText(/Note\s*·\s*nt-a/);
      await tileNoteGlyph(tileB).click();
      await expect(notePanel(page)).toHaveCount(1);
      await expect(notePanel(page)).toContainText(/Note\s*·\s*nt-b/);
    });

    await test.step("in Tiles the active tile's session plays the focused session's part: a popped-out note panel shows for its tile and not for another (REQ-12)", async () => {
      await putNoteViaApi(page, daemon.baseURL, a.id, "note of A");
      await putNoteViaApi(page, daemon.baseURL, b.id, "note of B");

      await tileA.click({ position: { x: 4, y: 4 } });
      await tileNoteGlyph(tileA).click();
      await expect(notePanel(page)).toContainText(/Note\s*·\s*nt-a/);
      await popOutButton(page).click();
      await expect(popInButton(page)).toBeVisible();
      await expect(notePanel(page)).toContainText("note of A");

      // Another tile becomes the active one: A's popped-out panel is not B's, so it goes.
      await tileB.click({ position: { x: 4, y: 4 } });
      await expect(notePanel(page)).toHaveCount(0);

      await tileA.click({ position: { x: 4, y: 4 } });
      await expect(notePanel(page)).toContainText("note of A");
      await expect(popInButton(page)).toBeVisible();
    });
  } finally {
    await cleanup();
  }
});

test("clicking a tile's model while it carries the effort warning clears the warning for that session and leaves another's (E10, REQ-14)", async ({
  page,
  request,
  daemon,
}) => {
  await page.goto(daemon.dashboardUrl);
  const warned = async (title: string): Promise<EffortSession> => {
    const s = await launchBound(page, request, daemon, { title, model: "opus", effort: "max" });
    cleanups.push(s.dir.cleanup);
    await postEffort(request, daemon, s.session, s.claudeId, { level: "high" });
    await expect
      .poll(async () => (await wireEffort(page, daemon, s.session.id)).effortWarning)
      .toEqual({ requested: "max", actual: "high", model: "Opus 4.5" });
    return s;
  };
  const a = await warned("ef-a");
  const b = await warned("ef-b");

  await enterTiles(page);
  await expect(gridTiles(page)).toHaveCount(2);

  await tileModel(liveTileById(page, a.session.id), OPUS_4_5.displayName).click();

  await expect
    .poll(async () => (await wireEffort(page, daemon, a.session.id)).effortWarning)
    .toBeNull();
  // Dismissing leaves the effort itself, and every other session's warning, as they were.
  expect((await wireEffort(page, daemon, a.session.id)).effort).toEqual({ level: "high" });
  expect((await wireEffort(page, daemon, b.session.id)).effortWarning).toEqual({
    requested: "max",
    actual: "high",
    model: "Opus 4.5",
  });
});

// The diff chip, its viewer, the summary poll and every header control's focus, on one grid: A's
// checkout has uncommitted changes, B's is clean. The page clock is installed before the first
// load, so the 5 s summary poll (features/diff.ts POLL_MS) and the 1 s render tick are advanced
// with `page.clock.runFor` instead of being waited out.
test("a tile's diff chip, its viewer and the summary poll follow each checkout, and every header control keeps focus and its node through activation and a render tick (REQ-8, REQ-9, REQ-12, REQ-13, REQ-14, REQ-26)", async ({
  page,
  request,
  daemon,
}) => {
  const POLL_MS = 5_000;
  const repoA = trackRepo(await standardRepo());
  const repoB = trackRepo(await cleanRepo());
  const polls = new SummaryPolls(page);
  await page.clock.install();
  await page.goto(daemon.dashboardUrl);
  const a = await launchBoundDiff(page, request, daemon, repoA, "dv-a");
  const b = await launchBoundDiff(page, request, daemon, repoB, "dv-b");
  await enterTiles(page);
  await expect(gridTiles(page)).toHaveCount(2);
  const tile = liveTileById(page, a.id);
  const tileB = liveTileById(page, b.id);
  await expect(tile).toBeVisible();
  await expect(tileB).toBeVisible();

  await test.step("every tile on screen polls its diff summary again and again while the grid shows (REQ-26)", async () => {
    // Each probe advances the page's clock by one poll period first; a period that finds the
    // previous request still in flight is skipped by design, so the probe repeats until two more
    // requests have gone out for each tile.
    const askedA = polls.requested(a.id);
    const askedB = polls.requested(b.id);
    const afterAPeriod = async (id: number): Promise<number> => {
      await page.clock.runFor(POLL_MS);
      return polls.requested(id);
    };
    await expect.poll(() => afterAPeriod(a.id)).toBeGreaterThanOrEqual(askedA + 2);
    await expect.poll(() => afterAPeriod(b.id)).toBeGreaterThanOrEqual(askedB + 2);
  });

  await test.step("a tile's diff chip opens the viewer inside that tile in place of its surface, and the chip again, the viewer's close and Escape each return the surface that was selected (REQ-13)", async () => {
    // A checkout with no changes has no chip: the other tile shows none.
    await expect(tileDiffChip(tileB)).toHaveCount(0);

    const counts = STANDARD.uncommitted;
    await tileSurfaceButton(page, a.id, "shell").click();
    await expect(shellSurfaceRegion(page, "dv-a")).toBeVisible({ timeout: 15_000 });

    const diff = tile.getByRole("region", { name: "Diff", exact: true });
    const chip = (open: boolean) =>
      tile.getByRole("button", { name: buttonText({ counts, open }), exact: true });
    const returnsToShell = async () => {
      await expect(diff).toHaveCount(0);
      await expect(shellSurfaceRegion(page, "dv-a")).toBeVisible();
      await expect(chip(false)).toBeVisible();
    };

    await chip(false).click();
    await expect(diff).toBeVisible();
    await expect(shellSurfaceRegion(page, "dv-a")).toBeHidden();
    await expect(chip(true)).toBeVisible();
    // The bystander tile's surface is untouched.
    await expect(terminalRegion(page, "dv-b")).toBeVisible();

    await chip(true).click();
    await returnsToShell();

    await chip(false).click();
    await expect(diff).toBeVisible();
    await closeViewerButton(page).click();
    await returnsToShell();

    await chip(false).click();
    await expect(diff).toBeVisible();
    await page.keyboard.press("Escape");
    await returnsToShell();
    // Back to the Claude surface for the focus step below.
    await tileSurfaceButton(page, a.id, "claude").click();
  });

  await test.step("a tile's diff chip carries the Focus button's text and follows the checkout within the poll, appearing with a change and going when it is reverted (REQ-26)", async () => {
    await expect(tileDiffChip(tileB)).toHaveCount(0);
    // Each probe advances the page's clock by one poll period, so the chip must follow the
    // checkout within the poll, never on some other path.
    const afterAPoll = async (probe: () => Promise<number>): Promise<number> => {
      await page.clock.runFor(POLL_MS);
      return await probe();
    };

    await writeIn(repoB, APP_PATH, appText({ 3: "app line 03 EDITED" }));
    const edited = tileB.getByRole("button", {
      name: buttonText({ counts: { files: 1, additions: 1, deletions: 1 } }),
      exact: true,
    });
    await expect.poll(() => afterAPoll(() => edited.count())).toBe(1);
    await expect(edited).toBeVisible();

    await git(repoB.path, "checkout", "--", APP_PATH);
    await expect.poll(() => afterAPoll(() => tileDiffChip(tileB).count())).toBe(0);
  });

  await test.step("a tile's header controls keep focus and their node through activation and a render tick (REQ-8, REQ-9, REQ-12, REQ-13, REQ-14)", async () => {
    await postEffort(request, daemon, a, "claude-dv-a", { level: null });
    await expect(tileDiffChip(tile)).toBeVisible();

    const closeMenu = async () => {
      await expect(openMenu(page)).toBeVisible();
      await page.keyboard.press("Escape");
      await expect(openMenu(page)).toHaveCount(0);
    };
    await expectFocusAndNodeSurviveClockTick(page, tileSessionActions(tile), "Enter", closeMenu);
    await expectFocusAndNodeSurviveClockTick(page, tileGroupControl(tile), "Enter", closeMenu);
    // No warning stands, so activating the model changes nothing.
    await expectFocusAndNodeSurviveClockTick(
      page,
      tileModel(tile, NO_EFFORT_MODEL.displayName),
      "Enter",
    );
    await expectFocusAndNodeSurviveClockTick(page, tileMaximise(tile), "Enter", async () => {
      await expect(gridTiles(page)).toHaveCount(1);
    });
    await expect(tileBackToGrid(tile)).toBeFocused();
    await page.keyboard.press("Enter");
    await expect(gridTiles(page)).toHaveCount(2);

    // The note glyph opens a panel that takes keyboard focus into it, and closing it by the
    // glyph returns focus to the tile's terminal (REQ-12), so the glyph is not the focused node
    // at the end: what it owes is that the node the key activated is still the tile's glyph
    // after the close and a tick, rebuilt by neither. The diff chip's toggle moves no focus, so
    // it keeps the helper's focus check.
    await expect(terminalRegion(page, "dv-a")).toContainText("MUSTER-STUB-READY", {
      timeout: 15_000,
    });
    const glyph = tileNoteGlyph(tile);
    await glyph.focus();
    await glyph.evaluate((el) => {
      Reflect.set(el, "__e2eGlyph", "tagged");
    });
    await page.keyboard.press("Enter");
    await expect(notePanel(page)).toBeVisible();
    await glyph.click();
    await expect(notePanel(page)).toHaveCount(0);
    await expect.poll(() => activeElementInsideTerminal(page, "dv-a")).toBe(true);
    // Past one render tick on the page's clock.
    await page.clock.runFor(1_300);
    expect(await glyph.evaluate((el) => Reflect.get(el, "__e2eGlyph"))).toBe("tagged");
    await expect.poll(() => activeElementInsideTerminal(page, "dv-a")).toBe(true);
    await expectFocusAndNodeSurviveClockTick(page, tileDiffChip(tile), "Enter", async () => {
      await expect(tile.getByRole("region", { name: "Diff", exact: true })).toBeVisible();
      await tileDiffChip(tile).click();
      await expect(viewer(page)).toHaveCount(0);
    });
  });
});

// Three sessions, A in Alpha and B in Bravo: the tab bar's controls, a keyboard Move to and a
// session ending under a maximised tile. The page clock is installed before the first load so
// the tick-survival checks advance it past the 1 s render tick instead of waiting.
test("the tab-bar controls keep focus through a tick, Move to works by keyboard alone, and a session ending under a maximised tile restores the grid (REQ-1, REQ-7, REQ-9, REQ-11, REQ-17, REQ-18)", async ({
  page,
  daemon,
}) => {
  await page.clock.install();
  await page.goto(daemon.dashboardUrl);
  const { sessions, cleanup } = await launchTitled(page, daemon, ["kb-a", "kb-b", "kb-c"]);
  try {
    const [a, b] = sessions;
    if (!a || !b) throw new Error("expected 3 sessions");
    await createGroupViaApi(page, daemon, "Alpha", [a.id]);
    const bravo = await createGroupViaApi(page, daemon, "Bravo", [b.id]);
    await enterTiles(page);
    await expect(gridTiles(page)).toHaveCount(3);

    await test.step("the tab-bar controls keep focus and their node through activation and a render tick (REQ-1, REQ-11, REQ-17, REQ-18)", async () => {
      // Activating the chosen tab changes nothing, and the tab keeps its focus.
      await expectFocusAndNodeSurviveClockTick(page, tileTab(page, "All"), "Enter");

      // The three openers open something and Escape closes it: focus comes back to the opener.
      const closeMenu = async () => {
        await expect(openMenu(page)).toBeVisible();
        await page.keyboard.press("Escape");
        await expect(openMenu(page)).toHaveCount(0);
      };
      await expectFocusAndNodeSurviveClockTick(page, tilesActionsButton(page), "Enter", closeMenu);
      await expectFocusAndNodeSurviveClockTick(page, tilesInbox(page), "Enter", async () => {
        // An empty inbox has no list to open: the key does nothing and focus stays.
        await settleFor(page, 200);
      });
      await expectFocusAndNodeSurviveClockTick(page, newGroupTabButton(page), "Enter", async () => {
        const dialog = page.getByRole("dialog", { name: "New group", exact: true });
        await expect(dialog).toBeVisible();
        await page.keyboard.press("Escape");
        await expect(dialog).toBeHidden();
      });
    });

    await test.step("Move to chosen by keyboard alone from a tile's group control moves the session (REQ-9)", async () => {
      await tileGroupControl(liveTileById(page, a.id)).focus();
      await page.keyboard.press("Enter");
      await expect(openMenu(page)).toBeVisible();
      await menuItem(page, "Bravo").focus();
      await page.keyboard.press("Enter");
      await expect
        .poll(async () => {
          const res = await page.request.get(`${daemon.baseURL}/api/state`);
          const state = (await res.json()) as {
            sessions: Array<{ id: number; groupId: number | null }>;
          };
          return state.sessions.find((s) => s.id === a.id)?.groupId;
        })
        .toBe(bravo.id);
      await expect(liveTile(page, "kb-a")).toBeVisible();
    });

    await test.step("a session ending while its tile is maximised restores the grid with the ended tile in its slot (REQ-7, edge case 5, INV-2)", async () => {
      await expect(gridTiles(page)).toHaveCount(3);
      const order = await gridSessionIds(page);

      const tile = liveTileById(page, b.id);
      await tileMaximise(tile).click();
      await expect(gridTiles(page)).toHaveCount(1);

      // The pane dies without a SessionEnd hook: liveness marks the session ended.
      await daemon.killTmuxWindow(b.tmuxTarget);

      await expect(gridTiles(page)).toHaveCount(3);
      await expect.poll(() => gridSessionIds(page)).toEqual(order);
      await expect(tileEndcap(tile)).toContainText(/session ended/i);
      await expect(tileBackToGrid(tile)).toHaveCount(0);
      await expect(tileMaximise(tile)).toBeVisible();
    });
  } finally {
    await cleanup();
  }
});

test("the tile limit radios keep focus and their node when a key checks one and a tick passes (REQ-16)", async ({
  page,
  daemon,
}) => {
  await page.clock.install();
  await page.goto(daemon.dashboardUrl);
  const { cleanup } = await launchTitled(
    page,
    daemon,
    Array.from({ length: 6 }, (_, i) => `fl-${i}`),
  );
  try {
    await enterTiles(page);
    await expect(gridTiles(page)).toHaveCount(4);
    const dialog = await openSettingsDialog(page);
    const radio = dialog.getByRole("radio", { name: "3×2", exact: true });
    await expect(dialog.getByRole("radio", { name: "2×2", exact: true })).toBeChecked();

    await expectFocusAndNodeSurviveClockTick(page, radio, "Space", async () => {
      await expect(radio).toBeChecked();
    });
    await expect(gridTiles(page)).toHaveCount(6);

    await settingsCloseButton(dialog).click();
    await expect(dialog).toBeHidden();
    // The same choice, made through the helper, leaves the limit where the key put it.
    await chooseTileLimit(page, "3×2");
    await expect(gridTiles(page)).toHaveCount(6);
  } finally {
    await cleanup();
  }
});
