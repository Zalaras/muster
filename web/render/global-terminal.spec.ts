// global-terminal — what the dashboard shows once the masthead's Terminal segment is chosen:
// exactly one view container visible, exactly one segment pressed, the density control gone,
// and the Terminal view's header and full-width pane. Recorded in `empty` (Focus) and
// `empty-tiles` (Tiles). The shell's output, reattach and restart are web/e2e/global-terminal.spec.ts's.
import {
  focusContainer,
  terminalRegion,
  tilesContainer,
  tilesDensityGroup,
  viewSegment,
} from "./helpers/global-terminal";
import { expect, test } from "./helpers/harness";

test("from Focus, choosing Terminal presses it alone and hides the Focus container and density control (R1, REQ-1, INV-2)", async ({
  page,
  dashboard,
}) => {
  await dashboard.open("empty");
  await expect(viewSegment(page, "Focus")).toHaveAttribute("aria-pressed", "true");
  await expect(focusContainer(page)).toBeVisible();
  await expect(terminalRegion(page)).toBeHidden();

  await viewSegment(page, "Terminal").click();

  await expect(viewSegment(page, "Terminal")).toHaveAttribute("aria-pressed", "true");
  await expect(viewSegment(page, "Focus")).toHaveAttribute("aria-pressed", "false");
  await expect(viewSegment(page, "Tiles")).toHaveAttribute("aria-pressed", "false");
  await expect(terminalRegion(page)).toBeVisible();
  await expect(focusContainer(page)).toBeHidden();
  await expect(tilesContainer(page)).toBeHidden();
  await expect(tilesDensityGroup(page)).toBeHidden();
  await expect(page.getByRole("group", { name: "Card density" })).toBeHidden();
});

test("from Tiles, choosing Terminal presses it alone and hides the Tiles container and density control (R2, REQ-1, INV-2)", async ({
  page,
  dashboard,
}) => {
  await dashboard.open("empty-tiles");
  await expect(viewSegment(page, "Tiles")).toHaveAttribute("aria-pressed", "true");
  await expect(tilesContainer(page)).toBeVisible();

  await viewSegment(page, "Terminal").click();

  await expect(viewSegment(page, "Terminal")).toHaveAttribute("aria-pressed", "true");
  await expect(viewSegment(page, "Tiles")).toHaveAttribute("aria-pressed", "false");
  await expect(viewSegment(page, "Focus")).toHaveAttribute("aria-pressed", "false");
  await expect(terminalRegion(page)).toBeVisible();
  await expect(tilesContainer(page)).toBeHidden();
  await expect(focusContainer(page)).toBeHidden();
  await expect(tilesDensityGroup(page)).toBeHidden();
});

for (const width of [1400, 1024]) {
  test(`the Terminal header reads Terminal with a dimmed mono ~ beside it and the pane spans the full width at ${width}px (R3, REQ-2)`, async ({
    page,
    dashboard,
  }) => {
    await page.setViewportSize({ width, height: 800 });
    await dashboard.open("empty");
    await viewSegment(page, "Terminal").click();

    const region = terminalRegion(page);
    await expect(region).toBeVisible();
    const head = region.locator("header");
    await expect(head).toHaveText("Terminal~");
    const title = head.locator(".terminal-view-title");
    const dir = head.locator(".terminal-view-dir");
    await expect(title).toHaveText("Terminal");
    await expect(dir).toHaveText("~");
    await expect(title).toHaveCSS("font-weight", "600");

    // the ~ is mono and takes the dim token, not the title's colour
    const colours = await page.evaluate(() => {
      const probe = document.createElement("span");
      probe.style.color = "var(--fg-dim)";
      document.body.append(probe);
      const dim = getComputedStyle(probe).color;
      probe.remove();
      const dirEl = document.querySelector(".terminal-view-dir");
      const titleEl = document.querySelector(".terminal-view-title");
      if (!dirEl || !titleEl) throw new Error("header spans missing");
      return {
        dim,
        dir: getComputedStyle(dirEl).color,
        title: getComputedStyle(titleEl).color,
        family: getComputedStyle(dirEl).fontFamily,
      };
    });
    expect(colours.dir).toBe(colours.dim);
    expect(colours.dir).not.toBe(colours.title);
    expect(colours.family).toMatch(/mono|menlo|courier/i);

    // the pane fills the region's width (full bleed) and sits below the header
    const pane = region.locator(".terminal-surface");
    await expect(pane).toBeVisible();
    const [rb, pb, hb] = await Promise.all([
      region.boundingBox(),
      pane.boundingBox(),
      head.boundingBox(),
    ]);
    if (!rb || !pb || !hb) throw new Error("no boxes");
    expect(Math.abs(pb.width - rb.width)).toBeLessThanOrEqual(1);
    expect(pb.x).toBeLessThanOrEqual(rb.x + 1);
    expect(pb.y).toBeGreaterThanOrEqual(hb.y + hb.height - 1);
    expect(pb.height).toBeGreaterThan(100);
  });
}
