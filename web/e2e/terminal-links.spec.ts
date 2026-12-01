import { chmod, mkdir, symlink, writeFile } from "node:fs/promises";
import { join, relative } from "node:path";
import { expect, type Page, type ScratchDaemon, settleFor, test } from "./helpers/fixtures";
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
  readClipboard,
  readOpenRecord,
  shortScratchDir,
  writeClipboard,
} from "./helpers/terminal-links";

// Fixture plan: `daemon` per test. Every test reads the per-daemon open-command record, and
// several launch sessions whose tmux panes only this daemon owns.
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

const ALL_HOSTS: HostName[] = [
  "terminal-pane",
  "focus-shell",
  "focus-claude",
  "tile-shell",
  "tile-claude",
];
const SHELL_HOSTS: HostName[] = ["terminal-pane", "focus-shell", "tile-shell"];

// ── URLs ─────────────────────────────────────────────────────────────────────────────────

for (const hostName of ALL_HOSTS) {
  test(`⌘-clicking a URL in the ${hostName} opens a new tab and a plain click opens none (E8, REQ-11)`, async ({
    page,
    daemon,
    context,
  }) => {
    const { host, cleanup } = await openHost(hostName, page, daemon);
    try {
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
    } finally {
      await cleanup();
    }
  });
}

for (const hostName of SHELL_HOSTS) {
  test(`⌘-clicking an OSC 8 hyperlink in the ${hostName} opens its URL in a new tab, and a plain click opens none and shows no confirm dialog (E8, edge 14, REQ-11)`, async ({
    page,
    daemon,
    context,
  }) => {
    const { host, cleanup } = await openHost(hostName, page, daemon);
    try {
      const url = `${daemon.baseURL}/healthz`;
      const label = "osc8-label";
      const tabs = new NewTabs(context);
      const dialogs: string[] = [];
      page.on("dialog", (dialog) => {
        dialogs.push(dialog.message());
        void dialog.dismiss();
      });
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
      await cleanup();
    }
  });
}

test("⌘-clicking an https URL in the Terminal pane opens it in a new tab (E8, REQ-11)", async ({
  page,
  daemon,
  context,
}) => {
  await context.route("https://muster-e2e.test/**", (route) =>
    route.fulfill({ status: 200, contentType: "text/plain", body: "ok" }),
  );
  const { host, cleanup } = await openHost("terminal-pane", page, daemon);
  try {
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
  } finally {
    await cleanup();
  }
});

test("a file: or javascript: URL and a relative path are never links: nothing opens and no hint shows (E8, edges 9, 10, 15)", async ({
  page,
  daemon,
  context,
}) => {
  const { host, cleanup } = await openHost("terminal-pane", page, daemon);
  try {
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
  } finally {
    await cleanup();
  }
});

// ── paths ────────────────────────────────────────────────────────────────────────────────

for (const hostName of SHELL_HOSTS) {
  test(`⌘-clicking a ~/ folder in the ${hostName} opens it and shows Opened, and a plain click does nothing (E9, REQ-12, REQ-13)`, async ({
    page,
    daemon,
  }) => {
    const { host, cleanup } = await openHost(hostName, page, daemon);
    try {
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
      await expect
        .poll(() => readOpenRecord(daemon))
        .toEqual([{ action: "open", path: join(HOME, "Library") }]);
    } finally {
      await cleanup();
    }
  });
}

test("⌘-clicking an executable, an installer, an app bundle and a symlink to an executable reveals each in Finder and never opens it, from absolute and ~/ paths (E9, INV-4, REQ-13)", async ({
  page,
  daemon,
}) => {
  const dir = await shortScratchDir();
  const { host, cleanup } = await openHost("terminal-pane", page, daemon);
  try {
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

    const expected: { action: "reveal"; path: string }[] = [];
    for (const c of cases) {
      const row = linkRow(host, c.shown);
      await expect(row).toBeVisible();
      await hoverLink(row);
      await expect(host.region).toHaveAttribute("title", `⌘-click to open ${c.shown}`);
      await clickLink(row, { cmd: true });
      await expect(paneNotice(host.region)).toHaveText(`Shown in Finder ${c.shown}`);
      expected.push({ action: "reveal", path: c.recorded });
      await expect.poll(() => readOpenRecord(daemon)).toEqual(expected);
    }
  } finally {
    await cleanup();
  }
});

test("⌘-clicking a file path with a :line:col suffix opens the file without the suffix (E9, edge 8, REQ-12)", async ({
  page,
  daemon,
}) => {
  const dir = await shortScratchDir();
  const { host, cleanup } = await openHost("terminal-pane", page, daemon);
  try {
    const file = join(dir, "notes.txt");
    await writeFile(file, "plain text\n");
    const shown = `${file}:12:3`;
    await emitText(page, host, shown);
    const row = linkRow(host, shown);
    await expect(row).toBeVisible();
    await hoverLink(row);
    await clickLink(row, { cmd: true });

    await expect.poll(() => readOpenRecord(daemon)).toEqual([{ action: "open", path: file }]);
    await expect(paneNotice(host.region)).toHaveText(
      new RegExp(`^Opened ${file.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(:12:3)?$`),
    );
  } finally {
    await cleanup();
  }
});

test("⌘-clicking a path that does not exist shows Could not open and records no open (E9, edge 13, REQ-12)", async ({
  page,
  daemon,
}) => {
  const { host, cleanup } = await openHost("terminal-pane", page, daemon);
  try {
    const missing = "/tmp/mx-e2e-missing-path/nope.txt";
    await emitText(page, host, missing);
    const row = linkRow(host, missing);
    await expect(row).toBeVisible();
    await hoverLink(row);
    await clickLink(row, { cmd: true });

    await expect(paneNotice(host.region)).toHaveText(`Could not open ${missing}`);
    await settleFor(page, 500);
    expect(await readOpenRecord(daemon)).toEqual([]);
  } finally {
    await cleanup();
  }
});

// ── hover hint ───────────────────────────────────────────────────────────────────────────

test("hovering a URL in the Terminal pane underlines it, shows a pointer and sets the tooltip, and leaving the link clears it (E12, REQ-18)", async ({
  page,
  daemon,
}) => {
  const { host, cleanup } = await openHost("terminal-pane", page, daemon);
  try {
    const url = `${daemon.baseURL}/healthz`;
    await emitText(page, host, url);
    const row = linkRow(host, url);
    await expect(row).toBeVisible();

    await hoverLink(row);
    await expect(host.region).toHaveAttribute("title", `⌘-click to open ${url}`);
    await expect(row).toHaveCSS("text-decoration-line", "underline");
    await expect(host.region.locator(".xterm-cursor-pointer")).toHaveCSS("cursor", "pointer");

    await moveOffLinks(page, host.region);
    await expect(host.region).not.toHaveAttribute("title", /.+/);
    await expect(host.region.locator(".xterm-cursor-pointer")).toHaveCount(0);
  } finally {
    await cleanup();
  }
});

// ── copy on select ───────────────────────────────────────────────────────────────────────

for (const hostName of ["terminal-pane", "focus-shell", "focus-claude"] as const) {
  test(`drag-selecting text in the ${hostName} puts it on the clipboard and shows Copied (E10, REQ-14)`, async ({
    page,
    daemon,
    context,
  }) => {
    await grantClipboard(context, daemon);
    const { host, cleanup } = await openHost(hostName, page, daemon);
    try {
      const marker = "copy-me-e10-marker";
      await emitText(page, host, marker);
      const shown = host.kind === "claude" ? `stub-echo:${marker}` : marker;
      const row = linkRow(host, shown);
      await expect(row).toBeVisible();
      await writeClipboard(page, "sentinel-before-select");

      await dragSelectRow(page, row);

      await expect.poll(async () => (await readClipboard(page)).trim()).toBe(shown);
      await expect(paneNotice(host.region)).toHaveText("Copied");
    } finally {
      await cleanup();
    }
  });
}

test("selecting only empty cells copies nothing and shows no notice (E10, REQ-14)", async ({
  page,
  daemon,
  context,
}) => {
  await grantClipboard(context, daemon);
  const { host, cleanup } = await openHost("terminal-pane", page, daemon);
  try {
    await writeClipboard(page, "sentinel-untouched");
    await dragSelectBlank(page, host.region);
    await settleFor(page, 1_000);

    expect(await readClipboard(page)).toBe("sentinel-untouched");
    await expect(paneNotice(host.region)).toBeHidden();
  } finally {
    await cleanup();
  }
});

// ── ⌘K ───────────────────────────────────────────────────────────────────────────────────

async function wheelUpOver(page: Page, host: LinkHost): Promise<void> {
  const box = await host.region.boundingBox();
  if (!box) throw new Error("pane has no bounding box");
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.wheel(0, -600);
  await waitForAnimationFrame(page);
}

for (const hostName of SHELL_HOSTS) {
  test(`⌘K in the ${hostName} leaves only a prompt on screen and a wheel scroll back shows none of the earlier output (E11, REQ-15)`, async ({
    page,
    daemon,
  }) => {
    // Built before the host opens: a recorder only sees sockets opened after it exists.
    const scrolls = new WsScrollRecorder(page, "/ws/");
    const { host, cleanup } = await openHost(hostName, page, daemon);
    try {
      await host.region.click({ position: { x: 20, y: 20 } });
      // The prompt alone is the baseline for "only a fresh prompt".
      await expect.poll(() => tmuxVisibleRowCount(daemon, host.target)).toBeGreaterThan(0);
      const promptRows = await tmuxVisibleRowCount(daemon, host.target);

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
    } finally {
      await cleanup();
    }
  });
}

test("⌘K in a Claude pane is not intercepted: no clear frame is sent and its content is unchanged (E11, REQ-15, edge 19)", async ({
  page,
  daemon,
}) => {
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
  } finally {
    await cleanup();
  }
});

test("the Terminal pane keeps its link behaviour after leaving and re-entering Terminal (E8, REQ-11)", async ({
  page,
  daemon,
  context,
}) => {
  const { host, cleanup } = await openHost("terminal-pane", page, daemon);
  try {
    const url = `${daemon.baseURL}/healthz`;
    const tabs = new NewTabs(context);
    await emitText(page, host, url);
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
  } finally {
    await cleanup();
  }
});
