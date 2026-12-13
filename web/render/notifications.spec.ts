// notifications — the display properties of the Notifications feature (plan notifications): the
// Settings dialog's two tabs, the Notifications panel's controls, layout and switch tokens for
// the recorded prefs states, and the in-page card for a `notify` frame. Journeys (a hook
// producing a notification, a click bringing a session forward, persistence across a restart)
// stay in web/e2e/notifications*.spec.ts.
import { type Box, boxOf } from "./helpers/geometry";
import { expect, type Locator, type Page, settleFor, test } from "./helpers/harness";
import {
  NOTIFY_EVENT_LABELS,
  notifyAllowButton,
  notifyCardBody,
  notifyChannelRadio,
  notifyDismiss,
  notifyFrame,
  notifyPermissionState,
  notifyStack,
  notifySwitch,
  notifyTestButton,
  notifyThreshold,
  settingsPanel,
  settingsTab,
  settingsTabList,
} from "./helpers/notifications";
import { effortStrip, focusSession, sessionCard } from "./helpers/focus";
import { cardMenu, openCardMenu } from "./helpers/rail";
import { tokenColor } from "./helpers/style";
import { openSettingsDialog, themeLegend } from "./helpers/theme";

async function openNotificationsTab(page: Page): Promise<Locator> {
  const dialog = await openSettingsDialog(page);
  await settingsTab(dialog, "Notifications").click();
  await expect(settingsTab(dialog, "Notifications")).toHaveAttribute("aria-selected", "true");
  return dialog;
}

async function columnBoxes(dialog: Locator) {
  const cols = settingsPanel(dialog, "Notifications").locator(".notify-col");
  await expect(cols).toHaveCount(2);
  const a = await cols.nth(0).boundingBox();
  const b = await cols.nth(1).boundingBox();
  if (!a || !b) throw new Error("a notify column has no box");
  return { a, b };
}

async function noHorizontalScroll(loc: Locator): Promise<boolean> {
  return await loc.evaluate((el) => el.scrollWidth <= el.clientWidth);
}

test("Settings opens on General with Theme, Rail card shows and Updates, and a tab row of two (R1, REQ-15)", async ({
  page,
  dashboard,
}) => {
  await dashboard.open("notifications");
  const dialog = await openSettingsDialog(page);
  await expect(settingsTabList(dialog)).toBeVisible();
  await expect(dialog.getByRole("tab")).toHaveText(["General", "Notifications"]);
  await expect(settingsTab(dialog, "General")).toHaveAttribute("aria-selected", "true");
  await expect(settingsTab(dialog, "Notifications")).toHaveAttribute("aria-selected", "false");

  await expect(settingsPanel(dialog, "General")).toBeVisible();
  await expect(themeLegend(dialog)).toBeVisible();
  await expect(dialog.getByText("Rail card shows")).toBeVisible();
  await expect(dialog.getByText("Updates", { exact: true })).toBeVisible();
  await expect(settingsPanel(dialog, "Notifications")).toBeHidden();
});

test("the dialog reopens on the tab last used in this browser (REQ-15)", async ({
  page,
  dashboard,
}) => {
  await dashboard.open("notifications");
  let dialog = await openNotificationsTab(page);
  await dialog.getByRole("button", { name: "Close" }).click();
  await expect(dialog).toBeHidden();

  dialog = await openSettingsDialog(page);
  await expect(settingsTab(dialog, "Notifications")).toHaveAttribute("aria-selected", "true");
  await expect(settingsPanel(dialog, "Notifications")).toBeVisible();
  await expect(settingsPanel(dialog, "General")).toBeHidden();

  await settingsTab(dialog, "General").click();
  await expect(settingsPanel(dialog, "General")).toBeVisible();

  // Reopening selects the stored tab without writing it back.
  await dialog.getByRole("button", { name: "Close" }).click();
  await expect(dialog).toBeHidden();
  await page.evaluate(() => {
    const w = window as unknown as { __tabWrites: string[] };
    w.__tabWrites = [];
    const orig = Storage.prototype.setItem;
    Storage.prototype.setItem = function (k: string, v: string) {
      if (k === "muster.settingsTab") w.__tabWrites.push(v);
      return orig.call(this, k, v);
    };
  });
  dialog = await openSettingsDialog(page);
  await expect(settingsTab(dialog, "General")).toHaveAttribute("aria-selected", "true");
  await settleFor(page, 500);
  expect(
    await page.evaluate(() => (window as unknown as { __tabWrites: string[] }).__tabWrites),
  ).toEqual([]);
});

test("the Notifications tab shows every control of the table, two columns at 1440 and one at 800, no horizontal scroll (R2, REQ-16)", async ({
  page,
  dashboard,
}) => {
  await dashboard.open("notifications");
  await page.setViewportSize({ width: 1440, height: 900 });
  const dialog = await openNotificationsTab(page);
  const panel = settingsPanel(dialog, "Notifications");

  await expect(notifySwitch(dialog, "Notify me")).toBeVisible();
  await expect(notifySwitch(dialog, "Play a sound")).toBeVisible();
  await expect(dialog.getByRole("radio")).toHaveCount(3);
  for (const name of ["Auto", "Browser", "In page"] as const) {
    await expect(notifyChannelRadio(dialog, name)).toBeVisible();
  }
  for (const label of NOTIFY_EVENT_LABELS) {
    await expect(notifySwitch(dialog, label)).toBeVisible();
  }
  await expect(notifyThreshold(dialog, "5-hour")).toBeVisible();
  await expect(notifyThreshold(dialog, "Weekly")).toBeVisible();
  await expect(notifyTestButton(dialog)).toBeVisible();
  await expect(notifyPermissionState(dialog)).toBeVisible();

  const wide = await columnBoxes(dialog);
  expect(wide.b.x).toBeGreaterThan(wide.a.x + wide.a.width - 1);
  expect(Math.abs(wide.a.y - wide.b.y)).toBeLessThan(2);
  expect(await noHorizontalScroll(panel)).toBe(true);

  await page.setViewportSize({ width: 800, height: 900 });
  const narrow = await columnBoxes(dialog);
  expect(narrow.b.y).toBeGreaterThan(narrow.a.y + narrow.a.height - 1);
  expect(Math.abs(narrow.a.x - narrow.b.x)).toBeLessThan(2);
  expect(await noHorizontalScroll(panel)).toBe(true);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(
    true,
  );
});

test("every control stays inside the dialog with no horizontal scroll across the viewport range (R2, REQ-16)", async ({
  page,
  dashboard,
}) => {
  await dashboard.open("notifications");
  const dialog = await openNotificationsTab(page);
  const panel = settingsPanel(dialog, "Notifications");
  for (const width of [1440, 1200, 1000, 952, 900, 840, 800, 700, 600, 480]) {
    await page.setViewportSize({ width, height: 900 });
    const box = await dialog.boundingBox();
    if (!box) throw new Error("dialog has no box");
    expect(box.x, `dialog left edge at ${width}`).toBeGreaterThanOrEqual(0);
    expect(box.x + box.width, `dialog right edge at ${width}`).toBeLessThanOrEqual(width);
    expect(await noHorizontalScroll(panel), `panel scroll at ${width}`).toBe(true);
    for (const label of NOTIFY_EVENT_LABELS) {
      const sw = await notifySwitch(dialog, label).boundingBox();
      if (!sw) throw new Error(`${label} has no box at ${width}`);
      expect(sw.x, `${label} left at ${width}`).toBeGreaterThanOrEqual(box.x);
      expect(sw.x + sw.width, `${label} right at ${width}`).toBeLessThanOrEqual(box.x + box.width);
    }
  }
});

test("the dialog is 920px wide on both tabs at 1440 and capped at the viewport less 32px below (R7, REQ-15)", async ({
  page,
  dashboard,
}) => {
  await dashboard.open("notifications");
  await page.setViewportSize({ width: 1440, height: 900 });
  const dialog = await openSettingsDialog(page);
  await expect(settingsTab(dialog, "General")).toHaveAttribute("aria-selected", "true");
  expect((await dialog.boundingBox())?.width).toBe(920);

  await settingsTab(dialog, "Notifications").click();
  await expect(settingsPanel(dialog, "Notifications")).toBeVisible();
  expect((await dialog.boundingBox())?.width).toBe(920);

  await page.setViewportSize({ width: 800, height: 900 });
  expect((await dialog.boundingBox())?.width).toBe(768);
  await settingsTab(dialog, "General").click();
  expect((await dialog.boundingBox())?.width).toBe(768);
});

test("the switches show the defaults, the thresholds read 80% and 90%, and Auto is chosen (R3, REQ-17)", async ({
  page,
  dashboard,
}) => {
  const fixture = await dashboard.open("notifications");
  expect(fixture.snapshot.prefs.notifications.enabled).toBe(true);
  const dialog = await openNotificationsTab(page);

  const on = [
    "Notify me",
    "Play a sound",
    "Waiting for permission",
    "Turn failed",
    "Session ended",
    "5-hour usage passes",
    "Weekly usage passes",
    "Claude Code is updated",
  ];
  const off = ["Turn finished", "Usage limit resets"];
  for (const name of on) await expect(notifySwitch(dialog, name), name).toBeChecked();
  for (const name of off) await expect(notifySwitch(dialog, name), name).not.toBeChecked();

  await expect(notifyThreshold(dialog, "5-hour")).toHaveValue("80");
  await expect(notifyThreshold(dialog, "Weekly")).toHaveValue("90");
  await expect(notifyThreshold(dialog, "5-hour")).toBeEnabled();
  await expect(notifyThreshold(dialog, "Weekly")).toBeEnabled();
  await expect(notifyThreshold(dialog, "5-hour").locator("option")).toHaveText([
    "50%",
    "75%",
    "80%",
    "90%",
    "95%",
    "100%",
  ]);
  await expect(notifyChannelRadio(dialog, "Auto")).toBeChecked();
  await expect(notifyChannelRadio(dialog, "Browser")).not.toBeChecked();
  await expect(notifyChannelRadio(dialog, "In page")).not.toBeChecked();
});

test("a recorded custom state shows 5-hour disabled, Notify me and sound off, In page chosen (R4, REQ-16)", async ({
  page,
  dashboard,
}) => {
  const fixture = await dashboard.open("notifications-custom");
  expect(fixture.snapshot.prefs.notifications.events.fiveHour).toBe(false);
  const dialog = await openNotificationsTab(page);

  await expect(notifySwitch(dialog, "5-hour usage passes")).not.toBeChecked();
  await expect(notifyThreshold(dialog, "5-hour")).toBeDisabled();
  await expect(notifyThreshold(dialog, "Weekly")).toBeEnabled();
  await expect(notifyThreshold(dialog, "Weekly")).toHaveValue("95");
  await expect(notifySwitch(dialog, "Notify me")).not.toBeChecked();
  await expect(notifySwitch(dialog, "Play a sound")).not.toBeChecked();
  await expect(notifyChannelRadio(dialog, "In page")).toBeChecked();
  await expect(notifyChannelRadio(dialog, "Auto")).not.toBeChecked();
});

for (const scenario of ["notifications", "notifications-light"] as const) {
  test(`a switch that is on has the --fg-muted track and none uses --amber in ${scenario} (R5, REQ-16)`, async ({
    page,
    dashboard,
  }) => {
    await dashboard.open(scenario);
    const dialog = await openNotificationsTab(page);
    const muted = await tokenColor(page, "--fg-muted", "background-color");
    const amber = await tokenColor(page, "--amber", "background-color");
    expect(muted).not.toBe(amber);

    const switches = dialog.getByRole("switch");
    await expect(switches).toHaveCount(2 + NOTIFY_EVENT_LABELS.length);
    const tracks = await switches.evaluateAll((els) =>
      els.map((el) => {
        const cs = getComputedStyle(el);
        return {
          checked: (el as HTMLInputElement).checked,
          bg: cs.backgroundColor,
          border: cs.borderTopColor,
        };
      }),
    );
    expect(tracks.filter((t) => t.checked).length).toBeGreaterThan(0);
    for (const t of tracks) {
      if (t.checked) expect(t.bg).toBe(muted);
      expect(t.bg).not.toBe(amber);
      expect(t.border).not.toBe(amber);
    }
    if (scenario === "notifications-light") {
      await expect.poll(() => page.locator("html").getAttribute("data-theme")).toBe("light");
    }
  });
}

test("the Permission section names the browser, its state and an Allow button while not asked yet (REQ-18)", async ({
  page,
  dashboard,
}) => {
  // Headless Chromium reports `denied`; the state under test is the browser's `default`.
  await page.addInitScript(() => {
    Object.defineProperty(Notification, "permission", { configurable: true, get: () => "default" });
  });
  await dashboard.open("notifications");
  const dialog = await openNotificationsTab(page);
  const permission = dialog.locator(".notify-permission");
  await expect(permission.getByRole("heading", { name: "Permission" })).toBeVisible();
  // The presence response names the browser; the harness answers 404, so the placeholder shows.
  await expect(permission.getByText("Browser", { exact: true })).toBeVisible();
  await expect(notifyPermissionState(dialog)).toHaveText("Not asked yet");
  await expect(notifyAllowButton(dialog)).toBeVisible();
});

test("an in-page notify renders a card with the amber stripe, title and the session's name (R6, REQ-19)", async ({
  page,
  dashboard,
}) => {
  const fixture = await dashboard.open("notifications");
  const session = fixture.snapshot.sessions[0];
  expect(session?.title).toBe("fix-tests");
  await expect(sessionCard(page, "fix-tests")).toBeVisible();
  dashboard.send(notifyFrame("permission", session?.id ?? 1));

  const stack = notifyStack(page);
  await expect(stack).toBeVisible();
  const card = notifyCardBody(page, /Waiting for permission/);
  await expect(card).toBeVisible();
  await expect(card).toHaveCSS("opacity", "1");
  await expect(card).toContainText("fix-tests");
  await expect(notifyDismiss(page)).toBeVisible();
  await expect(notifyDismiss(page)).toHaveText("×");

  const stripe = await stack.locator(".notify-card").evaluate((el) => ({
    w: getComputedStyle(el).borderLeftWidth,
    c: getComputedStyle(el).borderLeftColor,
  }));
  expect(stripe.w).toBe("3px");
  expect(stripe.c).toBe(await tokenColor(page, "--amber"));
});

test("card stripes follow the event's state token and usage names its window (R6, REQ-19)", async ({
  page,
  dashboard,
}) => {
  await dashboard.open("notifications");
  await expect(sessionCard(page, "fix-tests")).toBeVisible();
  dashboard.send(notifyFrame("turnFailed", 1, { error: "rate_limit" }));
  dashboard.send(notifyFrame("sessionEnded", 1));
  dashboard.send(
    notifyFrame("fiveHour", null, {
      usage: { window: "fiveHour", threshold: 80, resetsAt: "2026-01-01T05:00:00Z" },
    }),
  );

  await expect(notifyCardBody(page, /Turn failed/)).toContainText("fix-tests · rate_limit");
  await expect(notifyCardBody(page, /Session ended/)).toContainText("fix-tests");
  await expect(notifyCardBody(page, /5-hour usage at 80%/)).toContainText("Resets at");

  const stripe = async (title: RegExp) =>
    await notifyStack(page)
      .locator(".notify-card")
      .filter({ has: page.getByRole("button", { name: title }) })
      .evaluate((el) => getComputedStyle(el).borderLeftColor);
  expect(await stripe(/Turn failed/)).toBe(await tokenColor(page, "--rose"));
  expect(await stripe(/Session ended/)).toBe(await tokenColor(page, "--idle"));
  expect(await stripe(/5-hour usage/)).toBe(await tokenColor(page, "--fg-muted"));
});

test("the dismiss button removes its card (REQ-19)", async ({ page, dashboard }) => {
  await dashboard.open("notifications");
  await expect(sessionCard(page, "fix-tests")).toBeVisible();
  dashboard.send(notifyFrame("permission", 1));
  await expect(notifyCardBody(page, /Waiting for permission/)).toBeVisible();
  await notifyDismiss(page).click();
  await expect(notifyCardBody(page, /Waiting for permission/)).toHaveCount(0);
});

for (const [state, word] of [
  ["granted", "Allowed"],
  ["denied", "Blocked"],
] as const) {
  test(`a ${state} browser reads ${word} with no Allow button (REQ-18)`, async ({
    page,
    dashboard,
  }) => {
    await page.addInitScript((value) => {
      Object.defineProperty(Notification, "permission", { configurable: true, get: () => value });
    }, state);
    await dashboard.open("notifications");
    const dialog = await openNotificationsTab(page);
    await expect(notifyPermissionState(dialog)).toHaveText(word);
    await expect(notifyAllowButton(dialog)).toBeHidden();
    await expect(dialog.locator("#notify-permission-note")).not.toHaveText("");
  });
}

// --- review cycle 1: where the card stack sits and how it is bounded (kb:adr/notifications-card-stack-below-the-view-header) ---

const intersects = (a: Box, b: Box): boolean =>
  a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;

for (const width of [1000, 390]) {
  test(`no in-page card intersects the daemon-down banner's text at ${width}px (R6, REQ-19)`, async ({
    page,
    dashboard,
  }) => {
    await page.setViewportSize({ width, height: 900 });
    const fixture = await dashboard.open("notifications");
    await page.routeWebSocket(/\/ws(\?.*)?$/, (ws) => {
      ws.send(JSON.stringify(fixture.hello));
      ws.send(JSON.stringify(fixture.snapshot));
      ws.send(JSON.stringify(notifyFrame("permission", fixture.snapshot.sessions[0]?.id ?? 1)));
      ws.close();
    });
    await page.reload();
    const banner = page.locator("#banner");
    await expect(banner).toBeVisible();
    await expect(banner).toContainText("musterd unreachable");
    const card = notifyStack(page).locator(".notify-card");
    await expect(card).toHaveCount(1);
    await expect(card).toBeVisible();
    await expect(card).toHaveCSS("opacity", "1");
    const cardBox = await boxOf(card);
    const rects = await banner.evaluate((el) => {
      const range = document.createRange();
      range.selectNodeContents(el);
      return [...range.getClientRects()].map((r) => ({
        x: r.x,
        y: r.y,
        width: r.width,
        height: r.height,
      }));
    });
    expect(rects.length).toBeGreaterThan(0);
    for (const r of rects) expect(intersects(cardBox, r)).toBe(false);
    const bannerBox = await boxOf(banner);
    expect(cardBox.y).toBeGreaterThanOrEqual(bannerBox.y + bannerBox.height - 1);
  });
}

test("in Focus the card sits below the mainhead and below the effort strip (R6, REQ-19)", async ({
  page,
  dashboard,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await dashboard.open("effort-header");
  await focusSession(page, "effort-clamped");
  await expect(effortStrip(page)).toBeVisible();
  dashboard.send(notifyFrame("permission", 1));
  const card = notifyStack(page).locator(".notify-card");
  await expect(card).toBeVisible();
  await expect(card).toHaveCSS("opacity", "1");
  const head = await boxOf(page.locator("#mainhead"));
  const strip = await boxOf(effortStrip(page));
  const c = await boxOf(card);
  expect(c.y).toBeGreaterThanOrEqual(head.y + head.height - 1);
  expect(c.y).toBeGreaterThanOrEqual(strip.y + strip.height - 1);
});

test("in Tiles the card sits below the tab bar (R6, REQ-19)", async ({ page, dashboard }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await dashboard.open("tiles-four");
  await expect(page.getByRole("button", { name: "Tiles", exact: true })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  const bar = page.locator("#tile-bar");
  await expect(bar).toBeVisible();
  dashboard.send(notifyFrame("permission", 1));
  const card = notifyStack(page).locator(".notify-card");
  await expect(card).toBeVisible();
  await expect(card).toHaveCSS("opacity", "1");
  const t = await boxOf(bar);
  const c = await boxOf(card);
  expect(c.y).toBeGreaterThanOrEqual(t.y + t.height - 1);
});

test("an open card menu paints above a notification card (R6, REQ-19)", async ({
  page,
  dashboard,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await dashboard.open("rail-menu-cards");
  dashboard.send(notifyFrame("permission", 1));
  await expect(notifyStack(page).locator(".notify-card")).toBeVisible();
  await openCardMenu(page, sessionCard(page, "menu-plain").first());
  const stackZ = await notifyStack(page).evaluate((el) => Number(getComputedStyle(el).zIndex));
  const menuZ = await cardMenu(page).evaluate((el) => Number(getComputedStyle(el).zIndex));
  expect(menuZ).toBeGreaterThan(stackZ);
  const m = await boxOf(cardMenu(page));
  const c = await boxOf(notifyStack(page).locator(".notify-card"));
  if (intersects(m, c)) {
    const hit = await page.evaluate(
      ([px, py]) => document.elementFromPoint(px ?? 0, py ?? 0)?.closest("[role=menu]") != null,
      [Math.max(m.x, c.x) + 2, Math.max(m.y, c.y) + 2] as const,
    );
    expect(hit).toBe(true);
  }
});

test("a 20-card stack is bounded by the viewport and scrolls (R6, REQ-19)", async ({
  page,
  dashboard,
}) => {
  await page.setViewportSize({ width: 1440, height: 700 });
  await dashboard.open("notifications");
  for (let i = 0; i < 20; i++) {
    dashboard.send({ ...notifyFrame("permission", 1), id: `n-many-${i}` });
  }
  const stack = notifyStack(page);
  await expect(stack.locator(".notify-card")).toHaveCount(20);
  const s = await boxOf(stack);
  expect(s.y + s.height).toBeLessThanOrEqual(700);
  expect(await stack.evaluate((el) => el.scrollHeight > el.clientHeight)).toBe(true);
  expect(await stack.evaluate((el) => getComputedStyle(el).overflowY)).toBe("auto");
});

test("the threshold selects take the field treatment: dark ground, --edge border, --fg text (R2, REQ-16)", async ({
  page,
  dashboard,
}) => {
  await dashboard.open("notifications");
  const dialog = await openNotificationsTab(page);
  const edge = await tokenColor(page, "--edge");
  const fg = await tokenColor(page, "--fg");
  for (const which of ["5-hour", "Weekly"] as const) {
    const sel = notifyThreshold(dialog, which);
    await expect(sel).toBeVisible();
    const css = await sel.evaluate((el) => {
      const s = getComputedStyle(el);
      return { bg: s.backgroundColor, border: s.borderTopColor, color: s.color };
    });
    expect(css.border).toBe(edge);
    expect(css.color).toBe(fg);
    expect(css.bg).not.toBe("rgb(255, 255, 255)");
    expect(css.bg).not.toBe("rgba(0, 0, 0, 0)");
  }
});

test("the Deliver-through track hugs its labels rather than spanning the column (R2, REQ-16)", async ({
  page,
  dashboard,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await dashboard.open("notifications");
  const dialog = await openNotificationsTab(page);
  const track = settingsPanel(dialog, "Notifications").locator(".notify-seg .seg-track");
  await expect(track).toBeVisible();
  const t = await boxOf(track);
  const labels = await track
    .locator("label")
    .evaluateAll((els) => els.reduce((sum, el) => sum + el.getBoundingClientRect().width, 0));
  const parent = await boxOf(track.locator("xpath=.."));
  expect(t.width).toBeLessThanOrEqual(labels + 6);
  expect(t.width).toBeLessThan(parent.width - 40);
});
