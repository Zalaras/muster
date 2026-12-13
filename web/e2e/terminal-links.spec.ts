import { chmod, mkdir, symlink, writeFile } from "node:fs/promises";
import { join, relative } from "node:path";
import {
  type BrowserContext,
  expect,
  type Page,
  type ScratchDaemon,
  settleFor,
  test,
} from "./helpers/fixtures";
import {
  focusSegment,
  globalPane,
  HOME,
  paneNotice,
  terminalSegment,
  tilesSegment,
  tmuxGlobalShellTarget,
  tmuxHistorySize,
  tmuxVisibleRowCount,
  tmuxWaitAttached,
  typeCommand,
  expectPressedSegment,
} from "./helpers/global-terminal";
import { launchSession, scratchDirectory } from "./helpers/session";
import {
  mainheadSurfaceButton,
  shellSurfaceRegion,
  shellTmuxTarget,
  tileSurfaceButton,
} from "./helpers/shell";
import { WsByteRecorder, WsScrollRecorder, waitForAnimationFrame } from "./helpers/shellinput";
import { terminalRegion } from "./helpers/terminal";
import {
  clickLink,
  dragSelectBlank,
  dragSelectRow,
  emitOscLink,
  emitText,
  grantClipboard,
  hoverLink,
  type LinkHost,
  linkRow,
  moveOffLinks,
  NewTabs,
  type OpenRecord,
  readClipboard,
  readOpenRecord,
  shortScratchDir,
  writeClipboard,
} from "./helpers/terminal-links";

// Fixture plan: `daemon` per test. Every test reads the per-daemon open-command record, and
// several launch sessions whose tmux panes only this daemon owns.
//
// Each test is one host's journey: the host is brought up once and every claim made of it is a
// `test.step` titled as the claim. Steps that read the open record compare it with what the
// journey has recorded so far; the notice-hidden checks run before any step shows a notice, and
// ⌘K runs last because it clears the screen the earlier steps print to.
//
// Claude Code is faked: the Claude panes are the harness stub, which echoes each line it is
// typed as `stub-echo:<line>`. No spec opens a real browser tab on a real host (a URL is the
// daemon's own /healthz or a context-routed fake host) or a real Finder window (the open
// command is the recording seam, helpers/terminal-links.ts).

type HostName = "terminal-pane" | "focus-shell" | "focus-claude" | "tile-shell" | "tile-claude";

/** Brings up one terminal host on `daemon` and waits for its bridge to attach. */
async function openHost(
  name: HostName,
  page: Page,
  daemon: ScratchDaemon,
): Promise<{ host: LinkHost; cleanup: () => Promise<void> }> {
  await page.goto(daemon.dashboardUrl);
  if (name === "terminal-pane") {
    await terminalSegment(page).click();
    await expectPressedSegment(page, "Terminal");
    const target = await tmuxGlobalShellTarget(daemon);
    await tmuxWaitAttached(daemon, target);
    return {
      host: { name, kind: "shell", region: globalPane(page), target },
      cleanup: async () => {},
    };
  }

  const { path: dir, cleanup } = await scratchDirectory();
  const title = `links-${name}`;
  const session = await launchSession(page, daemon, { directory: dir, title });
  if (name.startsWith("tile-")) {
    await tilesSegment(page).click();
    await expectPressedSegment(page, "Tiles");
  }
  const kind = name.endsWith("shell") ? "shell" : "claude";
  if (kind === "shell") {
    const button = name.startsWith("tile-")
      ? tileSurfaceButton(page, session.id, "shell")
      : mainheadSurfaceButton(page, "shell");
    await button.click();
  }
  const region = kind === "shell" ? shellSurfaceRegion(page, title) : terminalRegion(page, title);
  await expect(region).toBeVisible();
  const target = kind === "shell" ? shellTmuxTarget(session.id) : session.tmuxTarget;
  await tmuxWaitAttached(daemon, target);
  if (kind === "claude") await expect(region).toContainText("MUSTER-STUB-READY");
  return { host: { name, kind, region, target }, cleanup };
}

// ── claims, each run as a step of a host's journey ──────────────────────────────────────

/** Closes every tab the journey has opened so far, so the next claim starts from none. */
async function closeTabs(tabs: NewTabs): Promise<void> {
  for (const p of tabs.pages) await p.close();
}

async function urlOpensOnCmdClick(
  page: Page,
  daemon: ScratchDaemon,
  context: BrowserContext,
  host: LinkHost,
): Promise<void> {
  const url = `${daemon.baseURL}/healthz`;
  const tabs = new NewTabs(context);
  await emitText(page, host, url);
  const row = linkRow(host, url);
  await expect(row).toBeVisible();

  await hoverLink(row);
  await expect(host.region).toHaveAttribute("title", `⌘-click to open ${url}`);

  await clickLink(row);
  await settleFor(page, 1_000);
  expect(tabs.pages).toHaveLength(0);

  await clickLink(row, { cmd: true });
  await expect.poll(() => tabs.urls()).toEqual([url]);
  // A URL's own path is never offered to the daemon as a path.
  expect(await readOpenRecord(daemon)).toEqual([]);
  await closeTabs(tabs);
}

async function osc8OpensOnCmdClick(
  page: Page,
  daemon: ScratchDaemon,
  context: BrowserContext,
  host: LinkHost,
): Promise<void> {
  const url = `${daemon.baseURL}/healthz`;
  const label = "osc8-label";
  const tabs = new NewTabs(context);
  const dialogs: string[] = [];
  const onDialog = (dialog: { message(): string; dismiss(): Promise<void> }): void => {
    dialogs.push(dialog.message());
    void dialog.dismiss();
  };
  page.on("dialog", onDialog);
  try {
    await emitOscLink(page, host, url, label);
    const row = linkRow(host, label);
    await expect(row).toBeVisible();

    // The link's target is behind the label, so the hint can only come from the OSC 8
    // sequence surviving tmux to the pane.
    await hoverLink(row);
    await expect(host.region).toHaveAttribute("title", `⌘-click to open ${url}`);

    await clickLink(row);
    await settleFor(page, 1_000);
    expect(tabs.pages).toHaveLength(0);
    expect(dialogs).toEqual([]);

    await clickLink(row, { cmd: true });
    await expect.poll(() => tabs.urls()).toEqual([url]);
    expect(dialogs).toEqual([]);
    expect(await readOpenRecord(daemon)).toEqual([]);
  } finally {
    page.off("dialog", onDialog);
    await closeTabs(tabs);
  }
}

/** Runs before any step that shows a notice, and with nothing recorded yet. */
async function tildeFolderOpensOnCmdClick(
  page: Page,
  daemon: ScratchDaemon,
  host: LinkHost,
): Promise<OpenRecord[]> {
  const shown = "~/Library";
  await emitText(page, host, shown);
  const row = linkRow(host, shown);
  await expect(row).toBeVisible();
  await hoverLink(row);
  await expect(host.region).toHaveAttribute("title", `⌘-click to open ${shown}`);

  await clickLink(row);
  await settleFor(page, 1_000);
  expect(await readOpenRecord(daemon)).toEqual([]);
  await expect(paneNotice(host.region)).toBeHidden();

  await clickLink(row, { cmd: true });
  await expect(paneNotice(host.region)).toHaveText(`Opened ${shown}`);
  const recorded: OpenRecord[] = [{ action: "open", path: join(HOME, "Library") }];
  await expect.poll(() => readOpenRecord(daemon)).toEqual(recorded);
  return recorded;
}

async function selectionCopies(page: Page, host: LinkHost): Promise<void> {
  const marker = "copy-me-e10-marker";
  await emitText(page, host, marker);
  const shown = host.kind === "claude" ? `stub-echo:${marker}` : marker;
  const row = linkRow(host, shown);
  await expect(row).toBeVisible();
  await writeClipboard(page, "sentinel-before-select");

  await dragSelectRow(page, row);

  await expect.poll(async () => (await readClipboard(page)).trim()).toBe(shown);
  await expect(paneNotice(host.region)).toHaveText("Copied");
}

async function wheelUpOver(page: Page, host: LinkHost): Promise<void> {
  const box = await host.region.boundingBox();
  if (!box) throw new Error("pane has no bounding box");
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.wheel(0, -600);
  await waitForAnimationFrame(page);
}

/** The pane's non-blank row count holding only its prompt, read before anything is printed:
 * the baseline ⌘K's "only a fresh prompt" is measured against. */
async function promptOnlyRows(daemon: ScratchDaemon, host: LinkHost): Promise<number> {
  await host.region.click({ position: { x: 20, y: 20 } });
  await expect.poll(() => tmuxVisibleRowCount(daemon, host.target)).toBeGreaterThan(0);
  return await tmuxVisibleRowCount(daemon, host.target);
}

/** `scrolls` must have been built before the host opened. Runs last: it clears the screen. */
async function cmdKClears(
  page: Page,
  daemon: ScratchDaemon,
  host: LinkHost,
  promptRows: number,
  scrolls: WsScrollRecorder,
): Promise<void> {
  await host.region.click({ position: { x: 20, y: 20 } });
  await typeCommand(page, "for i in $(seq 1 150); do echo e11-line-$i; done");
  await expect(host.region).toContainText("e11-line-150");
  await expect.poll(() => tmuxHistorySize(daemon, host.target)).toBeGreaterThan(0);

  await page.keyboard.press("Meta+k");

  await expect(host.region).not.toContainText("e11-line-");
  await expect.poll(() => tmuxHistorySize(daemon, host.target)).toBe(0);
  await expect.poll(() => tmuxVisibleRowCount(daemon, host.target)).toBe(promptRows);

  await wheelUpOver(page, host);
  await settleFor(page, 500);
  await expect(host.region).not.toContainText("e11-line-");
  expect(await tmuxHistorySize(daemon, host.target)).toBe(0);
  expect(scrolls.lines.length).toBeGreaterThan(0);
}

const urlTitle = (h: HostName): string =>
  `⌘-clicking a URL in the ${h} opens a new tab and a plain click opens none (E8, REQ-11)`;
const osc8Title = (h: HostName): string =>
  `⌘-clicking an OSC 8 hyperlink in the ${h} opens its URL in a new tab, and a plain click opens none and shows no confirm dialog (E8, edge 14, REQ-11)`;
const folderTitle = (h: HostName): string =>
  `⌘-clicking a ~/ folder in the ${h} opens it and shows Opened, and a plain click does nothing (E9, REQ-12, REQ-13)`;
const copyTitle = (h: HostName): string =>
  `drag-selecting text in the ${h} puts it on the clipboard and shows Copied (E10, REQ-14)`;
const cmdKTitle = (h: HostName): string =>
  `⌘K in the ${h} leaves only a prompt on screen and a wheel scroll back shows none of the earlier output (E11, REQ-15)`;

// ── the Terminal pane: URLs ──────────────────────────────────────────────────────────────

test("the Terminal pane's URL links: plain and OSC 8 URLs, an https URL, the non-links, the hover hint, and re-entering Terminal (E8, E12, REQ-11, REQ-18)", async ({
  page,
  daemon,
  context,
}) => {
  await context.route("https://muster-e2e.test/**", (route) =>
    route.fulfill({ status: 200, contentType: "text/plain", body: "ok" }),
  );
  const { host, cleanup } = await openHost("terminal-pane", page, daemon);
  try {
    await test.step("a file: or javascript: URL and a relative path are never links: nothing opens and no hint shows (E8, edges 9, 10, 15)", async () => {
      const tabs = new NewTabs(context);
      const texts = ["file:///etc/hosts", "javascript:void(0)", "src/foo.ts"];
      for (const text of texts) await emitText(page, host, text);
      for (const text of texts) {
        const row = linkRow(host, text);
        await expect(row).toBeVisible();
        await hoverLink(row);
        await expect(host.region).not.toHaveAttribute("title", /click to open/);
        await clickLink(row, { cmd: true });
      }
      await settleFor(page, 1_000);
      expect(tabs.pages).toHaveLength(0);
      expect(await readOpenRecord(daemon)).toEqual([]);
    });

    await test.step(urlTitle("terminal-pane"), () =>
      urlOpensOnCmdClick(page, daemon, context, host),
    );

    await test.step(osc8Title("terminal-pane"), () =>
      osc8OpensOnCmdClick(page, daemon, context, host),
    );

    await test.step("the Terminal pane keeps its link behaviour after leaving and re-entering Terminal (E8, REQ-11)", async () => {
      const url = `${daemon.baseURL}/healthz`;
      const tabs = new NewTabs(context);
      await expect(linkRow(host, url)).toBeVisible();

      await focusSegment(page).click();
      await terminalSegment(page).click();
      await expectPressedSegment(page, "Terminal");
      await tmuxWaitAttached(daemon, host.target);

      const row = linkRow(host, url);
      await expect(row).toBeVisible();
      await hoverLink(row);
      await expect(host.region).toHaveAttribute("title", `⌘-click to open ${url}`);
      await clickLink(row, { cmd: true });
      await expect.poll(() => tabs.urls()).toEqual([url]);
    });
    await test.step("⌘-clicking an https URL in the Terminal pane opens it in a new tab (E8, REQ-11)", async () => {
      const url = "https://muster-e2e.test/a/b";
      const tabs = new NewTabs(context);
      await emitText(page, host, url);
      const row = linkRow(host, url);
      await expect(row).toBeVisible();
      await hoverLink(row);
      await expect(host.region).toHaveAttribute("title", `⌘-click to open ${url}`);
      await clickLink(row, { cmd: true });
      await expect.poll(() => tabs.urls()).toEqual([url]);
      expect(await readOpenRecord(daemon)).toEqual([]);
      await closeTabs(tabs);
    });

    await test.step("hovering a URL in the Terminal pane underlines it, shows a pointer and sets the tooltip, and leaving the link clears it (E12, REQ-18)", async () => {
      const url = `${daemon.baseURL}/healthz`;
      const row = linkRow(host, url);
      await expect(row).toBeVisible();

      await hoverLink(row);
      await expect(host.region).toHaveAttribute("title", `⌘-click to open ${url}`);
      await expect(row).toHaveCSS("text-decoration-line", "underline");
      await expect(host.region.locator(".xterm-cursor-pointer")).toHaveCSS("cursor", "pointer");

      await moveOffLinks(page, host.region);
      await expect(host.region).not.toHaveAttribute("title", /.+/);
      await expect(host.region.locator(".xterm-cursor-pointer")).toHaveCount(0);
    });
  } finally {
    await cleanup();
  }
});

// ── the Terminal pane: paths, copy on select, ⌘K ─────────────────────────────────────────

test("the Terminal pane's paths, copy on select and ⌘K: open, reveal, :line:col, a missing path, copying a row and not empty cells, then clearing (E9, E10, E11, REQ-12–REQ-15)", async ({
  page,
  daemon,
  context,
}) => {
  await grantClipboard(context, daemon);
  const dir = await shortScratchDir();
  // Built before the host opens: a recorder only sees sockets opened after it exists.
  const scrolls = new WsScrollRecorder(page, "/ws/");
  const { host, cleanup } = await openHost("terminal-pane", page, daemon);
  try {
    const promptRows = await promptOnlyRows(daemon, host);

    await test.step("selecting only empty cells copies nothing and shows no notice (E10, REQ-14)", async () => {
      await writeClipboard(page, "sentinel-untouched");
      await dragSelectBlank(page, host.region);
      await settleFor(page, 1_000);

      expect(await readClipboard(page)).toBe("sentinel-untouched");
      await expect(paneNotice(host.region)).toBeHidden();
    });

    const recorded = await test.step(folderTitle("terminal-pane"), () =>
      tildeFolderOpensOnCmdClick(page, daemon, host),
    );

    await test.step("⌘-clicking an executable, an installer, an app bundle and a symlink to an executable reveals each in Finder and never opens it, from absolute and ~/ paths (E9, INV-4, REQ-13)", async () => {
      const exec = join(dir, "run.sh");
      await writeFile(exec, "#!/bin/sh\nexit 0\n");
      await chmod(exec, 0o755);
      const pkg = join(dir, "Setup.PKG");
      await writeFile(pkg, "not an installer\n");
      const app = join(dir, "Fake.app");
      await mkdir(app);
      const link = join(dir, "link-to-run");
      await symlink(exec, link);

      // Every path the suite reveals, as displayed. `~/../..` reaches the same scratch dir
      // from the home directory, so the ~/ form of an executable is exercised without writing
      // anything under the real home.
      const tilde = `~/${relative(HOME, exec)}`;
      const cases: { shown: string; recorded: string }[] = [
        { shown: exec, recorded: exec },
        { shown: pkg, recorded: pkg },
        { shown: app, recorded: app },
        { shown: link, recorded: link },
        { shown: tilde, recorded: join(HOME, relative(HOME, exec)) },
      ];
      for (const c of cases) await emitText(page, host, c.shown);

      for (const c of cases) {
        const row = linkRow(host, c.shown);
        await expect(row).toBeVisible();
        await hoverLink(row);
        await expect(host.region).toHaveAttribute("title", `⌘-click to open ${c.shown}`);
        await clickLink(row, { cmd: true });
        await expect(paneNotice(host.region)).toHaveText(`Shown in Finder ${c.shown}`);
        recorded.push({ action: "reveal", path: c.recorded });
        await expect.poll(() => readOpenRecord(daemon)).toEqual(recorded);
      }
    });

    await test.step("⌘-clicking a file path with a :line:col suffix opens the file without the suffix (E9, edge 8, REQ-12)", async () => {
      const file = join(dir, "notes.txt");
      await writeFile(file, "plain text\n");
      const shown = `${file}:12:3`;
      await emitText(page, host, shown);
      const row = linkRow(host, shown);
      await expect(row).toBeVisible();
      await hoverLink(row);
      await clickLink(row, { cmd: true });

      recorded.push({ action: "open", path: file });
      await expect.poll(() => readOpenRecord(daemon)).toEqual(recorded);
      await expect(paneNotice(host.region)).toHaveText(
        new RegExp(`^Opened ${file.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(:12:3)?$`),
      );
    });

    await test.step("⌘-clicking a path that does not exist shows Could not open and records no open (E9, edge 13, REQ-12)", async () => {
      const missing = "/tmp/mx-e2e-missing-path/nope.txt";
      await emitText(page, host, missing);
      const row = linkRow(host, missing);
      await expect(row).toBeVisible();
      await hoverLink(row);
      await clickLink(row, { cmd: true });

      await expect(paneNotice(host.region)).toHaveText(`Could not open ${missing}`);
      await settleFor(page, 500);
      expect(await readOpenRecord(daemon)).toEqual(recorded);
    });

    await test.step(copyTitle("terminal-pane"), () => selectionCopies(page, host));

    await test.step(cmdKTitle("terminal-pane"), () =>
      cmdKClears(page, daemon, host, promptRows, scrolls),
    );
  } finally {
    await cleanup();
  }
});

// ── the Focus and tile shells ────────────────────────────────────────────────────────────

for (const hostName of ["focus-shell", "tile-shell"] as const) {
  test(`the ${hostName}'s links, ${hostName === "focus-shell" ? "copy on select " : ""}and ⌘K: a URL, an OSC 8 hyperlink and a ~/ folder open on ⌘-click only, then ⌘K clears (E8–E11, REQ-11–REQ-15)`, async ({
    page,
    daemon,
    context,
  }) => {
    await grantClipboard(context, daemon);
    // Built before the host opens: a recorder only sees sockets opened after it exists.
    const scrolls = new WsScrollRecorder(page, "/ws/");
    const { host, cleanup } = await openHost(hostName, page, daemon);
    try {
      const promptRows = await promptOnlyRows(daemon, host);
      await test.step(urlTitle(hostName), () => urlOpensOnCmdClick(page, daemon, context, host));
      await test.step(osc8Title(hostName), () => osc8OpensOnCmdClick(page, daemon, context, host));
      await test.step(folderTitle(hostName), () => tildeFolderOpensOnCmdClick(page, daemon, host));
      if (hostName === "focus-shell") {
        await test.step(copyTitle(hostName), () => selectionCopies(page, host));
      }
      await test.step(cmdKTitle(hostName), () =>
        cmdKClears(page, daemon, host, promptRows, scrolls),
      );
    } finally {
      await cleanup();
    }
  });
}

// ── the Claude panes ─────────────────────────────────────────────────────────────────────

test("the focus-claude pane opens a URL on ⌘-click, copies a selected row, and lets ⌘K through untouched (E8, E10, E11, REQ-11, REQ-14, REQ-15)", async ({
  page,
  daemon,
  context,
}) => {
  await grantClipboard(context, daemon);
  // Both recorders exist before the host opens: they only see sockets opened after them.
  const clearFrames: string[] = [];
  page.on("websocket", (ws) => {
    ws.on("framesent", (frame) => {
      if (typeof frame.payload === "string" && frame.payload.includes('"clear"')) {
        clearFrames.push(frame.payload);
      }
    });
  });
  const bytes = new WsByteRecorder(page, "/ws/terminal/");
  const { host, cleanup } = await openHost("focus-claude", page, daemon);
  try {
    await test.step(urlTitle("focus-claude"), () =>
      urlOpensOnCmdClick(page, daemon, context, host),
    );
    await test.step(copyTitle("focus-claude"), () => selectionCopies(page, host));

    await test.step("⌘K in a Claude pane is not intercepted: no clear frame is sent and its content is unchanged (E11, REQ-15, edge 19)", async () => {
      await host.region.click();
      await page.keyboard.type("claude-keeps-this");
      await page.keyboard.press("Enter");
      await expect(host.region).toContainText("stub-echo:claude-keeps-this");
      const sentBefore = bytes.sent.length;

      await page.keyboard.press("Meta+k");
      await settleFor(page, 800);

      await expect(host.region).toContainText("stub-echo:claude-keeps-this");
      await expect(host.region).toContainText("MUSTER-STUB-READY");
      expect(clearFrames).toEqual([]);
      // Nothing was typed into the Claude pane either: ⌘K reached it as no bytes at all.
      expect(bytes.sent.length).toBe(sentBefore);
      expect(await daemon.tmuxPaneExists(host.target)).toBe(true);
    });
  } finally {
    await cleanup();
  }
});

test(urlTitle("tile-claude"), async ({ page, daemon, context }) => {
  const { host, cleanup } = await openHost("tile-claude", page, daemon);
  try {
    await urlOpensOnCmdClick(page, daemon, context, host);
  } finally {
    await cleanup();
  }
});
