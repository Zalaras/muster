// tiles-review — the display properties review cycle 1 of grouped-tile-view added: the tile
// title's floor ahead of the repo readout, the 540 px header wrap, the off-screen chip's state
// word and the tab dots' palette. Fixtures are tiles-groups*, tiles-over-limit.
import { boxOf } from "./helpers/geometry";
import { expect, type Page, type RenderFixture, test } from "./helpers/harness";
import {
  chips,
  emptyTabMessage,
  inside,
  offRow,
  tabButton,
  tabList,
  tilesIn,
} from "./helpers/tiles-groups";

async function openTiles(
  page: Page,
  open: (name: string) => Promise<RenderFixture>,
  scenario: string,
): Promise<void> {
  await page.setViewportSize({ width: 1280, height: 800 });
  await open(scenario);
  await expect(tabList(page)).toBeVisible();
  await expect(tilesIn(page).first()).toBeVisible();
}

for (const [scenario, label, widths] of [
  ["tiles-groups", "2×2", [1920, 1600, 1440, 1280]],
  ["tiles-groups-3x2", "3×2", [1920, 1800, 1600]],
] as const) {
  test(`a tile title reads in full before the repo readout gives way, the readout holding its 8ch floor, at ${label} (R6, REQ-24)`, async ({
    page,
    dashboard,
  }) => {
    await openTiles(page, dashboard.open, scenario);
    for (const width of widths) {
      await page.setViewportSize({ width, height: 800 });
      const count = await tilesIn(page).count();
      expect(count).toBeGreaterThanOrEqual(4);
      for (let i = 0; i < count; i++) {
        const m = await tilesIn(page)
          .nth(i)
          .evaluate((el) => {
            const nm = el.querySelector(".thead .nm") as HTMLElement;
            const wh = el.querySelector(".thead .wh") as HTMLElement;
            return {
              title: nm.innerText,
              nmClient: nm.clientWidth,
              nmScroll: nm.scrollWidth,
              floor: Number.parseFloat(getComputedStyle(nm).minWidth),
              whClient: wh.clientWidth,
              ch: Number.parseFloat(getComputedStyle(wh).fontSize) * 0.6,
            };
          });
        const where = `${scenario} ${width}px "${m.title}"`;
        // Full titles at 2×2; at 3×2 a title may clip, but only down at its floor.
        if (label === "2×2") {
          expect(m.nmScroll, `${where} title clipped`).toBeLessThanOrEqual(m.nmClient + 1);
        } else if (m.nmScroll > m.nmClient + 1) {
          expect(m.nmClient, `${where} clipped above its floor`).toBeLessThanOrEqual(m.floor + 1);
        }
        expect(m.nmClient, `${where} title below its 6rem floor`).toBeGreaterThanOrEqual(
          m.floor - 1,
        );
        expect(m.whClient, `${where} readout below its floor`).toBeGreaterThanOrEqual(m.ch * 8 - 2);
      }
    }
  });
}

test("a tile's switch, maximise and menu stay inside it at every 80 px step from 1920 to 960, across the 540 px wrap, at both limits (R6, REQ-24)", async ({
  page,
  dashboard,
}) => {
  for (const scenario of ["tiles-groups", "tiles-groups-3x2"]) {
    await openTiles(page, dashboard.open, scenario);
    const headerWidths = new Set<number>();
    for (let width = 1920; width >= 960; width -= 80) {
      await page.setViewportSize({ width, height: 800 });
      const count = await tilesIn(page).count();
      for (let i = 0; i < count; i++) {
        const tile = tilesIn(page).nth(i);
        const box = await boxOf(tile);
        headerWidths.add(Math.round((await boxOf(tile.locator(".thead"))).width));
        for (const sel of [".surfseg", ".max", ".more"]) {
          const b = await boxOf(tile.locator(sel));
          expect(inside(b, box), `${scenario} ${width}px tile ${i} ${sel}`).toBe(true);
        }
        const overflow = await tile
          .locator(".thead")
          .evaluate((el) => el.scrollWidth - el.clientWidth);
        expect(overflow, `${scenario} ${width}px tile ${i} header overflow`).toBeLessThanOrEqual(1);
      }
    }
    // The sweep crosses the wrap threshold, so both layouts were measured.
    expect(Math.min(...headerWidths)).toBeLessThan(540);
    expect(Math.max(...headerWidths)).toBeGreaterThan(540);
  }
});

test("an off-screen chip's state dot carries its state word as hover while the chip's accessible name stays its title (R3, REQ-27)", async ({
  page,
  dashboard,
}) => {
  await openTiles(page, dashboard.open, "tiles-over-limit");
  const dots = chips(page).locator(".tdot");
  await expect(dots).toHaveCount(5);
  const words = await dots.evaluateAll((els) => els.map((e) => e.getAttribute("title")));
  for (const w of words) expect(w).toMatch(/\S/);
  expect(new Set(words.slice(0, 3)).size).toBe(1);
  expect(words[3]).not.toBe(words[0]);
  expect(words[3]).toBe(words[4]);
  expect(words[3]?.toLowerCase()).toContain("ended");
  expect(words[0]?.toLowerCase()).toContain("idle");
  await expect(dots.first()).toHaveAttribute("aria-hidden", "true");
  await expect(offRow(page).getByRole("button", { name: "over-5", exact: true })).toBeVisible();
  await expect(
    offRow(page).getByRole("button", { name: "over-ended-1", exact: true }),
  ).toBeVisible();
});

test("a tab dot takes the group-summary palette per state and an ended dot stays hollow (R1, REQ-22)", async ({
  page,
  dashboard,
}) => {
  await openTiles(page, dashboard.open, "tiles-groups");
  const palette = await page.evaluate(() => {
    const probe = (v: string) => {
      const el = document.createElement("i");
      el.style.background = `var(${v})`;
      document.body.append(el);
      const c = getComputedStyle(el).backgroundColor;
      el.remove();
      return c;
    };
    return {
      needs_input: probe("--amber"),
      failed: probe("--rose"),
      working: probe("--teal"),
      idle: probe("--idle"),
      started: probe("--fg-muted"),
    } as Record<string, string>;
  });
  const dots = await tabList(page)
    .locator(".tdot")
    .evaluateAll((els) =>
      els.map((e) => {
        const cs = getComputedStyle(e);
        return {
          state: e.getAttribute("data-state") ?? "",
          bg: cs.backgroundColor,
          border: cs.borderTopWidth,
        };
      }),
    );
  const seen = new Set<string>();
  for (const d of dots) {
    seen.add(d.state);
    if (d.state === "ended") {
      expect(d.bg).toBe("rgba(0, 0, 0, 0)");
      expect(d.border).toBe("1px");
    } else {
      expect(d.bg, `dot ${d.state}`).toBe(palette[d.state]);
    }
  }
  for (const s of ["needs_input", "failed", "working", "idle"]) expect(seen.has(s), s).toBe(true);
});

test("an all-ended group with hideEnded off shows 'Nothing on screen in Finished — click a chip below', no add-hint, and the ended chips (R17, REQ-28)", async ({
  page,
  dashboard,
}) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await dashboard.open("hide-ended-all-ended-shown");
  await expect(tabList(page)).toBeVisible();
  await tabButton(page, "Finished").click();
  await expect(tabButton(page, "Finished")).toHaveAttribute("aria-selected", "true");
  await expect(tilesIn(page)).toHaveCount(0);
  await expect(emptyTabMessage(page)).toBeVisible();
  await expect(emptyTabMessage(page)).toHaveText(
    "Nothing on screen in Finished — click a chip below",
  );
  await expect(emptyTabMessage(page)).not.toContainText("drag");
  await expect(chips(page)).toHaveCount(2);
  await expect(chips(page).first()).toBeVisible();
  await expect(offRow(page).getByText(/ended hidden · Show/)).toHaveCount(0);
});
