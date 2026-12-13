import { expect, test } from "./helpers/fixtures";
import { envelopedSessionStart } from "./helpers/payloads";
import {
  buildMarkdownFixtureTree,
  fileEntry,
  popOutLink,
  readerRegion,
  renderedBody,
} from "./helpers/reader";
import { envelopeOpts, getState, launchSession, scratchDirectory } from "./helpers/session";
import { mainheadSurfaceButton } from "./helpers/shell";
import { terminalRegion } from "./helpers/terminal";
import {
  claudeConfigJSON,
  htmlClaudeFamily,
  htmlTheme,
  openSettingsDialog,
  resolvedCssVar,
  settingsCloseButton,
  themeRadio,
} from "./helpers/theme";

// Theme journeys, plus dedicated invariant regression tests. The Settings dialog's structure, what
// a fresh prefs state paints, the head hint's first paint and the per-theme
// computed styles of the header's buttons and the cards' badges are render tests
// in web/render/theme.spec.ts (re-levelled 2026-10-20, plans/_audit/relevel/misc-core.md).
// W* criteria (resolveTheme table, parsePrefs/parseSnapshot defaults, style.css/pane.ts
// shape) are Vitest's job per the plan's Affected Files > Tests section, not this file's.
//
// The Claude Code global config file the daemon's poller reads is faked entirely via
// `ScratchDaemonOptions.claudeConfigContent` / `ScratchDaemon.writeClaudeConfig()`
// (helpers/daemon.ts) — never the real file (unconditional
// `-claude-config-file` on every scratch daemon). Nothing here launches a real `claude`;
// session state is driven purely through synthesized hook POSTs the same way every other
// suite in this project does.
//
// Every test gets its own daemon: `prefs.theme` and the polled Claude family are both
// daemon-global state, and the config journey flips the scratch config file mid-test. Each test
// is a journey of steps, each step titled with the test it used to be: the pref journey and the
// pane-ground journey take the per-test `daemon` fixture; the config journey and the malformed
// config call `startDaemon(opts)` inline for a scratch Claude config and a fast poll.
test("the theme pref persists through the daemon, survives a kill and a restart, and a rejected PUT never applies (E4, E6, E12, INV-4, INV-7, REQ-10, REQ-15)", async ({
  page,
  daemon,
}) => {
  await page.goto(daemon.dashboardUrl);

  // Sanity that getState (used elsewhere in this suite) still resolves against a
  // theme-carrying snapshot — guards against a `theme` field silently vanishing
  // from GET /api/state for a plain, no-session daemon.
  await test.step("GET /api/state always carries prefs.theme and claudeTheme.family (REQ-10, REQ-15)", async () => {
    const state = (await getState(page, daemon)) as unknown as {
      prefs: { theme: string };
      claudeTheme: { family: string };
    };
    expect(state.prefs.theme).toBe("follow");
    expect(state.claudeTheme.family).toBe("unknown");
  });

  await test.step("a rejected PUT /api/prefs never persists or applies; the Settings dialog closes on daemon-down and the checked radio only ever reflects the broadcast (INV-7, INV-4)", async () => {
    const dialog = await openSettingsDialog(page);
    await expect(themeRadio(dialog, "Follow Claude Code")).toBeChecked();

    // Block the PUT at the network level (WS stays up, so the dialog stays open and the
    // radio is clickable) — isolates "a click that never reaches the daemon" from the
    // separate daemon-down scenario below. A native <input type="radio"> flips its own
    // `checked` synchronously on click regardless of app JS (unavoidable HTML semantics,
    // not something the theme invariant governs); what it governs is *theme state*, which must not
    // move without a broadcast.
    await page.route("**/api/prefs", (route) => route.abort("failed"));
    await themeRadio(dialog, "Dark").click();
    expect(await htmlTheme(page)).toBe("instrument");
    await page.unroute("**/api/prefs");

    // Daemon-down: States (new-ui-design-colors) — "The Settings dialog closes with the
    // other dialogs ... since a PUT cannot land." Also confirms neither theme
    // attribute is touched by the disconnect itself.
    await daemon.kill();
    const banner = page.getByRole("alert");
    await expect(banner).toBeVisible({ timeout: 15_000 });
    await expect(dialog).toBeHidden();
    await expect.poll(() => htmlTheme(page)).toBe("instrument");
    await expect.poll(() => htmlClaudeFamily(page)).toBe("unknown");

    await daemon.restart();
    await expect(banner).toBeHidden({ timeout: 15_000 });

    // The checked radio only ever reflects the daemon's own broadcast —
    // neither the blocked click nor the outage ever persisted "dark" server-side, so the
    // reconnect snapshot syncs the reopened dialog's radio to the true "follow" pref.
    const dialog2 = await openSettingsDialog(page);
    await expect(themeRadio(dialog2, "Follow Claude Code")).toBeChecked();
    await expect(themeRadio(dialog2, "Dark")).not.toBeChecked();

    const stateRes = await page.request.get(`${daemon.baseURL}/api/state`);
    expect(stateRes.status()).toBe(200);
    const state = (await stateRes.json()) as { prefs: { theme: string } };
    expect(state.prefs.theme).toBe("follow");
    await settingsCloseButton(dialog2).click();
  });

  await test.step("choosing Dark sets html[data-theme=dark] without a reload and changes body's background from Instrument (E4)", async () => {
    await expect.poll(() => htmlTheme(page)).toBe("instrument");
    const bodyBefore = await page.evaluate(() => getComputedStyle(document.body).backgroundColor);

    const dialog = await openSettingsDialog(page);
    await themeRadio(dialog, "Dark").check();

    await expect.poll(() => htmlTheme(page)).toBe("dark");
    const bodyAfter = await page.evaluate(() => getComputedStyle(document.body).backgroundColor);
    expect(bodyAfter).not.toBe(bodyBefore);

    // The radio fires the PUT immediately — confirm it actually persisted
    // server-side, not merely rendered.
    const stateRes = await page.request.get(`${daemon.baseURL}/api/state`);
    expect(stateRes.status()).toBe(200);
    const state = (await stateRes.json()) as { prefs: { theme: string } };
    expect(state.prefs.theme).toBe("dark");
    await settingsCloseButton(dialog).click();
  });

  await test.step("killing the daemon leaves both theme attributes unchanged while the banner shows; restarting re-applies them (E12, INV-4)", async () => {
    await daemon.kill();
    const banner = page.getByRole("alert");
    await expect(banner).toBeVisible({ timeout: 15_000 });
    await expect.poll(() => htmlTheme(page)).toBe("dark");
    await expect.poll(() => htmlClaudeFamily(page)).toBe("unknown");

    await daemon.restart();
    await expect(banner).toBeHidden({ timeout: 15_000 });
    await expect.poll(() => htmlTheme(page)).toBe("dark");
  });

  await test.step("after choosing Dark, a daemon restart plus reload still shows dark with the Dark radio checked (E6)", async () => {
    // The restart above already brought the daemon back with "dark" persisted.
    await page.reload();

    await expect.poll(() => htmlTheme(page)).toBe("dark");
    const dialog2 = await openSettingsDialog(page);
    await expect(themeRadio(dialog2, "Dark")).toBeChecked();
  });
});

// One session in Focus, its docs popped out, then a second session and Tiles: every live pane
// ground and every open window follows a theme change with no reload.
test("a theme change re-themes the Focus pane, an open pop-out and both live tiles without a reload (E5, E7, E8, INV-3, REQ-9)", async ({
  page,
  request,
  daemon,
  context,
}) => {
  const dirs = await Promise.all([scratchDirectory(), scratchDirectory()]);
  try {
    // decideInitialOpen has nothing to open in a directory with no plan and no files
    // (see reader.spec.ts), and popOutLink is null whenever openPath is null
    // (buildBarVM) — seed a file so the pop-out link actually renders.
    await buildMarkdownFixtureTree(dirs[0].path);
    await page.goto(daemon.dashboardUrl);
    const session = await launchSession(page, daemon, {
      directory: dirs[0].path,
      title: "focus-e7",
    });
    await request.post(daemon.ingestURL("hook"), {
      data: envelopedSessionStart("claude-e7", await envelopeOpts(session, daemon)),
    });

    await test.step("Focus: choosing Light re-themes the chrome and the live pane ground within one render, no reload (E7, INV-3 Focus)", async () => {
      const region = terminalRegion(page, "focus-e7");
      await expect(region).toContainText("MUSTER-STUB-READY", { timeout: 15_000 });

      const bodyBefore = await page.evaluate(() => getComputedStyle(document.body).backgroundColor);
      const groundBefore = await region.evaluate((el) => getComputedStyle(el).backgroundColor);

      const dialog = await openSettingsDialog(page);
      await themeRadio(dialog, "Light").check();
      await expect.poll(() => htmlTheme(page)).toBe("light");

      const expectedGround = await resolvedCssVar(page, "--term", "background-color");
      await expect
        .poll(async () => await region.evaluate((el) => getComputedStyle(el).backgroundColor))
        .toBe(expectedGround);
      expect(expectedGround).not.toBe(groundBefore);

      const bodyAfter = await page.evaluate(() => getComputedStyle(document.body).backgroundColor);
      expect(bodyAfter).not.toBe(bodyBefore);
      await settingsCloseButton(dialog).click();
    });

    await test.step("an open pop-out follows a live theme change without reload (E5, REQ-9)", async () => {
      await mainheadSurfaceButton(page, "docs").click();
      const region = readerRegion(page, "focus-e7");
      await fileEntry(region, "TODO.md").click();
      await expect(renderedBody(region)).toContainText("TODO", { timeout: 15_000 });
      await expect(popOutLink(region)).toBeVisible({ timeout: 15_000 });

      const [popup] = await Promise.all([context.waitForEvent("page"), popOutLink(region).click()]);
      await popup.waitForLoadState();
      await expect(readerRegion(popup, "focus-e7")).toBeVisible({ timeout: 15_000 });
      await expect.poll(() => htmlTheme(popup)).toBe("light");

      const dialog = await openSettingsDialog(page);
      await themeRadio(dialog, "Dark").check();
      await expect.poll(() => htmlTheme(page)).toBe("dark");

      // No reload of the pop-out anywhere above — the broadcast alone must move it.
      await expect.poll(() => htmlTheme(popup)).toBe("dark");
      await settingsCloseButton(dialog).click();
      await popup.close();
      await mainheadSurfaceButton(page, "claude").click();
    });

    await test.step("Tiles: choosing a theme re-themes both live tiles' grounds (E8, INV-3 Tiles multi-instance)", async () => {
      const sessionB = await launchSession(page, daemon, {
        directory: dirs[1].path,
        title: "tiles-e8-b",
      });
      await request.post(daemon.ingestURL("hook"), {
        data: envelopedSessionStart("claude-e8-b", await envelopeOpts(sessionB, daemon)),
      });

      // exact: true — live tile headers host a rename trigger whose accessible name is the
      // display title, and a fixture title containing "tiles" would make a non-exact match on
      // the view switcher's "Tiles" button ambiguous.
      await page.getByRole("button", { name: "Tiles", exact: true }).click();
      const regionA = terminalRegion(page, "focus-e7");
      const regionB = terminalRegion(page, "tiles-e8-b");
      await expect(regionA).toContainText("MUSTER-STUB-READY", { timeout: 15_000 });
      await expect(regionB).toContainText("MUSTER-STUB-READY", { timeout: 15_000 });

      const dialog = await openSettingsDialog(page);
      await themeRadio(dialog, "Light").check();
      await expect.poll(() => htmlTheme(page)).toBe("light");

      const expectedGround = await resolvedCssVar(page, "--term", "background-color");
      await expect
        .poll(async () => await regionA.evaluate((el) => getComputedStyle(el).backgroundColor))
        .toBe(expectedGround);
      await expect
        .poll(async () => await regionB.evaluate((el) => getComputedStyle(el).backgroundColor))
        .toBe(expectedGround);
    });
  } finally {
    await Promise.all(dirs.map((d) => d.cleanup()));
  }
});

// One daemon on a 200 ms poll of a scratch Claude config that starts dark, with one live session
// for the pane ground: the resolution walk first (it needs the fresh "follow" pref), then each
// pinned pref against a family flip, then Follow persisted across a reload.
test("the Claude family poll moves data-claude-family and the pane ground, and data-theme follows it only under Follow (E9, E10, E11, INV-1, INV-2)", async ({
  page,
  request,
  startDaemon,
}) => {
  const { path: dir, cleanup } = await scratchDirectory();
  try {
    const daemon = await startDaemon({
      claudeThemePoll: "200ms",
      claudeConfigContent: claudeConfigJSON("dark"),
    });
    await page.goto(daemon.dashboardUrl);
    const session = await launchSession(page, daemon, { directory: dir, title: "poll-e9" });
    await request.post(daemon.ingestURL("hook"), {
      data: envelopedSessionStart("claude-e9", await envelopeOpts(session, daemon)),
    });
    const region = terminalRegion(page, "poll-e9");
    await expect(region).toContainText("MUSTER-STUB-READY", { timeout: 15_000 });
    const dialog = await openSettingsDialog(page);

    await test.step("theme resolution walks follow×dark -> dark×dark -> follow×light -> light×dark (INV-1)", async () => {
      // follow × dark -> instrument
      await expect.poll(() => htmlClaudeFamily(page)).toBe("dark");
      await expect.poll(() => htmlTheme(page)).toBe("instrument");

      // dark × dark -> dark
      await themeRadio(dialog, "Dark").check();
      await expect.poll(() => htmlTheme(page)).toBe("dark");

      // Flip family to light while the pref stays "dark": theme unaffected.
      await daemon.writeClaudeConfig(claudeConfigJSON("light"));
      await expect.poll(() => htmlClaudeFamily(page), { timeout: 2_000 }).toBe("light");
      expect(await htmlTheme(page)).toBe("dark");

      // follow × light -> light
      await themeRadio(dialog, "Follow Claude Code").check();
      await expect.poll(() => htmlTheme(page)).toBe("light");

      // light × dark -> light: an explicit known theme name always wins over family.
      await themeRadio(dialog, "Light").check();
      await expect.poll(() => htmlTheme(page)).toBe("light");
      await daemon.writeClaudeConfig(claudeConfigJSON("dark"));
      await expect.poll(() => htmlClaudeFamily(page), { timeout: 2_000 }).toBe("dark");
      expect(await htmlTheme(page)).toBe("light");
    });

    await test.step("with pref pinned to Dark, flipping the Claude config to light changes only the pane ground, not data-theme (E10, INV-2)", async () => {
      // The walk above left the family dark.
      await themeRadio(dialog, "Dark").check();
      await expect.poll(() => htmlTheme(page)).toBe("dark");
      await expect.poll(() => htmlClaudeFamily(page)).toBe("dark");

      const darkGround = await resolvedCssVar(page, "--term", "background-color");
      await expect
        .poll(async () => await region.evaluate((el) => getComputedStyle(el).backgroundColor))
        .toBe(darkGround);

      await daemon.writeClaudeConfig(claudeConfigJSON("light"));
      await expect.poll(() => htmlClaudeFamily(page), { timeout: 2_000 }).toBe("light");
      // Data-theme is unaffected by the family change while the pref names a
      // known theme.
      expect(await htmlTheme(page)).toBe("dark");

      const lightGround = await resolvedCssVar(page, "--term", "background-color");
      expect(lightGround).not.toBe(darkGround);
      await expect
        .poll(async () => await region.evaluate((el) => getComputedStyle(el).backgroundColor))
        .toBe(lightGround);
    });

    await test.step("with a fast poll, flipping the Claude config from dark to light changes data-claude-family within 2s; data-theme stays fixed under an explicit pref, then switches under Follow (E9)", async () => {
      // Back to a dark family first, so the flip below is a change.
      await daemon.writeClaudeConfig(claudeConfigJSON("dark"));
      await expect.poll(() => htmlClaudeFamily(page), { timeout: 2_000 }).toBe("dark");

      // Branch 1: pin the pref away from "follow" first.
      await themeRadio(dialog, "Instrument").check();
      await expect.poll(() => htmlTheme(page)).toBe("instrument");
      await expect.poll(() => htmlClaudeFamily(page)).toBe("dark");

      await daemon.writeClaudeConfig(claudeConfigJSON("light"));
      await expect.poll(() => htmlClaudeFamily(page), { timeout: 2_000 }).toBe("light");
      // Family changed; the pinned theme did not.
      expect(await htmlTheme(page)).toBe("instrument");

      const expectedGround = await resolvedCssVar(page, "--term", "background-color");
      await expect
        .poll(async () => await region.evaluate((el) => getComputedStyle(el).backgroundColor))
        .toBe(expectedGround);

      // Branch 2: with family still "light", switching the pref to Follow re-resolves
      // data-theme to light too.
      await themeRadio(dialog, "Follow Claude Code").check();
      await expect.poll(() => htmlTheme(page)).toBe("light");
    });

    await test.step("choosing Follow after Dark, with family light, resolves to light and persists follow across a reload (E11)", async () => {
      // The family is light from the step above.
      await expect.poll(() => htmlClaudeFamily(page)).toBe("light");
      await themeRadio(dialog, "Dark").check();
      await expect.poll(() => htmlTheme(page)).toBe("dark");

      await themeRadio(dialog, "Follow Claude Code").check();
      await expect.poll(() => htmlTheme(page)).toBe("light");

      await page.reload();
      await expect.poll(() => htmlTheme(page)).toBe("light");
      const dialog2 = await openSettingsDialog(page);
      await expect(themeRadio(dialog2, "Follow Claude Code")).toBeChecked();

      const stateRes = await page.request.get(`${daemon.baseURL}/api/state`);
      expect(stateRes.status()).toBe(200);
      const state = (await stateRes.json()) as { prefs: { theme: string } };
      expect(state.prefs.theme).toBe("follow");
    });
  } finally {
    await cleanup();
  }
});

test("a scratch Claude config with malformed JSON yields data-claude-family=unknown with no error banner or console error (E15)", async ({
  page,
  startDaemon,
}) => {
  const pageErrors: Error[] = [];
  const daemon = await startDaemon({ claudeConfigContent: "{not valid json" });
  page.on("pageerror", (err) => pageErrors.push(err));
  await page.goto(daemon.dashboardUrl);
  await expect.poll(() => htmlClaudeFamily(page)).toBe("unknown");
  await expect(page.getByRole("alert")).toHaveCount(0);
  expect(pageErrors).toEqual([]);
});
