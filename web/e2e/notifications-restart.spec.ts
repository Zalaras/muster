import { claudeVersionReadout } from "./helpers/connection";
import { observedVersionRange } from "./helpers/daemon";
import { expect, type Page, type ScratchDaemon, settleFor, test } from "./helpers/fixtures";
import {
  askPermission,
  bumpPatch,
  hooksApplied,
  type NotifyTab,
  notificationTitles,
  openNotifyTab,
  readKv,
  SessionRig,
} from "./helpers/notifications";

// The notifications journeys that restart the daemon (plan notifications): what a restart does
// and does not re-send, a pane that died while the daemon was down, and the installed Claude
// Code changing while it was down. Fixture plan: `startDaemon` — each test restarts or kills
// its own daemon, and the version journeys compute the stub's answer from the verified range.
// Claude Code and the browser are faked as in notifications.spec.ts.

async function reconnected(tab: NotifyTab, before: number): Promise<void> {
  // The page is not reloaded: its socket reconnects, says hello again, and reports presence.
  await expect.poll(() => tab.acceptedCount()).toBeGreaterThan(before);
}

test("a restart re-sends nothing already sent or suppressed and sends one Session ended for a pane that died while the daemon was down (E11, REQ-13)", async ({
  page,
  request,
  startDaemon,
}) => {
  const daemon = await startDaemon();
  const tab = await openNotifyTab(page, daemon);
  const rig = new SessionRig(page, request, daemon);
  try {
    const a = await rig.launch("notify-e11-a");
    const b = await rig.launch("notify-e11-b");

    // Sent.
    await askPermission(page, a);
    await expect.poll(() => notificationTitles(tab)).toEqual(["Waiting for permission"]);

    // Suppressed: the developer is looking when B starts waiting.
    await tab.setPresence({ focused: true });
    await tab.reportsPresence({ focused: true });
    await askPermission(page, b);
    await hooksApplied(page, b);
    expect(await notificationTitles(tab)).toEqual(["Waiting for permission"]);
    await tab.setPresence({ focused: false });
    await tab.reportsPresence({ focused: false });

    await daemon.kill();
    await daemon.killTmuxWindow(a.session.tmuxTarget);
    const before = tab.acceptedCount();
    await daemon.restart();
    await reconnected(tab, before);

    await expect
      .poll(() => notificationTitles(tab))
      .toEqual(["Waiting for permission", "Session ended"]);
    await settleFor(page, 1500);
    const delivered = await tab.notifications();
    expect(delivered).toHaveLength(2);
    expect(delivered[1]?.body).toBe("notify-e11-a");

    // A second restart with nothing changed sends nothing.
    const again = tab.acceptedCount();
    await daemon.restart();
    await reconnected(tab, again);
    await settleFor(page, 1500);
    expect(await notificationTitles(tab)).toEqual(["Waiting for permission", "Session ended"]);
  } finally {
    await rig.cleanup();
  }
});

const FROM_VERSION = "2.0.1";

async function restartsWithVersion(
  page: Page,
  daemon: ScratchDaemon,
  tab: NotifyTab,
  to: string,
  expectedTitles: string[],
  expectedBody: string,
): Promise<void> {
  const before = tab.acceptedCount();
  await daemon.restartWithStubVersion(to);
  await reconnected(tab, before);
  await expect.poll(() => notificationTitles(tab)).toEqual(expectedTitles);
  expect((await tab.notifications()).at(-1)?.body).toBe(expectedBody);

  // The same version on the next start says nothing.
  const again = tab.acceptedCount();
  await daemon.restart();
  await reconnected(tab, again);
  await settleFor(page, 1500);
  expect(await notificationTitles(tab)).toEqual(expectedTitles);
}

test("the installed Claude Code changing while the daemon is down produces one Claude Code updated naming both versions and whether Muster has verified the new one (E7, REQ-5)", async ({
  page,
  startDaemon,
}) => {
  const { verified } = await observedVersionRange();
  const above = bumpPatch(verified);
  const daemon = await startDaemon({ stubClaudeVersion: FROM_VERSION });
  // The developer is looking at the dashboard: Claude Code events notify either way.
  const tab = await openNotifyTab(page, daemon, { focused: true });
  await expect(claudeVersionReadout(page)).toHaveText(
    new RegExp(`^claude ${FROM_VERSION.replace(/\./g, "\\.")}(\\s|$)`),
  );
  // The first version the daemon learns of is remembered without a notification.
  await expect.poll(() => readKv(daemon.dbPath, "notify.claudeCode")).toContain(FROM_VERSION);
  expect(await tab.notifications()).toEqual([]);

  await test.step("the installed Claude Code changing to a version Muster has verified produces one Claude Code updated naming both versions (E7, REQ-5)", async () => {
    await restartsWithVersion(
      page,
      daemon,
      tab,
      verified,
      ["Claude Code updated"],
      `${FROM_VERSION} → ${verified} · verified`,
    );
  });

  await test.step("the installed Claude Code changing to a version Muster has not verified says so in the notification (E7, REQ-5)", async () => {
    await restartsWithVersion(
      page,
      daemon,
      tab,
      above,
      ["Claude Code updated", "Claude Code updated"],
      `${verified} → ${above} · not verified by Muster yet`,
    );
  });
});
