import {
  expect,
  type Locator,
  type Page,
  type ScratchDaemon,
  settleFor,
  test,
} from "./helpers/fixtures";
import { expectedResetsText } from "./helpers/masthead";
import {
  allNotifications,
  allowButton,
  askPermission,
  closeTurn,
  deliveryRadio,
  dismissButtons,
  eventSwitch,
  failTurn,
  FIVE_HOURS,
  hooksApplied,
  inPageCard,
  type LiveSession,
  NotifyTab,
  notificationTitles,
  notifyMeSwitch,
  notifyRows,
  openNotificationsTab,
  openNotifyTab,
  permissionState,
  playSoundSwitch,
  postUsage,
  putNotificationPrefs,
  RESET_BASE,
  SECRET_PROMPT,
  SECRET_REPLY,
  SEVEN_DAYS,
  SessionRig,
  sendTestButton,
  settingsTab,
  testResult,
  thresholdSelect,
} from "./helpers/notifications";
import {
  rawNotification,
  rawPermissionRequest,
  rawPostToolUse,
  rawUserPromptSubmit,
} from "./helpers/payloads";
import { findSession, getState, mainheadHeading } from "./helpers/session";
import { openSettingsDialog, settingsCloseButton, settingsDialog } from "./helpers/theme";

// The notifications journeys (plan notifications). Fixture plan: every test asserts
// daemon-global state (prefs, usage, what the daemon remembers per session) or restarts the
// daemon, so each takes the per-test `daemon` fixture. The restart journeys with a session
// killed while the daemon is down, and the Claude Code version change, are in
// notifications-restart.spec.ts.
//
// Claude Code is faked by hook and status-line POSTs; the browser is faked at its
// notification boundary (helpers/notifications.ts): `window.Notification` is a recorder and
// the page's visibility, focus and permission are pinned, because a real tab cannot be made
// hidden or its permission changed from here. Everything past that boundary is real.
//
// Display properties (the Settings tabs and their layout, the Switch track colour, the card
// stripes, the Permission section's wording per state) are render tests in
// web/render/notifications.spec.ts.

// Not exercised here: the chime a card plays (`Play a sound`) is not observable without a hook
// into how the page makes the sound; the browser channel's `silent` flag is asserted instead.

async function expectNothingDelivered(page: Page, ...tabs: NotifyTab[]): Promise<void> {
  await settleFor(page, 1000);
  expect(await allNotifications(...tabs)).toEqual([]);
  await expect(dismissButtons(page)).toHaveCount(0);
}

// Launches a session through POST /api/sessions and binds it; the daemon's own state is the
// oracle for the name a notification will carry.
async function launchBound(
  rig: SessionRig,
  page: Page,
  daemon: ScratchDaemon,
  title: string,
): Promise<LiveSession> {
  const live = await rig.launch(title);
  expect(findSession(await getState(page, daemon), live.session.id).title).toBe(title);
  return live;
}

// What POST /api/notify/test answers for this tab (kb:anchor/notify.test): the daemon's own
// account of where a test notification went, the oracle for the Settings status line.
async function testAnswer(
  page: Page,
  daemon: ScratchDaemon,
  tab: NotifyTab,
): Promise<{ channel: string | null; reason: string | null }> {
  const res = await page.request.post(`${daemon.baseURL}/api/notify/test`, {
    data: { tab: tab.tabId() },
  });
  expect(res.status()).toBe(200);
  return (await res.json()) as { channel: string | null; reason: string | null };
}

async function closeSettings(page: Page): Promise<void> {
  await settingsCloseButton(settingsDialog(page)).click();
  await expect(settingsDialog(page)).toBeHidden();
}

test("a permission hook while the tab is visible but unfocused produces exactly one browser notification titled Waiting for permission naming the session (E1, REQ-1, REQ-20)", async ({
  page,
  request,
  daemon,
}) => {
  const tab = await openNotifyTab(page, daemon);
  const rig = new SessionRig(page, request, daemon);
  try {
    const a = await launchBound(rig, page, daemon, "notify-e1");
    await askPermission(page, a);
    // The second signal Claude Code sends for the same wait must not notify again.
    await a.feed.post(rawNotification(a.claudeId, "p-perm", "permission_prompt"));

    await expect.poll(async () => (await tab.notifications()).length).toBe(1);
    await hooksApplied(page, a);
    const delivered = await tab.notifications();
    expect(delivered).toHaveLength(1);
    expect(delivered[0]).toMatchObject({
      title: "Waiting for permission",
      body: "notify-e1",
      silent: false,
    });
    expect(JSON.stringify(delivered)).not.toContain(SECRET_PROMPT);
    expect(JSON.stringify(delivered)).not.toContain("Claude needs your permission");
    await expect(dismissButtons(page)).toHaveCount(0);
  } finally {
    await rig.cleanup();
  }
});

test("a permission hook while the tab is visible and focused produces nothing, and the same tab losing focus is notified of the next event (E2, REQ-9)", async ({
  page,
  request,
  daemon,
}) => {
  const tab = await openNotifyTab(page, daemon, { focused: true });
  const rig = new SessionRig(page, request, daemon);
  try {
    const a = await launchBound(rig, page, daemon, "notify-e2");
    await askPermission(page, a);
    await hooksApplied(page, a);
    await expectNothingDelivered(page, tab);

    // The control: the same pipeline delivers once the developer is no longer looking.
    await tab.setPresence({ focused: false });
    await tab.reportsPresence({ focused: false });
    await daemon.killTmuxWindow(a.session.tmuxTarget);
    await expect.poll(() => notificationTitles(tab)).toEqual(["Session ended"]);
  } finally {
    await rig.cleanup();
  }
});

test("a turn that closes produces Turn finished only once that event is switched on in Settings (REQ-2, REQ-7)", async ({
  page,
  request,
  daemon,
}) => {
  const tab = await openNotifyTab(page, daemon);
  const rig = new SessionRig(page, request, daemon);
  try {
    const a = await launchBound(rig, page, daemon, "notify-finish-a");
    const b = await launchBound(rig, page, daemon, "notify-finish-b");

    await closeTurn(page, a);
    await hooksApplied(page, a);
    await expectNothingDelivered(page, tab);

    const dialog = await openNotificationsTab(page);
    const finished = eventSwitch(dialog, "Turn finished");
    await expect(finished).not.toBeChecked();
    await finished.click();
    await expect(finished).toBeChecked();
    await closeSettings(page);

    await closeTurn(page, b);
    await expect.poll(async () => (await tab.notifications()).length).toBe(1);
    await hooksApplied(page, b);
    const delivered = await tab.notifications();
    expect(delivered).toHaveLength(1);
    expect(delivered[0]).toMatchObject({ title: "Turn finished", body: "notify-finish-b" });
    expect(JSON.stringify(delivered)).not.toContain(SECRET_REPLY);
  } finally {
    await rig.cleanup();
  }
});

test("a turn that ends in an API error produces Turn failed naming the session and the error token, never Claude's reply (REQ-2, REQ-20)", async ({
  page,
  request,
  daemon,
}) => {
  const tab = await openNotifyTab(page, daemon);
  const rig = new SessionRig(page, request, daemon);
  try {
    const a = await launchBound(rig, page, daemon, "notify-fail");
    await failTurn(page, a, { error: "server_error" });

    await expect.poll(async () => (await tab.notifications()).length).toBe(1);
    await hooksApplied(page, a);
    const delivered = await tab.notifications();
    expect(delivered).toHaveLength(1);
    expect(delivered[0]).toMatchObject({
      title: "Turn failed",
      body: "notify-fail · server_error",
    });
    expect(JSON.stringify(delivered)).not.toContain(SECRET_REPLY);
    expect(JSON.stringify(delivered)).not.toContain(SECRET_PROMPT);
  } finally {
    await rig.cleanup();
  }
});

test("killing one session's pane produces one Session ended naming it while the other live session is untouched (REQ-2)", async ({
  page,
  request,
  daemon,
}) => {
  const tab = await openNotifyTab(page, daemon);
  const rig = new SessionRig(page, request, daemon);
  try {
    const a = await launchBound(rig, page, daemon, "notify-end-a");
    const b = await launchBound(rig, page, daemon, "notify-end-b");

    await daemon.killTmuxWindow(a.session.tmuxTarget);
    await expect.poll(async () => (await tab.notifications()).length).toBe(1);
    await hooksApplied(page, a);

    const delivered = await tab.notifications();
    expect(delivered).toHaveLength(1);
    expect(delivered[0]).toMatchObject({ title: "Session ended", body: "notify-end-a" });
    expect(findSession(await getState(page, daemon), b.session.id).alive).toBe(true);
  } finally {
    await rig.cleanup();
  }
});

test("switching Waiting for permission off silences it while other events still notify, and switching it back on restores it (E3, REQ-7)", async ({
  page,
  request,
  daemon,
}) => {
  const tab = await openNotifyTab(page, daemon);
  const rig = new SessionRig(page, request, daemon);
  try {
    const a = await launchBound(rig, page, daemon, "notify-e3-a");
    const b = await launchBound(rig, page, daemon, "notify-e3-b");

    let dialog = await openNotificationsTab(page);
    const permission = eventSwitch(dialog, "Waiting for permission");
    await expect(permission).toBeChecked();
    await permission.click();
    await expect(permission).not.toBeChecked();
    await closeSettings(page);

    await askPermission(page, a);
    await hooksApplied(page, a);
    await expectNothingDelivered(page, tab);

    // The pipeline is alive: a different event, still on, is delivered.
    await failTurn(page, b);
    await expect.poll(() => notificationTitles(tab)).toEqual(["Turn failed"]);

    dialog = await openNotificationsTab(page);
    await eventSwitch(dialog, "Waiting for permission").click();
    await expect(eventSwitch(dialog, "Waiting for permission")).toBeChecked();
    await closeSettings(page);

    await askPermission(page, b, { promptId: "p-again" });
    await expect
      .poll(() => notificationTitles(tab))
      .toEqual(["Turn failed", "Waiting for permission"]);
    const delivered = await tab.notifications();
    expect(delivered[1]?.body).toBe("notify-e3-b");
  } finally {
    await rig.cleanup();
  }
});

test("with Notify me off no event notifies on the browser or in page, and switching it back on restores delivery (E4, REQ-7)", async ({
  page,
  request,
  daemon,
}) => {
  const tab = await openNotifyTab(page, daemon);
  const rig = new SessionRig(page, request, daemon);
  try {
    const a = await launchBound(rig, page, daemon, "notify-e4-a");
    const b = await launchBound(rig, page, daemon, "notify-e4-b");

    let dialog = await openNotificationsTab(page);
    const notifyMe = notifyMeSwitch(dialog);
    await expect(notifyMe).toBeChecked();
    await notifyMe.click();
    await expect(notifyMe).not.toBeChecked();
    await closeSettings(page);

    // Auto with a browser that allows notifications resolves to the browser.
    await askPermission(page, a);
    await failTurn(page, b);
    await postUsage(daemon, a, { fiveHourPct: 85, fiveHourResetsAt: RESET_BASE });
    await hooksApplied(page, a);
    await expectNothingDelivered(page, tab);

    // And with In page chosen the in-page channel stays silent too.
    dialog = await openNotificationsTab(page);
    await deliveryRadio(dialog, "In page").click();
    await expect(deliveryRadio(dialog, "In page")).toBeChecked();
    await closeSettings(page);
    await failTurn(page, a, { promptId: "p-fail-again" });
    await hooksApplied(page, a);
    await expectNothingDelivered(page, tab);

    dialog = await openNotificationsTab(page);
    await notifyMeSwitch(dialog).click();
    await expect(notifyMeSwitch(dialog)).toBeChecked();
    await closeSettings(page);

    await askPermission(page, b, { promptId: "p-after-on" });
    await expect(inPageCard(page, /Waiting for permission/)).toBeVisible();
    await expect(inPageCard(page, /Waiting for permission/)).toContainText("notify-e4-b");
    expect(await tab.notifications()).toEqual([]);
  } finally {
    await rig.cleanup();
  }
});

test("a notification setting changed in one window shows in a second open window and survives a daemon restart (E5, REQ-8)", async ({
  page,
  context,
  daemon,
}) => {
  await page.goto(daemon.dashboardUrl);
  const second = await context.newPage();
  await second.goto(daemon.dashboardUrl);

  const first = await openNotificationsTab(page);
  const other = await openNotificationsTab(second);

  await eventSwitch(first, "Turn finished").click();
  await deliveryRadio(first, "In page").click();
  await playSoundSwitch(first).click();
  await thresholdSelect(first, "Weekly").focus();
  await page.keyboard.type("95");

  // The second window moves only from the prefs echo.
  await expect(eventSwitch(other, "Turn finished")).toBeChecked();
  await expect(deliveryRadio(other, "In page")).toBeChecked();
  await expect(playSoundSwitch(other)).not.toBeChecked();
  await expect(thresholdSelect(other, "Weekly").locator("option:checked")).toHaveText("95%");
  // An untouched control did not move.
  await expect(eventSwitch(other, "Turn failed")).toBeChecked();
  await expect(thresholdSelect(other, "5-hour").locator("option:checked")).toHaveText("80%");

  await daemon.restart();
  await page.reload();
  const reopened = await openNotificationsTab(page);
  await expect(eventSwitch(reopened, "Turn finished")).toBeChecked();
  await expect(deliveryRadio(reopened, "In page")).toBeChecked();
  await expect(playSoundSwitch(reopened)).not.toBeChecked();
  await expect(thresholdSelect(reopened, "Weekly").locator("option:checked")).toHaveText("95%");
  await expect(notifyMeSwitch(reopened)).toBeChecked();
});

test("5-hour usage passing 80% produces one notification with its reset, a higher post in the same window produces none, and clicking it leaves the focused session alone (E6, REQ-3, REQ-6, REQ-9)", async ({
  page,
  request,
  daemon,
}) => {
  // The tab is visible and focused: usage events notify regardless.
  const tab = await openNotifyTab(page, daemon, { focused: true });
  const rig = new SessionRig(page, request, daemon);
  try {
    const a = await launchBound(rig, page, daemon, "notify-e6-a");
    await launchBound(rig, page, daemon, "notify-e6-b");
    await expect(mainheadHeading(page)).toContainText("notify-e6-a");

    await postUsage(daemon, a, { fiveHourPct: 81, fiveHourResetsAt: RESET_BASE });
    await expect.poll(async () => (await tab.notifications()).length).toBe(1);
    const reset = (await expectedResetsText(page, new Date(RESET_BASE * 1000))).replace(
      /^\(|\)$/g,
      "",
    );
    const [delivered] = await tab.notifications();
    expect(delivered).toMatchObject({
      title: "5-hour usage at 80%",
      body: `Resets at ${reset}`,
    });

    await postUsage(daemon, a, { fiveHourPct: 95, fiveHourResetsAt: RESET_BASE });
    await hooksApplied(page, a);
    expect(await notificationTitles(tab)).toEqual(["5-hour usage at 80%"]);

    const focusBefore = await tab.focusCalls();
    await tab.clickNotification(0);
    await expect.poll(() => tab.focusCalls()).toBeGreaterThan(focusBefore);
    await expect(mainheadHeading(page)).toContainText("notify-e6-a");
  } finally {
    await rig.cleanup();
  }
});

test("weekly usage passing 90% produces one notification, and a raised threshold reached later in the same window notifies again (REQ-3)", async ({
  page,
  request,
  daemon,
}) => {
  const tab = await openNotifyTab(page, daemon);
  const rig = new SessionRig(page, request, daemon);
  try {
    const a = await launchBound(rig, page, daemon, "notify-weekly");

    await postUsage(daemon, a, { sevenDayPct: 91, sevenDayResetsAt: RESET_BASE });
    await expect.poll(() => notificationTitles(tab)).toEqual(["Weekly usage at 90%"]);
    await hooksApplied(page, a);
    expect(await notificationTitles(tab)).toEqual(["Weekly usage at 90%"]);

    await putNotificationPrefs(page, daemon, { sevenDayAt: 95 });
    await postUsage(daemon, a, { sevenDayPct: 96, sevenDayResetsAt: RESET_BASE });
    await expect
      .poll(() => notificationTitles(tab))
      .toEqual(["Weekly usage at 90%", "Weekly usage at 95%"]);
  } finally {
    await rig.cleanup();
  }
});

test("a window that reached 100% notifies once when it resets, and a window that never did does not (REQ-4)", async ({
  page,
  request,
  daemon,
}) => {
  const tab = await openNotifyTab(page, daemon);
  const rig = new SessionRig(page, request, daemon);
  try {
    const a = await launchBound(rig, page, daemon, "notify-reset");
    await putNotificationPrefs(page, daemon, {
      fiveHourAt: 100,
      events: { limitReset: true },
    });

    await postUsage(daemon, a, {
      fiveHourPct: 100,
      fiveHourResetsAt: RESET_BASE,
      sevenDayPct: 60,
      sevenDayResetsAt: RESET_BASE,
    });
    await expect.poll(() => notificationTitles(tab)).toEqual(["5-hour usage at 100%"]);

    // Both windows roll over; only the one that was full says so.
    await postUsage(daemon, a, {
      fiveHourPct: 3,
      fiveHourResetsAt: RESET_BASE + FIVE_HOURS,
      sevenDayPct: 10,
      sevenDayResetsAt: RESET_BASE + SEVEN_DAYS,
    });
    await expect
      .poll(() => notificationTitles(tab))
      .toEqual(["5-hour usage at 100%", "5-hour limit reset"]);
    await hooksApplied(page, a);
    const delivered = await tab.notifications();
    expect(delivered).toHaveLength(2);
    expect(delivered[1]?.body).toBe("Sessions can run again");
  } finally {
    await rig.cleanup();
  }
});

test("clicking a session's browser notification brings that session forward and closes the notification (E8, REQ-6)", async ({
  page,
  request,
  daemon,
}) => {
  const tab = await openNotifyTab(page, daemon);
  const rig = new SessionRig(page, request, daemon);
  try {
    await launchBound(rig, page, daemon, "notify-e8-a");
    const b = await launchBound(rig, page, daemon, "notify-e8-b");
    // The first-launched session is the one Focus shows.
    await expect(mainheadHeading(page)).toContainText("notify-e8-a");

    await askPermission(page, b);
    await expect.poll(async () => (await tab.notifications()).length).toBe(1);
    expect((await tab.notifications())[0]).toMatchObject({ body: "notify-e8-b", closed: false });

    const focusBefore = await tab.focusCalls();
    await tab.clickNotification(0);
    await expect(mainheadHeading(page)).toContainText("notify-e8-b");
    await expect.poll(() => tab.focusCalls()).toBeGreaterThan(focusBefore);
    expect((await tab.notifications())[0]?.closed).toBe(true);
  } finally {
    await rig.cleanup();
  }
});

test("an in-page card shows for a session event, clicking its body brings the session forward and removes it, and its dismiss button removes it alone (REQ-6, REQ-11)", async ({
  page,
  request,
  daemon,
}) => {
  const tab = await openNotifyTab(page, daemon);
  const rig = new SessionRig(page, request, daemon);
  try {
    const a = await launchBound(rig, page, daemon, "notify-card-a");
    const b = await launchBound(rig, page, daemon, "notify-card-b");
    await putNotificationPrefs(page, daemon, { channel: "inpage" });
    await expect(mainheadHeading(page)).toContainText("notify-card-a");

    await askPermission(page, b);
    const card = inPageCard(page, /Waiting for permission/);
    await expect(card).toBeVisible();
    await expect(card).toContainText("notify-card-b");
    expect(await tab.notifications()).toEqual([]);

    await card.click();
    await expect(mainheadHeading(page)).toContainText("notify-card-b");
    await expect(card).toHaveCount(0);

    await failTurn(page, a);
    const failed = inPageCard(page, /Turn failed/);
    await expect(failed).toBeVisible();
    await expect(failed).toContainText("notify-card-a · server_error");
    await dismissButtons(page).click();
    await expect(failed).toHaveCount(0);
    // Dismissing brings nothing forward: Focus is still on the session clicked above.
    await expect(mainheadHeading(page)).toContainText("notify-card-b");
  } finally {
    await rig.cleanup();
  }
});

test("with In page chosen and the tab hidden the cards wait and the title counts them, then they show and clear once the tab is visible (E9, REQ-19)", async ({
  page,
  request,
  daemon,
}) => {
  // The 8 s card clock is the dashboard's own: the page clock runs it forward.
  await page.clock.install();
  const tab = await openNotifyTab(page, daemon, { visible: false, focused: false });
  const rig = new SessionRig(page, request, daemon);
  try {
    const a = await launchBound(rig, page, daemon, "notify-e9-a");
    const b = await launchBound(rig, page, daemon, "notify-e9-b");
    await putNotificationPrefs(page, daemon, { channel: "inpage" });

    await askPermission(page, b);
    await expect(page).toHaveTitle(/^\(1\) /);
    await failTurn(page, a);
    await expect(page).toHaveTitle(/^\(2\) /);
    expect(await tab.notifications()).toEqual([]);

    await tab.setPresence({ visible: true });
    await tab.reportsPresence({ visible: true });
    await expect(page).toHaveTitle(/^(?!\(\d+\) )/);
    await expect(inPageCard(page, /Waiting for permission/)).toBeVisible();
    await expect(inPageCard(page, /Turn failed/)).toBeVisible();

    // The cards clear on their own 8 s after the developer can see them.
    await page.clock.runFor(8500);
    await expect(dismissButtons(page)).toHaveCount(0);
  } finally {
    await rig.cleanup();
  }
});

test("with two dashboard tabs open one hook produces exactly one notification across both (E10, REQ-10)", async ({
  page,
  context,
  request,
  daemon,
}) => {
  const first = await openNotifyTab(page, daemon);
  const secondPage = await context.newPage();
  const second = await openNotifyTab(secondPage, daemon);
  const rig = new SessionRig(page, request, daemon);
  try {
    const a = await launchBound(rig, page, daemon, "notify-e10");
    await askPermission(page, a);
    await expect.poll(async () => (await allNotifications(first, second)).length).toBe(1);
    await hooksApplied(page, a);

    const delivered = await allNotifications(first, second);
    expect(delivered).toHaveLength(1);
    expect(delivered[0]).toMatchObject({ title: "Waiting for permission", body: "notify-e10" });
    await expect(dismissButtons(page)).toHaveCount(0);
    await expect(dismissButtons(secondPage)).toHaveCount(0);
  } finally {
    await rig.cleanup();
  }
});

test("Auto delivers through the tab whose browser has allowed notifications even when another tab connected later (REQ-11)", async ({
  page,
  context,
  request,
  daemon,
}) => {
  const allowed = await openNotifyTab(page, daemon, { permission: "granted" });
  const notAsked = await openNotifyTab(await context.newPage(), daemon, { permission: "default" });
  const rig = new SessionRig(page, request, daemon);
  try {
    const a = await launchBound(rig, page, daemon, "notify-auto");
    await askPermission(page, a);
    await expect.poll(async () => (await allowed.notifications()).length).toBe(1);
    await hooksApplied(page, a);

    expect(await notificationTitles(allowed)).toEqual(["Waiting for permission"]);
    expect(await notAsked.notifications()).toEqual([]);
    await expect(dismissButtons(notAsked.page)).toHaveCount(0);
  } finally {
    await rig.cleanup();
  }
});

test("with the browser's permission denied and Auto chosen the hook produces an in-page card and no browser notification (E12, REQ-11)", async ({
  page,
  request,
  daemon,
}) => {
  const tab = await openNotifyTab(page, daemon, { permission: "denied" });
  const rig = new SessionRig(page, request, daemon);
  try {
    const a = await launchBound(rig, page, daemon, "notify-e12");
    await askPermission(page, a);
    const card = inPageCard(page, /Waiting for permission/);
    await expect(card).toBeVisible();
    await expect(card).toContainText("notify-e12");
    await hooksApplied(page, a);
    expect(await tab.notifications()).toEqual([]);
    await expect(dismissButtons(page)).toHaveCount(1);
  } finally {
    await rig.cleanup();
  }
});

test("Send test notification delivers through the browser while the developer is looking and reports why nothing was sent with Notify me off (E13, REQ-12)", async ({
  page,
  daemon,
}) => {
  const tab = await openNotifyTab(page, daemon, { focused: true });
  const dialog = await openNotificationsTab(page);

  await sendTestButton(dialog).click();
  await expect(testResult(dialog)).toHaveText("Sent through the browser");
  expect(await tab.notifications()).toMatchObject([
    { title: "Test notification", body: "Muster notifications are working" },
  ]);

  // The daemon's own answer agrees with what the dialog said (this sends a second one).
  expect(await testAnswer(page, daemon, tab)).toEqual({ channel: "browser", reason: null });
  await expect.poll(async () => (await tab.notifications()).length).toBe(2);

  await notifyMeSwitch(dialog).click();
  await expect(notifyMeSwitch(dialog)).not.toBeChecked();
  await sendTestButton(dialog).click();
  await expect(testResult(dialog)).toHaveText("Not sent — notifications are off");
  expect(await testAnswer(page, daemon, tab)).toEqual({ channel: null, reason: "off" });
  await settleFor(page, 1000);
  expect(await tab.notifications()).toHaveLength(2);
});

test("Send test notification with the browser not yet allowed reports it for Browser and shows a card for In page (E13, REQ-12)", async ({
  page,
  daemon,
}) => {
  const tab = await openNotifyTab(page, daemon, {
    focused: true,
    permission: "default",
    requestResult: "default",
  });
  const dialog = await openNotificationsTab(page);

  await deliveryRadio(dialog, "Browser").click();
  await expect(deliveryRadio(dialog, "Browser")).toBeChecked();
  await sendTestButton(dialog).click();
  await expect(testResult(dialog)).toHaveText(
    "Not sent — the browser has not allowed notifications",
  );
  expect(await testAnswer(page, daemon, tab)).toEqual({
    channel: null,
    reason: "browser-not-allowed",
  });
  expect(await tab.notifications()).toEqual([]);

  await deliveryRadio(dialog, "In page").click();
  await expect(deliveryRadio(dialog, "In page")).toBeChecked();
  await sendTestButton(dialog).click();
  await expect(testResult(dialog)).toHaveText("Shown in page");
  const card = inPageCard(page, /Test notification/);
  await expect(card).toBeVisible();
  await expect(card).toContainText("Muster notifications are working");
  expect(await testAnswer(page, daemon, tab)).toEqual({ channel: "inpage", reason: null });
  await expect(dismissButtons(page)).toHaveCount(2);
  expect(await tab.notifications()).toEqual([]);
});

test("cards raised while Settings is open outlast their 8 s until Settings closes and then clear about 8 s later (REQ-19, REQ-12)", async ({
  page,
  request,
  daemon,
}) => {
  // The 8 s card clock is the dashboard's own: the page clock runs it, so no real wait.
  await page.clock.install();
  await openNotifyTab(page, daemon, { focused: false });
  const rig = new SessionRig(page, request, daemon);
  try {
    const a = await launchBound(rig, page, daemon, "notify-modal-hold");
    const dialog = await openNotificationsTab(page);

    // Two cards raised from under a modal dialog: Send test from the dialog itself, and a
    // permission hook from the session.
    await deliveryRadio(dialog, "In page").click();
    await expect(deliveryRadio(dialog, "In page")).toBeChecked();
    await sendTestButton(dialog).click();
    await expect(testResult(dialog)).toHaveText("Shown in page");
    await askPermission(page, a);
    await expect(inPageCard(page, /Test notification/)).toBeVisible();
    await expect(inPageCard(page, /Waiting for permission/)).toBeVisible();
    await expect(dismissButtons(page)).toHaveCount(2);

    // The developer cannot see the cards behind the modal, so their 8 s clock is held. Run the
    // page clock past 8 s: both must still be there.
    await page.clock.runFor(9500);
    await expect(settingsDialog(page)).toBeVisible();
    await expect(dismissButtons(page)).toHaveCount(2);

    // Closing Settings starts the clock from zero: nothing is swept the moment the modal goes,
    // and both are gone once 8 s have run after Close.
    await closeSettings(page);
    await expect(dismissButtons(page)).toHaveCount(2);
    await page.clock.runFor(2000);
    await expect(dismissButtons(page)).toHaveCount(2);
    await page.clock.runFor(7000);
    await expect(dismissButtons(page)).toHaveCount(0);
  } finally {
    await rig.cleanup();
  }
});

test("a card already showing when Settings opens keeps about 8 s after Settings closes instead of clearing on close (REQ-19, REQ-12)", async ({
  page,
  request,
  daemon,
}) => {
  // The 8 s card clock is the dashboard's own: the page clock runs it, so no real wait.
  await page.clock.install();
  await openNotifyTab(page, daemon, { focused: false });
  const rig = new SessionRig(page, request, daemon);
  try {
    const a = await launchBound(rig, page, daemon, "notify-modal-showing");
    await putNotificationPrefs(page, daemon, { channel: "inpage" });

    // The card is raised by the daemon from a permission hook while the tab is visible and no
    // modal is open, so the developer sees it at once.
    await askPermission(page, a);
    const card = inPageCard(page, /Waiting for permission/);
    await expect(card).toBeVisible();
    await expect(card).toContainText("notify-modal-showing");

    // Let it count for a few seconds, then open Settings over it and run the clock past the
    // card's original 8 s: the card stays drawn throughout.
    await page.clock.runFor(3000);
    await openNotificationsTab(page);
    await page.clock.runFor(7000);
    await expect(settingsDialog(page)).toBeVisible();
    await expect(card).toHaveCount(1);

    // Closing Settings gives the card its full 8 s from the moment it can be seen again: it is
    // not swept by the first render pass after Close, and is still there well into that 8 s.
    await closeSettings(page);
    await expect(card).toBeVisible();
    await page.clock.runFor(5000);
    await expect(card).toBeVisible();
    // Gone about 8 s after Close (one render pass of slack); the wait is shortened from the 15 s
    // default because natural clock flow would otherwise let a card that lingers far past its
    // 8 s age out during the retry.
    await page.clock.runFor(4000);
    await expect(card).toHaveCount(0, { timeout: 1000 });
  } finally {
    await rig.cleanup();
  }
});

test("allowing notifications from Settings switches Auto from an in-page card to a browser notification (REQ-11, REQ-18)", async ({
  page,
  request,
  daemon,
}) => {
  const tab = await openNotifyTab(page, daemon, {
    permission: "default",
    requestResult: "granted",
  });
  const rig = new SessionRig(page, request, daemon);
  try {
    const a = await launchBound(rig, page, daemon, "notify-allow-a");
    const b = await launchBound(rig, page, daemon, "notify-allow-b");

    await askPermission(page, a);
    await expect(inPageCard(page, /Waiting for permission/)).toBeVisible();
    expect(await tab.notifications()).toEqual([]);

    const dialog = await openNotificationsTab(page);
    await expect(permissionState(dialog)).toHaveText("Not asked yet");
    await allowButton(dialog).click();
    await expect(permissionState(dialog)).toHaveText("Allowed");
    await expect(allowButton(dialog)).toHaveCount(0);
    await tab.reportsPresence({ permission: "granted" });
    await closeSettings(page);

    await failTurn(page, b);
    await expect.poll(() => notificationTitles(tab)).toEqual(["Turn failed"]);
  } finally {
    await rig.cleanup();
  }
});

test("an event with no open tab waits and is delivered to a tab that opens within ten seconds (REQ-22)", async ({
  page,
  context,
  request,
  daemon,
}) => {
  const first = await openNotifyTab(page, daemon);
  const rig = new SessionRig(page, request, daemon);
  try {
    const a = await launchBound(rig, page, daemon, "notify-held");
    await a.feed.post(rawUserPromptSubmit(a.claudeId, { promptId: "p-held" }));
    const tabId = first.tabId();
    await page.close();
    // The daemon forgets a tab when its socket closes: it no longer knows this id.
    await expect
      .poll(async () => {
        const res = await context.request.post(`${daemon.baseURL}/api/notify/test`, {
          data: { tab: tabId },
        });
        return res.status();
      })
      .toBe(404);

    await a.feed.post(rawPermissionRequest(a.claudeId, "p-held"));
    const next = await openNotifyTab(await context.newPage(), daemon);
    await expect.poll(() => notificationTitles(next)).toEqual(["Waiting for permission"]);
    expect((await next.notifications())[0]?.body).toBe("notify-held");
  } finally {
    await rig.cleanup();
  }
});

test("the same event re-entered within five seconds notifies once and again after five seconds (REQ-21)", async ({
  page,
  request,
  daemon,
}) => {
  const tab = await openNotifyTab(page, daemon);
  const rig = new SessionRig(page, request, daemon);
  try {
    const a = await launchBound(rig, page, daemon, "notify-flap");
    await askPermission(page, a);
    await expect.poll(() => notificationTitles(tab)).toEqual(["Waiting for permission"]);

    // permission, working, permission again inside the window.
    await a.feed.post(rawPostToolUse(a.claudeId, { promptId: "p-perm" }));
    await a.feed.post(rawPermissionRequest(a.claudeId, "p-perm"));
    await hooksApplied(page, a);
    expect(await notificationTitles(tab)).toEqual(["Waiting for permission"]);

    // The five seconds run from the last event recorded for the session (whole-second stamps),
    // so hold past them before the same event comes round again.
    await settleFor(page, 6500);
    await a.feed.post(rawPostToolUse(a.claudeId, { promptId: "p-perm" }));
    await a.feed.post(rawPermissionRequest(a.claudeId, "p-perm"));
    await expect
      .poll(() => notificationTitles(tab))
      .toEqual(["Waiting for permission", "Waiting for permission"]);
  } finally {
    await rig.cleanup();
  }
});

test("the daemon remembers one notification row per session, replaced by each new event and deleted with the session (REQ-14)", async ({
  page,
  request,
  daemon,
}) => {
  await openNotifyTab(page, daemon);
  const rig = new SessionRig(page, request, daemon);
  try {
    const a = await launchBound(rig, page, daemon, "notify-rows-a");
    const b = await launchBound(rig, page, daemon, "notify-rows-b");

    // Hooks that notify nothing write nothing.
    await a.feed.post(rawPostToolUse(a.claudeId, { promptId: "p-quiet" }));
    await hooksApplied(page, a);
    expect(await notifyRows(daemon.dbPath)).toEqual([]);

    await askPermission(page, a);
    await expect
      .poll(() => notifyRows(daemon.dbPath))
      .toEqual([{ session_id: a.session.id, event: "permission" }]);

    await failTurn(page, a);
    await askPermission(page, b);
    await expect
      .poll(() => notifyRows(daemon.dbPath))
      .toEqual([
        { session_id: a.session.id, event: "turnFailed" },
        { session_id: b.session.id, event: "permission" },
      ]);

    const removed = await page.request.delete(`${daemon.baseURL}/api/sessions/${a.session.id}`);
    expect(removed.status()).toBe(204);
    await expect
      .poll(() => notifyRows(daemon.dbPath))
      .toEqual([{ session_id: b.session.id, event: "permission" }]);
    await settleFor(page, 1000);
    expect(await notifyRows(daemon.dbPath)).toEqual([
      { session_id: b.session.id, event: "permission" },
    ]);
  } finally {
    await rig.cleanup();
  }
});

// Every focusable control in the Notifications tab keeps focus, and its very node, through a
// real key press and a render tick (the prefs echo re-renders the dialog). A node is tagged
// with a property that a replacement node would not carry. The page clock is installed, so the
// 1 s render tick is run rather than waited for; a press that changes a pref first waits for
// the daemon's `prefs` echo to arrive, the re-render that would replace the node.
let tagSeq = 0;
let prefsEchoes = 0;

function countPrefsEchoes(page: Page): void {
  page.on("websocket", (ws) => {
    ws.on("framereceived", ({ payload }) => {
      if (typeof payload !== "string") return;
      try {
        if ((JSON.parse(payload) as { type?: string }).type === "prefs") prefsEchoes += 1;
      } catch {
        // not a JSON frame
      }
    });
  });
}

async function pressKeepsFocus(
  page: Page,
  control: Locator,
  press: (() => Promise<void>) | string,
  { target = control, echo = true }: { target?: Locator; echo?: boolean } = {},
): Promise<void> {
  tagSeq += 1;
  const tag = `focus-tag-${tagSeq}`;
  await control.focus();
  await target.evaluate((el, t) => {
    (el as unknown as { e2eTag: string }).e2eTag = t;
  }, tag);
  const echoesBefore = prefsEchoes;
  if (typeof press === "string") await page.keyboard.press(press);
  else await press();
  if (echo) await expect.poll(() => prefsEchoes).toBeGreaterThan(echoesBefore);
  await page.clock.runFor(1100);
  await expect(target).toBeFocused();
  expect(
    await page.evaluate(
      () => (document.activeElement as unknown as { e2eTag?: string } | null)?.e2eTag ?? null,
    ),
  ).toBe(tag);
}

test("every Notifications control keeps focus and its own node through a real key press and a render tick (focus identity)", async ({
  page,
  daemon,
}) => {
  await page.clock.install();
  countPrefsEchoes(page);
  await openNotifyTab(page, daemon, { permission: "default", requestResult: "default" });
  const dialog = await openSettingsDialog(page);

  await pressKeepsFocus(page, settingsTab(dialog, "Notifications"), "Enter", { echo: false });
  await expect(settingsTab(dialog, "Notifications")).toHaveAttribute("aria-selected", "true");

  // A radio group: the arrow moves the choice and focus to the next radio.
  await pressKeepsFocus(page, deliveryRadio(dialog, "Auto"), "ArrowRight", {
    target: deliveryRadio(dialog, "Browser"),
  });
  await expect(deliveryRadio(dialog, "Browser")).toBeChecked();
  await pressKeepsFocus(page, deliveryRadio(dialog, "Browser"), "ArrowRight", {
    target: deliveryRadio(dialog, "In page"),
  });
  await expect(deliveryRadio(dialog, "In page")).toBeChecked();

  await pressKeepsFocus(page, playSoundSwitch(dialog), "Space");
  await expect(playSoundSwitch(dialog)).not.toBeChecked();

  // Native <select> type-ahead concatenates keys typed within about a second.
  await pressKeepsFocus(page, thresholdSelect(dialog, "5-hour"), () => page.keyboard.type("95"));
  await expect(thresholdSelect(dialog, "5-hour").locator("option:checked")).toHaveText("95%");
  await pressKeepsFocus(page, thresholdSelect(dialog, "Weekly"), () => page.keyboard.type("95"));
  await expect(thresholdSelect(dialog, "Weekly").locator("option:checked")).toHaveText("95%");

  for (const name of [
    "Waiting for permission",
    "Turn finished",
    "Turn failed",
    "Session ended",
    "5-hour usage passes",
    "Weekly usage passes",
    "Usage limit resets",
    "Claude Code is updated",
  ] as const) {
    const control = eventSwitch(dialog, name);
    const before = await control.isChecked();
    await pressKeepsFocus(page, control, "Space");
    await expect(control).toBeChecked({ checked: !before });
  }

  await pressKeepsFocus(page, allowButton(dialog), "Enter", { echo: false });
  await expect(permissionState(dialog)).toHaveText("Not asked yet");

  await pressKeepsFocus(page, sendTestButton(dialog), "Enter", { echo: false });
  await expect(testResult(dialog)).toBeVisible();

  await pressKeepsFocus(page, notifyMeSwitch(dialog), "Space");
  await expect(notifyMeSwitch(dialog)).not.toBeChecked();

  // The daemon holds what the keys changed: every control above moved through the prefs echo,
  // so the stored object must agree with the final state of the dialog.
  const res = await page.request.get(`${daemon.baseURL}/api/state`);
  const state = (await res.json()) as { prefs: { notifications: Record<string, unknown> } };
  expect(state.prefs.notifications).toEqual({
    enabled: false,
    channel: "inpage",
    sound: false,
    fiveHourAt: 95,
    sevenDayAt: 95,
    events: {
      permission: false,
      turnFinished: true,
      turnFailed: false,
      sessionEnded: false,
      fiveHour: false,
      sevenDay: false,
      limitReset: true,
      claudeUpdated: false,
    },
  });
});
