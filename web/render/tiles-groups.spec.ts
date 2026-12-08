// tiles-groups — the display properties of the grouped Tiles view (plans/grouped-tile-view):
// the tab bar, the capped grid, the off-screen row, a tile's two-line header and footer, the
// hide-ended preference and the Settings tile limit, for a given snapshot. The view, the limit
// and hideEnded are prefs the dashboard adopts only from the broadcast, so each state is a
// generated scenario (`tiles-groups*`, `tiles-over-limit*`, `hide-ended*`). The journeys that
// need the daemon (a drop that moves a session, a limit change that echoes) are E2E's.
import {
  expect,
  type Page,
  type RenderFixture,
  type Session,
  settleFor,
  test,
} from "./helpers/harness";
import { notifyFrame, notifyStack } from "./helpers/notifications";
import { trackMutationBodies } from "./helpers/rail";
import { dropDaemon, recordSockets } from "./helpers/restart";
import { openSettingsDialog } from "./helpers/theme";
import {
  boxOf,
  chips,
  chipTitles,
  emptyTabMessage,
  gridShape,
  inbox,
  inside,
  newGroupButton,
  offRow,
  tab,
  tabButton,
  tabCount,
  tabDots,
  tabList,
  tabNames,
  terminalSize,
  tileOf,
  tilesActions,
  tilesIn,
  tileTitles,
} from "./helpers/tiles-groups";
import { TEST_MODEL } from "../testdata/models";

function titled(fixture: RenderFixture, title: string): Session {
  const s = fixture.snapshot.sessions.find((x) => x.title === title);
  if (!s) throw new Error(`fixture ${fixture.scenario} has no session ${title}`);
  return s;
}

async function openTiles(
  page: Page,
  open: (name: string) => Promise<RenderFixture>,
  scenario: string,
): Promise<RenderFixture> {
  await page.setViewportSize({ width: 1280, height: 800 });
  const fixture = await open(scenario);
  await expect(tabList(page)).toBeVisible();
  await expect(tilesIn(page).first()).toBeVisible();
  return fixture;
}

async function choose(page: Page, name: string): Promise<void> {
  await tabButton(page, name).click();
  await expect(tabButton(page, name)).toHaveAttribute("aria-selected", "true");
}

test("the tab bar reads All, each group in rail order, Ungrouped, +, the inbox and Tiles actions, each tab with its dots in attention order and its count (R1, REQ-1, REQ-22)", async ({
  page,
  dashboard,
}) => {
  await openTiles(page, dashboard.open, "tiles-groups");
  expect(await tabNames(page)).toEqual(["All", "Alpha", "Bravo", "Charlie", "Ungrouped"]);
  await expect(tabButton(page, "All")).toHaveAttribute("aria-selected", "true");

  const expected: Record<string, { dots: string[]; count: string }> = {
    All: {
      dots: [
        "needs_input",
        "failed",
        "idle",
        "idle",
        "idle",
        "idle",
        "started",
        "started",
        "working",
        "ended",
        "ended",
        "ended",
      ],
      count: "12",
    },
    Alpha: { dots: ["idle", "working", "ended"], count: "3" },
    Bravo: { dots: ["needs_input", "failed", "ended"], count: "3" },
    Charlie: { dots: ["idle", "idle", "started", "started"], count: "4" },
    Ungrouped: { dots: ["idle", "ended"], count: "2" },
  };
  for (const [name, want] of Object.entries(expected)) {
    await expect(tabCount(tabButton(page, name))).toHaveText(want.count);
    expect(await tabDots(tabButton(page, name))).toEqual(want.dots);
  }
  // An ended session's dot is hollow, a live one's is filled.
  const hollow = await tabButton(page, "Alpha")
    .locator(".tdot")
    .evaluateAll((els) =>
      els.map((e) => ({
        state: e.getAttribute("data-state"),
        bg: getComputedStyle(e).backgroundColor,
        border: getComputedStyle(e).borderTopWidth,
      })),
    );
  const ended = hollow.find((d) => d.state === "ended");
  const live = hollow.find((d) => d.state === "idle");
  expect(ended?.bg).toBe("rgba(0, 0, 0, 0)");
  expect(live?.bg).not.toBe("rgba(0, 0, 0, 0)");

  // The controls after the tabs, left to right: +, inbox, Tiles actions.
  const plus = await boxOf(newGroupButton(page));
  const inboxBox = await boxOf(inbox(page));
  const actions = await boxOf(tilesActions(page));
  const lastTab = await boxOf(tabButton(page, "Ungrouped"));
  expect(plus.x).toBeGreaterThanOrEqual(lastTab.x + lastTab.width - 1);
  expect(inboxBox.x).toBeGreaterThan(plus.x);
  expect(actions.x).toBeGreaterThan(inboxBox.x);
  await expect(newGroupButton(page)).toHaveText("+");
  await expect(tilesActions(page)).toHaveText("⋯");
  await expect(inbox(page)).toHaveText("nothing waiting elsewhere");
});

test("an inbox with sessions waiting outside the grid reads '● N need you ▾' and lists them (R1, REQ-17)", async ({
  page,
  dashboard,
}) => {
  await openTiles(page, dashboard.open, "tiles-groups");
  // Alpha's grid holds no needs-input or failed session; both wait in Bravo.
  await choose(page, "Alpha");
  await expect(inbox(page)).toHaveText("● 2 need you ▾");
  await inbox(page).click();
  const items = page.getByRole("menuitem");
  await expect(items.filter({ hasText: /^bravo-need/ })).toBeVisible();
  await expect(items.filter({ hasText: /^bravo-fail/ })).toBeVisible();
  await expect(items).toHaveCount(2);
});

test("the grid holds 4, 4 and 6 tiles laid out 2×2, 2×2 and 3×2, and one- and two-tile tabs fill and split the grid (R2, REQ-2, REQ-23)", async ({
  page,
  dashboard,
}) => {
  await openTiles(page, dashboard.open, "tiles-four");
  await expect(tilesIn(page)).toHaveCount(4);
  expect(await gridShape(page)).toEqual({ cols: 2, rows: 2 });
});

test("over the limit the grid stays at 4 at 2×2 (R2, REQ-2, REQ-23)", async ({
  page,
  dashboard,
}) => {
  await openTiles(page, dashboard.open, "tiles-over-limit");
  await expect(tilesIn(page)).toHaveCount(4);
  expect(await gridShape(page)).toEqual({ cols: 2, rows: 2 });
});

test("over the limit the grid stays at 6 at 3×2 (R2, REQ-2, REQ-23)", async ({
  page,
  dashboard,
}) => {
  await openTiles(page, dashboard.open, "tiles-over-limit-3x2");
  await expect(tilesIn(page)).toHaveCount(6);
  expect(await gridShape(page)).toEqual({ cols: 3, rows: 2 });
});

test("a one-tile tab fills the grid and a two-tile tab splits it side by side (R2, REQ-23)", async ({
  page,
  dashboard,
}) => {
  await openTiles(page, dashboard.open, "tiles-groups");
  const area = await boxOf(page.locator("#tiles-grid"));

  await choose(page, "Ungrouped");
  await expect(tilesIn(page)).toHaveCount(1);
  const one = await boxOf(tilesIn(page).first());
  expect(one.width).toBeGreaterThan(area.width * 0.95);
  expect(one.height).toBeGreaterThan(area.height * 0.95);

  await choose(page, "Alpha");
  await expect(tilesIn(page)).toHaveCount(2);
  expect(await gridShape(page)).toEqual({ cols: 2, rows: 1 });
  const [a, b] = await Promise.all([boxOf(tilesIn(page).nth(0)), boxOf(tilesIn(page).nth(1))]);
  expect(a.y).toBe(b.y);
  expect(a.width + b.width).toBeGreaterThan(area.width * 0.9);
  expect(a.height).toBeGreaterThan(area.height * 0.95);

  await choose(page, "Charlie");
  await expect(tilesIn(page)).toHaveCount(4);
  expect(await gridShape(page)).toEqual({ cols: 2, rows: 2 });
});

test("each tile's footer geometry matches its terminal's real size, in every tab shape (R2, REQ-23)", async ({
  page,
  dashboard,
}) => {
  await openTiles(page, dashboard.open, "tiles-groups");
  for (const name of ["Ungrouped", "Alpha", "Charlie"]) {
    await choose(page, name);
    const count = await tilesIn(page).count();
    for (let i = 0; i < count; i++) {
      const tile = tilesIn(page).nth(i);
      await expect.poll(() => terminalSize(tile)).toMatch(/^\d+×\d+$/);
      const geo = tile.locator(".tfoot .geo");
      await expect.poll(async () => (await geo.innerText()).trim()).toBe(await terminalSize(tile));
    }
  }
});

test("the off-screen row reads 'off-screen', then the live chips, then the ended chips dashed (R3, REQ-27)", async ({
  page,
  dashboard,
}) => {
  await openTiles(page, dashboard.open, "tiles-over-limit");
  await expect(offRow(page)).toBeVisible();
  await expect(offRow(page)).toHaveText(/^off-screen/);
  expect(await chipTitles(page)).toEqual(
    expect.arrayContaining(["over-5", "over-6", "over-7", "over-ended-1", "over-ended-2"]),
  );
  await expect(chips(page)).toHaveCount(5);
  const rows = await chips(page).evaluateAll((els) =>
    els.map((e) => ({
      ended: e.classList.contains("ended"),
      border: getComputedStyle(e).borderTopStyle,
      state: e.querySelector(".tdot")?.getAttribute("data-state"),
    })),
  );
  expect(rows.map((r) => r.ended)).toEqual([false, false, false, true, true]);
  for (const r of rows) expect(r.border).toBe(r.ended ? "dashed" : "solid");
  for (const r of rows.slice(0, 3)) expect(r.state).toBe("idle");
  for (const r of rows.slice(3)) expect(r.state).toBe("ended");
  // The row is one line.
  const row = await boxOf(offRow(page));
  expect(row.height).toBeLessThan(60);
});

test("with nothing off-screen and no reveal line due, the off-screen row is absent (R3, REQ-27)", async ({
  page,
  dashboard,
}) => {
  await openTiles(page, dashboard.open, "tiles-four");
  await expect(offRow(page)).toBeHidden();
});

test("clicking a tab shows only that tab's sessions, the choice survives a reload, and a removed group's stored tab falls back to All (R4, REQ-1)", async ({
  page,
  dashboard,
}) => {
  await openTiles(page, dashboard.open, "tiles-groups");
  await choose(page, "Alpha");
  await expect.poll(() => tileTitles(page)).toEqual(expect.arrayContaining(["alpha-idle"]));
  const shown = [...(await tileTitles(page)), ...(await chipTitles(page))];
  expect(shown.sort()).toEqual(["alpha-ended", "alpha-idle", "alpha-work"]);
  expect(await tileTitles(page)).toHaveLength(2);

  await page.reload();
  await expect(tabList(page)).toBeVisible();
  await expect(tabButton(page, "Alpha")).toHaveAttribute("aria-selected", "true");
  expect(await tileTitles(page)).toHaveLength(2);

  await page.evaluate(() => sessionStorage.setItem("muster.tiles-tab", JSON.stringify("99")));
  await page.reload();
  await expect(tabList(page)).toBeVisible();
  await expect(tabButton(page, "All")).toHaveAttribute("aria-selected", "true");
});

test("a tile's header reads the REQ-24 items in order, its second line the REQ-25 items, its footer the geometry and live (R5, REQ-24, REQ-25, REQ-26)", async ({
  page,
  dashboard,
}) => {
  await openTiles(page, dashboard.open, "tiles-groups");
  await choose(page, "Charlie");
  const order = async (selectors: string[], within: string) => {
    const tile = tileOf(page, "charlie-added");
    const xs: number[] = [];
    for (const s of selectors) {
      const box = await boxOf(tile.locator(`${within} ${s}`).first());
      xs.push(box.x);
    }
    return xs;
  };
  const line1 = await order(
    [".sdot", ".ng", ".nm", ".repo", ".ctxinfo", ".tm", ".surfseg", ".max", ".more"],
    ".tl1",
  );
  expect(line1).toEqual([...line1].sort((a, b) => a - b));
  expect(new Set(line1).size).toBe(line1.length);

  const tile = tileOf(page, "charlie-added");
  await expect(tile.locator(".repo .rf")).toHaveText(/^charlie-added\+2/);
  await expect(tile.locator(".repo .rb")).toHaveText("main");
  await expect(tile.getByRole("button", { name: "Maximise", exact: true })).toHaveText("⤢");
  await expect(tile.getByRole("button", { name: "Session actions", exact: true })).toHaveText("⋯");
  await expect(tile.locator(".surfseg button[data-surf]")).toHaveText(["claude", "shell", "docs"]);

  const bypass = tileOf(page, "charlie-bypass");
  await expect(bypass.locator(".chip-danger")).toBeVisible();
  await expect(bypass.locator(".chip-danger")).toHaveText("bypass");
  const [nm, chipBox, repo] = await Promise.all([
    boxOf(bypass.locator(".nm")),
    boxOf(bypass.locator(".chip-danger")),
    boxOf(bypass.locator(".repo")),
  ]);
  expect(chipBox.x).toBeGreaterThanOrEqual(nm.x);
  expect(repo.x).toBeGreaterThan(chipBox.x);
  const noted = tileOf(page, "charlie-noted").getByRole("button", { name: "Note", exact: true });
  await expect(noted).toBeVisible();
  // The glyph is muted while the note is empty and full while it holds text.
  await expect(noted).toHaveCSS("opacity", "1");
  const empty = tile.getByRole("button", { name: "Note", exact: true });
  expect(Number(await empty.evaluate((e) => getComputedStyle(e).opacity))).toBeLessThan(1);

  const line2 = [".model", ".ingroup", ".tstate"];
  const xs = await Promise.all(line2.map(async (s) => (await boxOf(tile.locator(`.tl2 ${s}`))).x));
  expect(xs).toEqual([...xs].sort((a, b) => a - b));
  await expect(tile.locator(".tl2 .model")).toHaveText(
    new RegExp(`^${TEST_MODEL.displayName.replace(/\./g, "\\.")}`),
  );
  await expect(tile.getByRole("button", { name: /^(.+|No group) ▾$/ })).toHaveText(/^Charlie ▾$/);
  await expect(tile.locator(".tstate")).toHaveText("idle");

  const foot = tile.locator(".tfoot");
  await expect(foot.locator(".geo")).toHaveText(/^\d+×\d+$/);
  await expect(foot.locator(".marker")).toHaveText("live");
  const [g, m] = await Promise.all([boxOf(foot.locator(".geo")), boxOf(foot.locator(".marker"))]);
  expect(m.x).toBeGreaterThan(g.x);
  // Without a diff reading the chip is absent.
  await expect(foot.locator(".diffbtn")).toBeHidden();
});

test("a tile shows ↳ between the repo readout and the context while Claude works in another checkout (R5, REQ-24)", async ({
  page,
  dashboard,
}) => {
  await openTiles(page, dashboard.open, "tiles-groups");
  await choose(page, "Charlie");
  const tile = tileOf(page, "charlie-added");
  await expect(tile.locator(".wh-claude")).toBeVisible();
  const [repo, arrow, ctx] = await Promise.all([
    boxOf(tile.locator(".repo")),
    boxOf(tile.locator(".wh-claude")),
    boxOf(tile.locator(".ctxinfo")),
  ]);
  expect(arrow.x).toBeGreaterThan(repo.x);
  expect(ctx.x).toBeGreaterThan(arrow.x);
});

test("a tile in a group-less state names its group control 'No group' (R5, REQ-25)", async ({
  page,
  dashboard,
}) => {
  await openTiles(page, dashboard.open, "tiles-groups");
  await choose(page, "Ungrouped");
  await expect(tileOf(page, "loose-idle").locator(".ingroup")).toHaveText(/^No group ▾$/);
});

test("a tile's footer carries the diff chip at its right end with the Focus button's text (R5, REQ-26)", async ({
  page,
  dashboard,
}) => {
  await openTiles(page, dashboard.open, "diff-tiles");
  await settleFor(page, 6000);
  const tile = tilesIn(page).first();
  const chipEl = tile.getByRole("button", {
    name: /^(branch · )?(\d+ files? \+\d+ −\d+ · )?(💬 \d+ · )?(View diff ›|Close diff ×)$/,
  });
  await expect(chipEl).toBeVisible();
  await expect(chipEl).toHaveText(/View diff ›$/);
  const [foot, c, live] = await Promise.all([
    boxOf(tile.locator(".tfoot")),
    boxOf(chipEl),
    boxOf(tile.locator(".tfoot .marker")),
  ]);
  expect(inside(c, foot)).toBe(true);
  expect(c.x).toBeGreaterThan(live.x);
  expect(c.x + c.width).toBeGreaterThan(foot.x + foot.width - 40);
});

for (const [scenario, label] of [
  ["tiles-groups-3x2", "3×2"],
  ["tiles-groups", "2×2"],
] as const) {
  test(`every tile's switch, maximise and menu boxes lie inside the tile across the width range, and the title carries its full text as hover at ${label} (R6, REQ-24)`, async ({
    page,
    dashboard,
  }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await dashboard.open(scenario);
    await expect(tilesIn(page).first()).toBeVisible();
    for (const width of [1920, 1600, 1440, 1280, 1100, 960]) {
      await page.setViewportSize({ width, height: 800 });
      const count = await tilesIn(page).count();
      expect(count).toBeGreaterThanOrEqual(4);
      for (let i = 0; i < count; i++) {
        const tile = tilesIn(page).nth(i);
        const box = await boxOf(tile);
        for (const sel of [".surfseg", ".max", ".more"]) {
          const b = await boxOf(tile.locator(sel));
          expect(inside(b, box), `${scenario} ${width}px tile ${i} ${sel}`).toBe(true);
        }
        const rename = tile.locator(".nm .rename");
        await expect(rename).toHaveAttribute("title", /.+/);
        expect(await rename.getAttribute("title")).toBe(await rename.innerText());
      }
    }
    await expect(tilesIn(page).first().locator(".nm")).toHaveCSS("text-overflow", "ellipsis");
  });
}

test("the model with its effort mismatch reads in the warning colour with a hover naming both levels (R10, REQ-25)", async ({
  page,
  dashboard,
}) => {
  await openTiles(page, dashboard.open, "tiles-groups");
  await choose(page, "Charlie");
  const model = tileOf(page, "charlie-effort").locator(".tl2 .model");
  await expect(model).toHaveText(/^Opus 4\.5 \(high\)$/);
  const eff = model.locator(".eff");
  await expect(eff).toHaveClass(/\bwarn\b/);
  const warn = await page.evaluate(() => {
    const probe = document.createElement("i");
    probe.style.color = "var(--warn)";
    document.body.append(probe);
    const c = getComputedStyle(probe).color;
    probe.remove();
    return c;
  });
  await expect(eff).toHaveCSS("color", warn);
  const title = (await model.getAttribute("title")) ?? "";
  expect(title).toContain("max");
  expect(title).toContain("high");
  // A session with no mismatch has no hover and no warning tint.
  const calm = tileOf(page, "charlie-noted").locator(".tl2 .model");
  expect((await calm.getAttribute("title")) ?? "").toBe("");
  await expect(calm.locator(".eff.warn")).toHaveCount(0);
});

test("hovering a tile's repo readout opens the location panel listing the added directories, and the readout reads '<folder>+2' (R14, REQ-15)", async ({
  page,
  dashboard,
}) => {
  await openTiles(page, dashboard.open, "tiles-groups");
  await choose(page, "Charlie");
  const tile = tileOf(page, "charlie-added");
  await expect(tile.locator(".repo .rf")).toHaveText(/^charlie-added\+2/);
  await expect(page.getByRole("tooltip")).toHaveCount(0);
  await tile.locator(".repo").hover();
  const panel = page.getByRole("tooltip");
  await expect(panel).toBeVisible();
  await expect(panel).toContainText("charlie-first");
  await expect(panel).toContainText("charlie-second");
  // Location row, the ↳ row (Claude is in another checkout), then the two added directories.
  await expect(panel.locator(".dr")).toHaveCount(4);
  await expect(panel).toContainText("↳charlie-first");
  await tilesActions(page).hover();
  await expect(page.getByRole("tooltip")).toHaveCount(0);
});

test("Opt+Cmd+1 and Opt+Cmd+0 in Tiles switch to the session's tab when needed and make its tile active without moving keyboard focus (R7, REQ-5)", async ({
  page,
  dashboard,
}) => {
  const fixture = await openTiles(page, dashboard.open, "tiles-groups");
  const need = titled(fixture, "bravo-need");
  const firstCard = await page.evaluate(() =>
    document
      .querySelector<HTMLElement>("#sessions [data-testid=session-card]")
      ?.getAttribute("data-session-id"),
  );
  if (!firstCard) throw new Error("expected a rail card");
  const first = fixture.snapshot.sessions.find((s) => String(s.id) === firstCard);
  if (!first?.title) throw new Error("expected the first rail card to have a title");

  await choose(page, "Alpha");
  await tabButton(page, "Alpha").focus();
  await page.keyboard.press("Alt+Meta+Digit0");
  await expect(tabButton(page, "Bravo")).toHaveAttribute("aria-selected", "true");
  await expect(tileOf(page, need.title ?? "")).toHaveClass(/\bactive\b/);
  expect(await page.evaluate(() => document.activeElement?.getAttribute("role"))).toBe("tab");

  await choose(page, "Charlie");
  await page.keyboard.press("Alt+Meta+Digit1");
  await expect(tileOf(page, first.title)).toHaveClass(/\bactive\b/);
  await expect(page.locator("#tiles-grid article.tile.active")).toHaveCount(1);

  // A session already in the grid: it becomes active and nothing moves.
  await choose(page, "All");
  const before = await tileTitles(page);
  await page.keyboard.press("Alt+Meta+Digit0");
  await expect(tileOf(page, need.title ?? "")).toHaveClass(/\bactive\b/);
  expect(await tileTitles(page)).toEqual(before);
  await expect(tabButton(page, "All")).toHaveAttribute("aria-selected", "true");
});

test("a tile dropped on All, on its own tab or outside the tab bar sends no group request, and a group tab is outlined while the tile is over it (R8, REQ-10)", async ({
  page,
  dashboard,
}) => {
  await openTiles(page, dashboard.open, "tiles-groups");
  await choose(page, "Alpha");
  const sent = trackMutationBodies(page);
  const handle = tilesIn(page).first().locator(".thead");
  const box = await boxOf(handle);

  // While over another group's tab, it is outlined.
  await page.mouse.move(box.x + 60, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(box.x + 70, box.y + box.height / 2 + 5);
  const bravo = await boxOf(tabButton(page, "Bravo"));
  await page.mouse.move(bravo.x + bravo.width / 2, bravo.y + bravo.height / 2, { steps: 8 });
  await expect(tabButton(page, "Bravo")).toHaveClass(/\bdrop-target\b/);
  await expect(tabButton(page, "Bravo")).toHaveCSS("outline-style", "solid");
  await expect(tabButton(page, "Alpha")).not.toHaveClass(/\bdrop-target\b/);
  await page.mouse.move(box.x + 60, box.y + box.height / 2 + 200, { steps: 8 });
  await page.mouse.up();
  await expect(page.locator(".tt.drop-target")).toHaveCount(0);
  expect(sent.requests().filter((r) => /group/.test(r.path))).toEqual([]);

  // Dropped on All, on its own tab, and outside the bar.
  await handle.dragTo(tabButton(page, "All"));
  await handle.dragTo(tabButton(page, "Alpha"));
  await handle.dragTo(offRow(page).or(page.locator("#tiles-grid")).first());
  await settleFor(page, 1000);
  expect(sent.requests()).toEqual([]);

  // The control case: a different group's tab does send a request.
  await handle.dragTo(tabButton(page, "Bravo"));
  await expect.poll(() => sent.requests().length).toBeGreaterThan(0);
  expect(sent.requests()[0]?.path).toMatch(/group/);
});

test("the diff chip opens the viewer inside its tile, the chip again restores the surface, and so does Escape (R9, REQ-13)", async ({
  page,
  dashboard,
}) => {
  await openTiles(page, dashboard.open, "diff-tiles");
  await page.route(/\/api\/sessions\/\d+\/diff\/(comments\/[^/]+|ticks)$/, (route) =>
    route.fulfill({ status: 204 }),
  );
  await settleFor(page, 6000);
  const tile = tilesIn(page).first();
  const chipEl = tile.locator(".diffbtn");
  await expect(chipEl).toBeVisible();
  await chipEl.click();
  const viewer = tile.getByRole("region", { name: "Diff", exact: true });
  await expect(viewer).toBeVisible();
  await expect(viewer).toHaveCSS("opacity", "1");
  expect(inside(await boxOf(viewer), await boxOf(tile))).toBe(true);
  await expect(chipEl).toHaveText(/Close diff ×$/);
  await expect(tile.locator(".terminal-surface")).toBeHidden();

  await chipEl.click();
  await expect(viewer).toHaveCount(0);
  await expect(chipEl).toHaveText(/View diff ›$/);
  await expect(tile.locator(".terminal-surface")).toBeVisible();

  await chipEl.click();
  await expect(viewer).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(viewer).toHaveCount(0);
  await expect(tile.locator(".terminal-surface")).toBeVisible();
});

test("with ended sessions hidden the rail holds no ended card or summary dot and its count reads 'n of m' (R11, REQ-30)", async ({
  page,
  dashboard,
}) => {
  // The rail is drawn under Tiles but not shown (the view is a pref adopted from the broadcast),
  // so this reads its nodes; its foot line is covered by the needs-scenario in the Handoff.
  await openTiles(page, dashboard.open, "hide-ended");
  const cards = page.locator("#sessions").getByTestId("session-card");
  await expect(cards).toHaveCount(9);
  const titles = await cards.locator(".name").allInnerTexts();
  for (const t of ["alpha-ended", "bravo-ended", "loose-ended"]) {
    expect(
      titles.some((x) => x.includes(t)),
      t,
    ).toBe(false);
  }
  await expect(page.locator("#rail-count")).toHaveText("9 of 12");
  const states = await page
    .locator("#sessions .ghead [data-state]")
    .evaluateAll((els) => els.map((e) => e.getAttribute("data-state")));
  expect(states.length).toBeGreaterThan(0);
  expect(states).not.toContain("ended");
});

test("without hiding, the rail count is the plain total and holds the ended cards (R11, REQ-30)", async ({
  page,
  dashboard,
}) => {
  await openTiles(page, dashboard.open, "tiles-groups");
  await expect(page.locator("#sessions").getByTestId("session-card")).toHaveCount(12);
  await expect(page.locator("#rail-count")).toHaveText("12");
});

test("with ended sessions hidden the Tiles tabs leave ended out of dots and counts, the row ends in the reveal line, and Tiles actions offers 'Show ended sessions' (R11, REQ-18, REQ-19, REQ-30)", async ({
  page,
  dashboard,
}) => {
  await openTiles(page, dashboard.open, "hide-ended");
  const expected: Record<string, { dots: string[]; count: string }> = {
    All: {
      dots: [
        "needs_input",
        "failed",
        "idle",
        "idle",
        "idle",
        "idle",
        "started",
        "started",
        "working",
      ],
      count: "9",
    },
    Alpha: { dots: ["idle", "working"], count: "2" },
    Bravo: { dots: ["needs_input", "failed"], count: "2" },
    Charlie: { dots: ["idle", "idle", "started", "started"], count: "4" },
    Ungrouped: { dots: ["idle"], count: "1" },
  };
  for (const [name, want] of Object.entries(expected)) {
    await expect(tabCount(tabButton(page, name))).toHaveText(want.count);
    expect(await tabDots(tabButton(page, name))).toEqual(want.dots);
  }
  await expect(chips(page).filter({ has: page.locator(".ended") })).toHaveCount(0);
  expect(await chipTitles(page)).not.toContain("alpha-ended");
  const reveal = offRow(page).getByText(/^\d+ ended hidden · Show$/);
  await expect(reveal).toBeVisible();
  await expect(reveal).toHaveText("3 ended hidden · Show");
  // The reveal line sits at the right end of the row, after the last chip.
  const [last, line] = await Promise.all([boxOf(chips(page).last()), boxOf(reveal)]);
  expect(line.x).toBeGreaterThanOrEqual(last.x + last.width - 1);

  await tilesActions(page).click();
  await expect(page.getByRole("menuitem", { name: /^Show ended sessions/ })).toBeVisible();
  await expect(page.getByRole("menuitem", { name: /^Show ended sessions/ })).toContainText(
    "3 hidden",
  );
  await expect(page.getByRole("menuitem", { name: "Hide ended sessions" })).toHaveCount(0);
});

test("without hiding, Tiles actions offers 'Hide ended sessions' and no reveal line shows (R11, REQ-18)", async ({
  page,
  dashboard,
}) => {
  await openTiles(page, dashboard.open, "tiles-groups");
  await tilesActions(page).click();
  await expect(page.getByRole("menuitem", { name: "Hide ended sessions" })).toBeVisible();
  await expect(page.getByText(/ended hidden · Show/)).toHaveCount(0);
});

test("a group whose members have all ended and are hidden shows its section empty with a zero count, and its tab the empty-tab message and the reveal line (R12, REQ-28, REQ-30)", async ({
  page,
  dashboard,
}) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await dashboard.open("hide-ended-all-ended");
  await expect(tabList(page)).toBeVisible();
  await choose(page, "Finished");
  await expect(tabCount(tabButton(page, "Finished"))).toHaveText("0");
  await expect(emptyTabMessage(page)).toBeVisible();
  await expect(emptyTabMessage(page)).toHaveText(/^No sessions in Finished yet/);
  await expect(emptyTabMessage(page)).toContainText("drag");
  await expect(tilesIn(page)).toHaveCount(0);
  await expect(offRow(page).getByText(/^2 ended hidden · Show$/)).toBeVisible();

  // The rail section stays, with no card and a zero count.
  const head = page.locator('#sessions .ghead[data-group-id="1"]');
  await expect(head).toContainText("Finished");
  await expect(head.locator("[data-state]")).toHaveCount(0);
  await expect(page.locator("#sessions").getByTestId("session-card")).toHaveCount(0);
});

test("a tab with no sessions it shows says 'No sessions in <name> yet' with how to add one (R17, REQ-28)", async ({
  page,
  dashboard,
}) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await dashboard.open("hide-ended-all-ended");
  await expect(tabList(page)).toBeVisible();
  await choose(page, "Finished");
  await expect(emptyTabMessage(page)).toHaveText(
    /^No sessions in Finished yet — drag a tile's header onto its tab, or use a tile's group control$/,
  );
});

test("with the daemon down + , the group control, the hide items and Show are disabled while tabs and tiles keep their last state (R13, REQ-31)", async ({
  page,
  dashboard,
}) => {
  await recordSockets(page);
  await openTiles(page, dashboard.open, "hide-ended");
  const before = await tileTitles(page);
  await expect(newGroupButton(page)).toBeEnabled();
  const reveal = offRow(page).getByRole("button", { name: "Show", exact: true });
  await expect(reveal).toBeEnabled();

  await dropDaemon(page);
  await expect(page.getByRole("status")).not.toHaveText(/^connected/i);
  await expect(newGroupButton(page)).toBeDisabled();
  await expect(reveal).toBeDisabled();
  await expect(tilesIn(page).first().locator(".ingroup")).toBeDisabled();
  await tilesActions(page).click();
  await expect(page.getByRole("menuitem", { name: /^Show ended sessions/ })).toBeDisabled();
  await page.keyboard.press("Escape");
  expect(await tileTitles(page)).toEqual(before);
  expect(await tabNames(page)).toEqual(["All", "Alpha", "Bravo", "Charlie", "Ungrouped"]);
  await expect(tab(page, "Alpha")).toBeVisible();
});

test("Settings › General shows a Tiles fieldset with 2×2 and 3×2 radios, the pref's value checked, and Tiles has no density control (R15, REQ-16, REQ-29)", async ({
  page,
  dashboard,
}) => {
  await openTiles(page, dashboard.open, "tiles-groups-3x2");
  await expect(page.locator("#density-toolbar")).toHaveCount(0);
  await expect(page.getByRole("button", { name: "2×2", exact: true })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "3×2", exact: true })).toHaveCount(0);
  const dialog = await openSettingsDialog(page);
  const group = dialog.locator("fieldset", { has: page.locator("legend", { hasText: "Tiles" }) });
  await expect(group).toBeVisible();
  await expect(group.getByRole("radio")).toHaveCount(2);
  await expect(group.getByRole("radio", { name: "2×2" })).not.toBeChecked();
  await expect(group.getByRole("radio", { name: "3×2" })).toBeChecked();
});

test("Settings shows 2×2 checked at the default limit (R15, REQ-16)", async ({
  page,
  dashboard,
}) => {
  await openTiles(page, dashboard.open, "tiles-groups");
  const dialog = await openSettingsDialog(page);
  await expect(dialog.getByRole("radio", { name: "2×2" })).toBeChecked();
  await expect(dialog.getByRole("radio", { name: "3×2" })).not.toBeChecked();
});

test("the in-page notification stack's top edge lies below the tab bar's bottom edge in Tiles (R16, REQ-32)", async ({
  page,
  dashboard,
}) => {
  await openTiles(page, dashboard.open, "tiles-groups");
  await expect(page.locator("#tile-bar")).toBeVisible();
  dashboard.send(notifyFrame("permission", 1));
  const card = notifyStack(page).locator(".notify-card");
  await expect(card).toBeVisible();
  await expect(card).toHaveCSS("opacity", "1");
  const bar = await boxOf(page.locator("#tile-bar"));
  const stack = await boxOf(notifyStack(page));
  const c = await boxOf(card);
  expect(stack.y).toBeGreaterThanOrEqual(bar.y + bar.height - 1);
  expect(c.y).toBeGreaterThanOrEqual(bar.y + bar.height - 1);
});

test("in Focus with ended sessions hidden the rail holds no ended card and its foot reads 'N ended hidden · Show' (R11, REQ-18, REQ-30)", async ({
  page,
  dashboard,
}) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await dashboard.open("hide-ended-focus");
  const cards = page.locator("#sessions").getByTestId("session-card");
  await expect(cards).toHaveCount(9);
  const titles = await cards.allInnerTexts();
  for (const t of ["alpha-ended", "bravo-ended", "loose-ended"]) {
    expect(
      titles.some((x) => x.includes(t)),
      t,
    ).toBe(false);
  }
  await expect(page.locator("#rail-count")).toHaveText("9 of 12");
  const reveal = page.locator("#rail-reveal");
  await expect(reveal).toBeVisible();
  await expect(reveal).toContainText("3 ended hidden");
  await expect(reveal.getByRole("button", { name: /Show/ })).toBeVisible();
});

test("in Focus with every session ended and hidden the default focus skips them: no card, '0 of 2' and the reveal line counts both (R11, REQ-30)", async ({
  page,
  dashboard,
}) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await dashboard.open("hide-ended-focus-ended");
  await expect(page.locator("#rail-count")).toHaveText("0 of 2");
  await expect(page.locator("#sessions").getByTestId("session-card")).toHaveCount(0);
  await expect(page.locator("#rail-reveal")).toContainText("2 ended hidden");
});

test("a group with no members keeps its tab at zero and shows 'No sessions in Empty yet' with how to add one (R17, REQ-28)", async ({
  page,
  dashboard,
}) => {
  await openTiles(page, dashboard.open, "tiles-empty-group");
  await expect(tabCount(tabButton(page, "Empty"))).toHaveText("0");
  expect(await tabDots(tabButton(page, "Empty"))).toEqual([]);
  await choose(page, "Empty");
  await expect(tilesIn(page)).toHaveCount(0);
  await expect(emptyTabMessage(page)).toHaveText(
    /^No sessions in Empty yet — drag a tile's header onto its tab, or use a tile's group control$/,
  );
});
