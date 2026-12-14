import { writeFile } from "node:fs/promises";
import { join } from "node:path";
import {
  type BrowserContext,
  expect,
  type Locator,
  type Page,
  type ScratchDaemon,
  settleFor,
  test,
} from "./helpers/fixtures";
import { envelopedSessionStart, rawPostToolUse } from "./helpers/payloads";
import {
  fileEntry,
  navToggle,
  popOutLink,
  readerNav,
  readerRegion,
  renderedBody,
} from "./helpers/reader";
import {
  barMetrics,
  bodyScrollTop,
  boxOf,
  expectBarInCorner,
  expectFindState,
  expectIconInCorner,
  expectNoHighlights,
  expectScrolledTextStillAcrossBar,
  FIND_FILES,
  type FindFixture,
  installFindKeyLog,
  matchCount,
  openBar,
  readFindKeyLog,
  readHighlights,
  samePosition,
  scrollBodyToEnd,
  searchBox,
  searchIcon,
  tallBody,
  waitForFindKeys,
  writeFindFixtures,
} from "./helpers/reader-search";
import {
  envelopeOpts,
  launchSession,
  scratchDirectory,
  type SessionObject,
} from "./helpers/session";
import { mainheadSurfaceButton } from "./helpers/shell";

// The journeys of reader search: the
// Write hook re-rendering the open file under the bar and the pop-out, a
// second page the render harness cannot serve. Every display property —
// the icon and the bar in the reading area's corner, what matches and what is highlighted,
// Cmd+F in Focus and in two tiles, stepping and scrolling, the count's one width, the tokens
// per theme, the body's innerHTML and scroll position across the bar — moved to
// `web/render/reader-find.spec.ts` on 2026-10-20 (plans/_audit/test-audit-2026-10-20-relevel.md),
// against the `find-docs*` fixtures whose documents are the ones `writeFindFixtures` writes.
// Fixture plan (plan.md header): every test takes the test-scoped `daemon` fixture — a
// fresh scratch daemon per test — because the reader auto-opens on "the only session" in
// Focus, and the Write-hook rewrites are asserted per daemon.
//
// The daemon and tmux are real throughout; only Claude Code is faked, through
// envelopedSessionStart / rawPostToolUse (a real `claude` never runs here, CLAUDE.md hard
// rule).
//
// Highlights are read through `CSS.highlights` (web/render/helpers/reader-find.ts) and
// classified by structure, never by the two registered names, which are web-impl's. Cmd+F is
// pressed as `Meta+KeyF` (the matching is on `event.code`,
// kb:adr/shortcuts-option-command-family-off-reserved-chords) and its default-prevented
// verdict is read from a capture-phase log: Playwright's headless Chromium has no find UI to
// observe, so "the browser's own find does not open" is the event's `defaultPrevented`.
// Whether a real Chrome lets a page prevent the chord is a reviewer-verified measurement the
// suite cannot prove (carried-over measurements).

interface Opened {
  region: Locator;
  claudeId: string;
  session: SessionObject;
}

/** Launches a session in `dir`, switches Focus to the docs surface and opens `file`. */
async function openFocusDoc(
  page: Page,
  daemon: ScratchDaemon,
  title: string,
  dir: string,
  file: FindFixture,
): Promise<Opened> {
  await page.goto(daemon.dashboardUrl);
  await installFindKeyLog(page);
  const session = await launchSession(page, daemon, { directory: dir, title });
  const claudeId = `claude-${title}`;
  await page.request.post(daemon.ingestURL("hook"), {
    data: envelopedSessionStart(claudeId, await envelopeOpts(session, daemon)),
  });
  await mainheadSurfaceButton(page, "docs").click();
  const region = readerRegion(page, title);
  await fileEntry(region, file.name).click();
  await expect(renderedBody(region).locator("h1")).toHaveText(file.heading, { timeout: 15_000 });
  return { region, claudeId, session };
}

/** Types into whatever holds focus, one real key per character. */
async function typeQuery(page: Page, text: string): Promise<void> {
  await page.keyboard.type(text);
}

/** The first paragraph of the rendered body — somewhere a real click lands inside it. */
function bodyParagraph(region: Locator): Locator {
  return renderedBody(region).locator("p").first();
}

async function popOut(region: Locator, context: BrowserContext): Promise<Page> {
  const [popup] = await Promise.all([context.waitForEvent("page"), popOutLink(region).click()]);
  await popup.waitForLoadState();
  return popup;
}

// ── The document changes under an open bar ────────────────────────────────────────

test("rewriting the open file with a Write hook re-runs the query, keeps the ordinal when it fits, clamps it when it does not, reads No results at zero, and never scrolls the body (E11, REQ-11)", async ({
  page,
  daemon,
}) => {
  const { path: dir, cleanup } = await scratchDirectory();
  try {
    await writeFindFixtures(dir);
    const { region, claudeId } = await openFocusDoc(page, daemon, "find-e11", dir, FIND_FILES.tall);
    const tall = join(dir, FIND_FILES.tall.name);
    const writeHook = () =>
      page.request.post(daemon.ingestURL("hook"), {
        data: rawPostToolUse(claudeId, { toolName: "Write", filePath: tall }),
      });

    await openBar(region);
    await typeQuery(page, "needle");
    await page.keyboard.press("Enter");
    await expectFindState(region, { index: 2, total: 3 });
    const scrollBefore = await bodyScrollTop(region);
    expect(scrollBefore).toBeGreaterThan(0);

    // Same shape, one word edited at the top: still three matches, ordinal 2 kept.
    const edited = tallBody(FIND_FILES.tall.heading, 80, [3, 40, 78]).replace(
      "Paragraph 1 holds a filler",
      "Paragraph 1 holds a edited",
    );
    await writeFile(tall, edited);
    await writeHook();
    await expect(renderedBody(region)).toContainText("holds a edited", { timeout: 15_000 });
    await expectFindState(region, { index: 2, total: 3 });
    await settleFor(page, 500);
    expect(await bodyScrollTop(region)).toBe(scrollBefore);
    await expect(searchBox(region)).toHaveValue("needle");

    // Two of the three needles removed: ordinal 2 clamps to the only match.
    await writeFile(tall, tallBody(FIND_FILES.tall.heading, 80, [3, 40, 78], [40, 78]));
    await writeHook();
    await expect(renderedBody(region)).toContainText("Noodle", { timeout: 15_000 });
    await expectFindState(region, { index: 1, total: 1 });

    // None left: the bar stays open and says so.
    await writeFile(tall, tallBody(FIND_FILES.tall.heading, 80, [3, 40, 78], [3, 40, 78]));
    await writeHook();
    await expect(matchCount(region)).toHaveText("No results", { timeout: 15_000 });
    await expect(searchBox(region)).toBeVisible();
    await expect(searchBox(region)).toHaveValue("needle");
    await expectNoHighlights(region);
  } finally {
    await cleanup();
  }
});

// ── The pop-out ───────────────────────────────────────────────────────────────────
//
// The pop-out is a second page (`doc.html`), and the render harness installs its routes on
// the first page only, so these stay E2E: the pop-out loads from the daemon or not at all.

test("the pop-out shows the icon, opens the bar on click and on Cmd+F, and highlights as in Focus (E14, REQ-1, REQ-3, REQ-10, INV-4)", async ({
  page,
  daemon,
  context,
}) => {
  const { path: dir, cleanup } = await scratchDirectory();
  try {
    await writeFindFixtures(dir);
    const { region } = await openFocusDoc(page, daemon, "find-e14", dir, FIND_FILES.main);
    const popup = await popOut(region, context);
    await installFindKeyLog(popup);
    const popRegion = readerRegion(popup, "find-e14");
    await expect(popRegion).toBeVisible({ timeout: 15_000 });
    await expect(renderedBody(popRegion).locator("h1")).toHaveText(FIND_FILES.main.heading, {
      timeout: 15_000,
    });

    await expect(searchIcon(popRegion)).toBeVisible();
    await searchIcon(popRegion).click();
    await expect(searchBox(popRegion)).toBeFocused();
    await expect(searchIcon(popRegion)).toBeHidden();
    await popup.keyboard.type("quokka");
    await expectFindState(popRegion, { index: 1, total: 3 });
    const h = await readHighlights(popRegion);
    expect(h.all.map((r) => r.text)).toEqual(["quokka", "QUOKKA", "Quokka"]);
    expect(h.current).toHaveLength(1);

    await popup.keyboard.press("Escape");
    await expect(searchBox(popRegion)).toBeHidden();
    await expectNoHighlights(popRegion);

    await bodyParagraph(popRegion).click();
    await expect(renderedBody(popRegion)).toBeFocused();
    await popup.keyboard.press("Meta+KeyF");
    await expect(searchBox(popRegion)).toBeFocused();
    const keys = await waitForFindKeys(popup, 1);
    expect(keys.map((k) => k.defaultPrevented)).toEqual([true]);
    // The dashboard page the pop-out came from saw none of it.
    expect(await readFindKeyLog(page)).toEqual([]);
  } finally {
    await cleanup();
  }
});

// ── Review cycles 2–3, Browser Minor 1: opening or closing the bar never moves scrolled text,
// mid-body and at the end. The in-page hosts are render tests (web/render/reader-find.spec.ts);
// the pop-out is a second page the render harness cannot serve, so it stays a journey here,
// running the same oracle (`expectScrolledTextStillAcrossBar`). ──

test("the pop-out's find bar over a tall document keeps scrolled text still across opening and closing mid-body, at the end and near the end, and its icon and bar hug the reading area's corner (Browser Minor 1, INV-3)", async ({
  page,
  daemon,
  context,
}) => {
  const { path: dir, cleanup } = await scratchDirectory();
  try {
    // Installed on the context so the pop-out has it from its first script: the
    // "a render tick later" checks are clock steps instead of real holds.
    await context.clock.install();
    await writeFindFixtures(dir);
    const { region } = await openFocusDoc(page, daemon, "find-popcorner", dir, FIND_FILES.tall);
    const popup = await popOut(region, context);
    const popRegion = readerRegion(popup, "find-popcorner");
    await expect(renderedBody(popRegion).locator("h1")).toHaveText(FIND_FILES.tall.heading, {
      timeout: 15_000,
    });

    await test.step("opening and closing the bar with the body scrolled keeps a paragraph at the same viewport y in the pop-out (Browser Minor 1, INV-3)", () =>
      expectScrolledTextStillAcrossBar(popup, popRegion));

    await test.step("closing the bar with the body at the end of its body keeps the last paragraph at the same viewport y in the pop-out (Browser Minor 1, INV-3)", () =>
      expectScrolledTextStillAcrossBar(popup, popRegion, "end"));

    await test.step("closing the bar with the body 10 px short of the end of its body keeps the last paragraph at the same viewport y in the pop-out (Browser Minor 1, INV-3)", () =>
      expectScrolledTextStillAcrossBar(popup, popRegion, "near-end"));

    await test.step("in the pop-out the icon and the open bar hug the reading area's corner with the nav open and collapsed, and stay put while the body scrolls (INV-3)", async () => {
      await expect(readerNav(popRegion)).toBeVisible();

      const iconOpen = await expectIconInCorner(popRegion, true, "pop-out icon, nav open");
      await scrollBodyToEnd(popRegion);
      expect(samePosition(iconOpen, await boxOf(searchIcon(popRegion)))).toBe(true);
      await renderedBody(popRegion).evaluate((el) => {
        el.scrollTop = 0;
      });

      await openBar(popRegion);
      await popup.keyboard.type("needle");
      await expectFindState(popRegion, { index: 1, total: 3 });
      const barOpen = await expectBarInCorner(popRegion, true, "pop-out bar, nav open");
      await scrollBodyToEnd(popRegion);
      expect(samePosition(barOpen, (await barMetrics(popRegion)).box)).toBe(true);

      await navToggle(popRegion).click();
      await expect(readerNav(popRegion)).toBeHidden();
      await expectBarInCorner(popRegion, false, "pop-out bar, nav collapsed");
      await expectFindState(popRegion, { index: 1, total: 3 });
      await searchBox(popRegion).click();
      await popup.keyboard.press("Escape");
      await expect(searchIcon(popRegion)).toBeVisible();
      await expectIconInCorner(popRegion, false, "pop-out icon, nav collapsed");
    });
  } finally {
    await cleanup();
  }
});
