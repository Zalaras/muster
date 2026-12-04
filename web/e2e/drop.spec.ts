import { join } from "node:path";
import { expect, test } from "./helpers/fixtures";
import { expectedEscapedPath, uniqueContent, writeFixtureFile } from "./helpers/dropfiles";
import { launchSession, scratchDirectory } from "./helpers/session";
import { tileTabs } from "./helpers/tiles-tabs";
import {
  activeElementInsideTerminal,
  dropFiles,
  dropNotice,
  dropText,
  terminalOverlay,
  terminalRegion,
} from "./helpers/terminal";

// Locate→paste→focus, Terminal.app-style escaping, in-flight/outcome notices,
// disconnected surfaces and text drop. The client-side guards that fire before any request — the document-level
// foreign-drag swallow, the size cap and a dead surface swallowing
// a drop — are render tests in web/render/drop.spec.ts (re-levelled
// 2026-10-20, plans/_audit/relevel/misc-core.md).
// "The existing rail/tile reorder specs keep passing with the guard installed" is
// deliberately NOT re-authored here — it is already covered by rail-order.spec.ts and the
// move-tiles reorder tests in views.spec.ts, the regression pin; re-running those files
// (unmodified) is the proof, not a new test in this file.
//
// The daemon and tmux are real throughout (the `-claude-bin` echo-loop stub, same as
// terminal.spec.ts) — nothing here is Claude-Code-shaped, so no hook/status-line payload
// is synthesized anywhere in this file. What IS synthesized is the dropped `File`/
// `DataTransfer` a real Finder drag would hand the page — built in-page via
// `page.evaluateHandle` (helpers/terminal.ts's `dropFiles`/`dropText`), never a real OS
// drag. Fixture file bytes are unique random content (helpers/dropfiles.ts) written to
// real paths under each test's own scratch directory, which — per the plan's own
// Implementation Notes — sits under `os.tmpdir()` and is therefore never Spotlight-
// indexed, so every locate call in this suite exercises the daemon's directory-walk path,
// never `mdfind`.
//
// Every test takes the per-test `daemon` fixture (helpers/fixtures.ts), mirroring
// terminal.spec.ts: most tests here launch into Focus, where a newly launched session
// only becomes the live pane when it is "top of sort" — true only when it is the sole (or
// first) session the daemon knows about, which a daemon shared with other tests cannot
// guarantee. One test also kills its daemon outright (the "socket not open" half).
// The tests are independent of each other, so they run fully parallel; the suite's load
// cap is playwright.config.ts's `workers`, not a per-file serial mode.

test("dropping a file that exists in the session directory pastes its escaped path, echoes it after Enter, and moves focus into the pane (E1, E11, REQ-2, REQ-11)", async ({
  page,
  daemon,
}) => {
  const { path: dir, cleanup } = await scratchDirectory();
  try {
    const content = uniqueContent();
    const resolvedPath = await writeFixtureFile(join(dir, "shot.png"), content);
    const expected = expectedEscapedPath(resolvedPath);

    await page.goto(daemon.dashboardUrl);
    await launchSession(page, daemon, { directory: dir, title: "drop-e1" });
    const region = terminalRegion(page, "drop-e1");
    await expect(region).toContainText("MUSTER-STUB-READY", { timeout: 15_000 });

    // Precondition: a mounted-but-unclicked live pane never has keyboard focus (terminal-focus
    // behaviour, untouched here) — the paste below is what should
    // move it, not anything upstream of the drop.
    expect(await activeElementInsideTerminal(page, "drop-e1")).toBe(false);

    await dropFiles(region, [{ name: "shot.png", bytes: content }]);

    // The escaped path lands at the cursor.
    await expect(region).toContainText(expected, { timeout: 15_000 });
    // The in-flight notice clears on success.
    await expect(dropNotice(region)).toBeHidden({ timeout: 15_000 });
    // Focus follows a successful paste with no click on the region.
    await expect.poll(() => activeElementInsideTerminal(page, "drop-e1")).toBe(true);

    // Pressing Enter submits the pasted (trailing-space-terminated) line; the stub's
    // echo proves the bytes reached the pty, not just the DOM.
    await page.keyboard.press("Enter");
    await expect(region).toContainText(`stub-echo:${expected}`, { timeout: 15_000 });
  } finally {
    await cleanup();
  }
});

test("a dropped filename containing a space is pasted backslash-escaped (E2, REQ-4)", async ({
  page,
  daemon,
}) => {
  const { path: dir, cleanup } = await scratchDirectory();
  try {
    const content = uniqueContent();
    const resolvedPath = await writeFixtureFile(join(dir, "my file.png"), content);
    const expected = expectedEscapedPath(resolvedPath);
    // Sanity on the oracle itself, not the product: this test is worthless if the fixture
    // filename doesn't actually exercise the escaping rule.
    expect(expected).toContain("my\\ file.png");

    await page.goto(daemon.dashboardUrl);
    await launchSession(page, daemon, { directory: dir, title: "drop-e2" });
    const region = terminalRegion(page, "drop-e2");
    await expect(region).toContainText("MUSTER-STUB-READY", { timeout: 15_000 });

    await dropFiles(region, [{ name: "my file.png", bytes: content }]);

    await expect(region).toContainText(expected, { timeout: 15_000 });
  } finally {
    await cleanup();
  }
});

test("dropping a file with no match anywhere on disk shows the not-located notice and pastes nothing (E3)", async ({
  page,
  daemon,
}) => {
  const { path: dir, cleanup } = await scratchDirectory();
  try {
    // Deliberately never written to disk anywhere — E2E always exercises the walk (see
    // file header), which therefore finds no candidate for content that exists nowhere.
    const content = uniqueContent();

    await page.goto(daemon.dashboardUrl);
    await launchSession(page, daemon, { directory: dir, title: "drop-e3" });
    const region = terminalRegion(page, "drop-e3");
    await expect(region).toContainText("MUSTER-STUB-READY", { timeout: 15_000 });

    await dropFiles(region, [{ name: "ghost.png", bytes: content }]);

    await expect(dropNotice(region)).toHaveText(
      "Can't locate ghost.png on disk — paste its path instead",
      {
        timeout: 15_000,
      },
    );
    // Focus only moves on a successful paste — a failed locate must not move focus.
    expect(await activeElementInsideTerminal(page, "drop-e3")).toBe(false);

    // The user still presses Enter out of habit; since nothing was pasted, the pty
    // receives (and echoes back) an empty line, never a path. Scoped to `.terminal-body`
    // (the xterm rendering element), not the whole surface: the still-visible failure
    // notice (`.terminal-notice`, held ~5s) is a DOM sibling that legitimately
    // contains "ghost.png" in its own text, and xterm pads each row to full column width
    // with trailing spaces — `region`'s normalized textContent collapses that padding plus
    // the notice's adjacent text into "stub-echo: Can't locate ghost.png…", which a
    // `region`-scoped regex would misread as a pasted path. `.terminal-body` never
    // contains the notice, so it can't produce that false match.
    const terminalBody = region.locator(".terminal-body");
    await region.click();
    await page.keyboard.press("Enter");
    await expect(terminalBody).toContainText("stub-echo:", { timeout: 15_000 });
    await expect(terminalBody).not.toContainText(/stub-echo:.*ghost\.png/);
  } finally {
    await cleanup();
  }
});

test("dropping a file that matches two identical on-disk copies shows the ambiguous notice with the count (E4)", async ({
  page,
  daemon,
}) => {
  const { path: dir, cleanup } = await scratchDirectory();
  try {
    const content = uniqueContent();
    // Same basename, two different subdirectories of the session directory, byte-
    // identical content — the walk's own ambiguity case, since a single
    // directory cannot hold two entries with the same name.
    await writeFixtureFile(join(dir, "a", "dup.png"), content);
    await writeFixtureFile(join(dir, "b", "dup.png"), content);

    await page.goto(daemon.dashboardUrl);
    await launchSession(page, daemon, { directory: dir, title: "drop-e4" });
    const region = terminalRegion(page, "drop-e4");
    await expect(region).toContainText("MUSTER-STUB-READY", { timeout: 15_000 });

    await dropFiles(region, [{ name: "dup.png", bytes: content }]);

    await expect(dropNotice(region)).toHaveText(
      "dup.png matches 2 identical files — paste the path of the one you mean",
      {
        timeout: 15_000,
      },
    );
    expect(await activeElementInsideTerminal(page, "drop-e4")).toBe(false);
  } finally {
    await cleanup();
  }
});

test("shows a transient 'Locating …' notice while the locate request is in flight, then clears it on success (REQ-6)", async ({
  page,
  daemon,
}) => {
  const { path: dir, cleanup } = await scratchDirectory();
  try {
    const content = uniqueContent();
    await writeFixtureFile(join(dir, "slow.png"), content);

    await page.goto(daemon.dashboardUrl);
    const session = await launchSession(page, daemon, { directory: dir, title: "drop-locating" });
    const region = terminalRegion(page, "drop-locating");
    await expect(region).toContainText("MUSTER-STUB-READY", { timeout: 15_000 });

    // Holds the real request open (not a fabricated response) so the otherwise sub-second
    // in-flight window is observable — same technique as actions.spec.ts's "loading last
    // screen…" Minor-9 regression test.
    let releaseLocate: () => void = () => {};
    const gate = new Promise<void>((resolve) => {
      releaseLocate = resolve;
    });
    await page.route(`**/api/sessions/${session.id}/locate`, async (route) => {
      await gate;
      await route.continue();
    });

    await dropFiles(region, [{ name: "slow.png", bytes: content }]);

    await expect(dropNotice(region)).toHaveText("Locating slow.png…", { timeout: 15_000 });

    releaseLocate();
    await expect(dropNotice(region)).toBeHidden({ timeout: 15_000 });
  } finally {
    await cleanup();
  }
});

test("dropping text/plain with no files pastes the text verbatim (E6, REQ-10)", async ({
  page,
  daemon,
}) => {
  const { path: dir, cleanup } = await scratchDirectory();
  try {
    await page.goto(daemon.dashboardUrl);
    await launchSession(page, daemon, { directory: dir, title: "drop-e6" });
    const region = terminalRegion(page, "drop-e6");
    await expect(region).toContainText("MUSTER-STUB-READY", { timeout: 15_000 });

    await dropText(region, "hello there");
    await page.keyboard.press("Enter");
    // No escaping is applied to a text drop — a file drop of the same string
    // would never reach the pty verbatim like this (spaces would gain backslashes).
    await expect(region).toContainText("stub-echo:hello there", { timeout: 15_000 });
  } finally {
    await cleanup();
  }
});

test("in Tiles, a drop on one live tile pastes only into that tile, leaving the other tile's content unchanged (E8, INV-4)", async ({
  page,
  daemon,
}) => {
  const [dirA, dirB] = await Promise.all([scratchDirectory(), scratchDirectory()]);
  try {
    const content = uniqueContent();
    const resolvedPath = await writeFixtureFile(join(dirB.path, "in-b.png"), content);
    const expected = expectedEscapedPath(resolvedPath);

    await page.goto(daemon.dashboardUrl);
    await launchSession(page, daemon, { directory: dirA.path, title: "drop-e8-a" });
    await launchSession(page, daemon, { directory: dirB.path, title: "drop-e8-b" });

    await page.getByRole("button", { name: "Tiles", exact: true }).click();
    // The default tile limit is 2×2 — two launched sessions are both live tiles on the All tab
    // with no further setup.
    await expect(tileTabs(page)).toBeVisible();

    const regionA = terminalRegion(page, "drop-e8-a");
    const regionB = terminalRegion(page, "drop-e8-b");
    await expect(regionA).toContainText("MUSTER-STUB-READY", { timeout: 15_000 });
    await expect(regionB).toContainText("MUSTER-STUB-READY", { timeout: 15_000 });

    const beforeA = await regionA.textContent();

    // The fixture file lives only in B's session directory (locate walks THAT
    // session's directory), so a routing bug that located it via A's directory instead
    // would fail this drop outright rather than silently mis-target.
    await dropFiles(regionB, [{ name: "in-b.png", bytes: content }]);

    await expect(regionB).toContainText(expected, { timeout: 15_000 });
    expect(await regionA.textContent()).toBe(beforeA);
  } finally {
    await Promise.all([dirA.cleanup(), dirB.cleanup()]);
  }
});

test("a drop on a live pane whose socket is not open shows the not-connected notice and issues no request (REQ-8)", async ({
  page,
  daemon,
}) => {
  const { path: dir, cleanup } = await scratchDirectory();
  try {
    await page.goto(daemon.dashboardUrl);
    await launchSession(page, daemon, { directory: dir, title: "drop-notconn" });
    const region = terminalRegion(page, "drop-notconn");
    await expect(region).toContainText("MUSTER-STUB-READY", { timeout: 15_000 });

    // Same fixture as terminal.spec.ts's daemon-down test ("daemon down while a terminal is
    // attached"): killing the daemon closes the terminal WS out from under the still-
    // mounted surface, which is exactly the "socket not open" half (distinct from the
    // dead-session half above, where the surface never mounts at all).
    await daemon.kill();
    await expect(terminalOverlay(region)).toHaveText(/disconnected/i, { timeout: 15_000 });

    let locateRequests = 0;
    page.on("request", (req) => {
      if (req.url().includes("/locate")) locateRequests += 1;
    });

    await dropFiles(region, [{ name: "whatever.png", size: 16 }]);

    await expect(dropNotice(region)).toHaveText("Pane isn't connected — nothing pasted", {
      timeout: 15_000,
    });
    expect(locateRequests).toBe(0);
  } finally {
    await cleanup();
  }
});
