// The plugin harness's display properties: the launch dialog's Include Muster Claude Plugin row
// on both tabs, the one-height rule of the launch and Settings dialogs, and a recent's
// remembered choice. The harness answers GET /api/browse and /api/past-sessions with 404 (the
// daemon-down state); R4 and R9 answer the one request they need themselves.
import { boxOf } from "./helpers/geometry";
import { expect, test } from "./helpers/harness";
import { recentButton } from "./helpers/launch";
import {
  answerBrowse,
  answerPastSessionsMany,
  answerPastSessionsWithPlugin,
  answerPastSessionsEmpty,
  dialogHeight,
  FOLDER_HINT,
  isInside,
  NEW_HINT,
  pluginHint,
  pluginSwitch,
  VIEWPORTS,
} from "./helpers/launch-plugin";
import { settingsPanel, settingsTab } from "./helpers/notifications";
import { pastList } from "./helpers/past-sessions";
import { newTab, openLaunchDialog, resumeTab } from "./helpers/shortcuts";
import { openSettingsDialog } from "./helpers/theme";

test("the New tab shows the Include Muster Claude Plugin switch, off, under Start in with the fixed hint (R1, REQ-9)", async ({
  page,
  dashboard,
}) => {
  await dashboard.open("empty");
  const dialog = await openLaunchDialog(page);

  await expect(pluginSwitch(dialog)).toBeVisible();
  await expect(pluginSwitch(dialog)).not.toBeChecked();
  await expect(pluginHint(dialog)).toHaveText(NEW_HINT);
  const startIn = await boxOf(dialog.getByRole("radiogroup", { name: "Start in" }));
  const sw = await boxOf(pluginSwitch(dialog));
  expect(sw.y).toBeGreaterThan(startIn.y + startIn.height - 1);
});

test("the Resume tab shows the one switch under Group with the folder hint (R2, REQ-12)", async ({
  page,
  dashboard,
}) => {
  await dashboard.open("empty");
  const dialog = await openLaunchDialog(page);
  await resumeTab(dialog).click();

  await expect(pluginSwitch(dialog)).toHaveCount(1);
  await expect(pluginSwitch(dialog)).toBeVisible();
  await expect(pluginSwitch(dialog)).not.toBeChecked();
  await expect(pluginHint(dialog)).toHaveText(FOLDER_HINT);
  const group = await boxOf(dialog.getByRole("combobox", { name: "Group" }));
  const sw = await boxOf(pluginSwitch(dialog));
  expect(sw.y).toBeGreaterThan(group.y + group.height - 1);

  await newTab(dialog).click();
  await expect(pluginSwitch(dialog)).toHaveCount(1);
  await expect(pluginHint(dialog)).toHaveText(NEW_HINT);
});

for (const vp of VIEWPORTS) {
  test(`the launch dialog's height on Resume equals its height on New at ${vp.width}x${vp.height} (R3, REQ-16)`, async ({
    page,
    dashboard,
  }) => {
    await page.setViewportSize(vp);
    await dashboard.open("empty");
    const dialog = await openLaunchDialog(page);
    const onNew = await dialogHeight(dialog);

    await resumeTab(dialog).click();
    await expect(pastList(dialog)).toBeVisible();
    await expect.poll(() => dialogHeight(dialog)).toBeCloseTo(onNew, 0);

    await newTab(dialog).click();
    await expect(pluginHint(dialog)).toHaveText(NEW_HINT);
    await expect.poll(() => dialogHeight(dialog)).toBeCloseTo(onNew, 0);
  });
}

test("with the browse answered the launch dialog keeps one height across the tabs, so only the browse-error line differs (R3, REQ-16)", async ({
  page,
  dashboard,
}) => {
  await dashboard.open("empty");
  await answerBrowse(page);
  const dialog = await openLaunchDialog(page);
  await expect(dialog.locator("#launch-error")).toBeHidden();
  const onNew = await dialogHeight(dialog);
  await resumeTab(dialog).click();
  await expect(pastList(dialog)).toBeVisible();
  await expect.poll(() => dialogHeight(dialog)).toBeCloseTo(onNew, 0);
});

test("with the browse failed the held height survives a return to New (R3, REQ-16)", async ({
  page,
  dashboard,
}) => {
  await dashboard.open("empty");
  const dialog = await openLaunchDialog(page);
  await expect(dialog.locator("#launch-error")).toBeVisible();
  const onNew = await dialogHeight(dialog);

  await resumeTab(dialog).click();
  await expect(pastList(dialog)).toBeVisible();
  await expect.poll(() => dialogHeight(dialog)).toBeCloseTo(onNew, 0);

  await newTab(dialog).click();
  await expect(pluginHint(dialog)).toHaveText(NEW_HINT);
  await expect.poll(() => dialogHeight(dialog)).toBeCloseTo(onNew, 0);
  await expect(pluginSwitch(dialog)).toBeVisible();
  await pluginSwitch(dialog).check();
  await expect(pluginSwitch(dialog)).toBeChecked();
});

test("the Resume tab's empty-list line sits inside the same dialog height (R4, REQ-17)", async ({
  page,
  dashboard,
}) => {
  await dashboard.open("empty");
  await answerPastSessionsEmpty(page);
  const dialog = await openLaunchDialog(page);
  const onNew = await dialogHeight(dialog);

  await resumeTab(dialog).click();
  const list = pastList(dialog);
  await expect(list).toHaveText("No Claude Code sessions in this directory");
  await expect(pluginSwitch(dialog)).toBeVisible();
  await expect(pluginHint(dialog)).toHaveText(FOLDER_HINT);
  expect(await isInside(list, dialog)).toBe(true);
  expect(await dialogHeight(dialog)).toBeCloseTo(onNew, 0);
});

test("the Settings dialog's height on Notifications equals its height on General at every width (R5, REQ-18)", async ({
  page,
  dashboard,
}) => {
  for (const vp of VIEWPORTS) {
    await page.setViewportSize(vp);
    await dashboard.open("settings-tabs");
    const dialog = await openSettingsDialog(page);
    await expect(settingsPanel(dialog, "General")).toBeVisible();
    const general = await dialogHeight(dialog);

    await settingsTab(dialog, "Notifications").click();
    await expect(settingsPanel(dialog, "Notifications")).toBeVisible();
    await expect(settingsPanel(dialog, "General")).toBeHidden();
    expect(await dialogHeight(dialog), `${vp.width}x${vp.height}`).toBeCloseTo(general, 0);

    await settingsTab(dialog, "General").click();
    await expect(settingsPanel(dialog, "General")).toBeVisible();
    expect(await dialogHeight(dialog), `${vp.width}x${vp.height}`).toBeCloseTo(general, 0);
  }
});

test("with the daemon down the plugin row shows on both tabs and toggles (R6, REQ-9)", async ({
  page,
  dashboard,
}) => {
  await dashboard.open("dead-session");
  const dialog = await openLaunchDialog(page);

  await expect(pluginSwitch(dialog)).toBeVisible();
  await pluginSwitch(dialog).check();
  await expect(pluginSwitch(dialog)).toBeChecked();
  await pluginSwitch(dialog).uncheck();
  await expect(pluginSwitch(dialog)).not.toBeChecked();

  await resumeTab(dialog).click();
  await expect(pluginSwitch(dialog)).toBeVisible();
  await pluginSwitch(dialog).check();
  await expect(pluginSwitch(dialog)).toBeChecked();
});

test("at the smallest window the New hint wraps inside the dialog and the height rule holds (R7, REQ-16)", async ({
  page,
  dashboard,
}) => {
  const small = VIEWPORTS.at(-1);
  if (!small) throw new Error("no viewports");
  await page.setViewportSize(small);
  await dashboard.open("empty");
  const dialog = await openLaunchDialog(page);
  await expect(pluginHint(dialog)).toHaveText(NEW_HINT);
  await pluginHint(dialog).scrollIntoViewIfNeeded();

  expect(await pluginHint(dialog).evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true);
  const lineHeight = await pluginHint(dialog).evaluate((el) =>
    Number.parseFloat(getComputedStyle(el).lineHeight),
  );
  expect((await boxOf(pluginHint(dialog))).height).toBeGreaterThan(lineHeight * 1.5);
  const hint = await boxOf(pluginHint(dialog));
  const box = await boxOf(dialog);
  expect(hint.x + hint.width).toBeLessThanOrEqual(box.x + box.width + 0.5);

  const onNew = await dialogHeight(dialog);
  await resumeTab(dialog).click();
  await expect(pluginHint(dialog)).toHaveText(FOLDER_HINT);
  expect(await dialogHeight(dialog)).toBeCloseTo(onNew, 0);
  await expect(pluginSwitch(dialog)).toBeVisible();
});

test("the Resume tab's fetch-error line sits inside the same dialog height (R8, REQ-17)", async ({
  page,
  dashboard,
}) => {
  await dashboard.open("empty");
  const dialog = await openLaunchDialog(page);
  const onNew = await dialogHeight(dialog);

  await resumeTab(dialog).click();
  const list = pastList(dialog);
  await expect(list).toHaveText("Couldn't read sessions — try again");
  expect(await isInside(list, dialog)).toBe(true);
  expect(await dialogHeight(dialog)).toBeCloseTo(onNew, 0);
  await expect(pluginSwitch(dialog)).toBeVisible();
  await pluginSwitch(dialog).check();
  await expect(pluginSwitch(dialog)).toBeChecked();
});

test("choosing the recent folder whose last launch had the plugin checks the switch, and the other recent clears it (R9, REQ-10)", async ({
  page,
  dashboard,
}) => {
  const fixture = await dashboard.open("launch-plugin-remembered");
  await answerBrowse(page);
  const lastPlugin = new Map(
    fixture.repos.map((r) => {
      const row = r as { name: string; lastPlugin: boolean | null };
      return [row.name, row.lastPlugin];
    }),
  );
  expect(lastPlugin.get("plugin-on")).toBe(true);
  expect(lastPlugin.get("plugin-off")).toBe(false);

  const dialog = await openLaunchDialog(page);
  await expect(recentButton(dialog, "plugin-on")).toBeVisible();

  await recentButton(dialog, "plugin-on").click();
  await expect(pluginSwitch(dialog)).toBeChecked();
  await recentButton(dialog, "plugin-off").click();
  await expect(pluginSwitch(dialog)).not.toBeChecked();
  await recentButton(dialog, "plugin-on").click();
  await expect(pluginSwitch(dialog)).toBeChecked();
});

for (const vp of VIEWPORTS) {
  test(`a past-sessions list longer than fits scrolls inside the pane and the dialog keeps New's height at ${vp.width}x${vp.height} (R10, REQ-16, REQ-17)`, async ({
    page,
    dashboard,
  }) => {
    await page.setViewportSize(vp);
    await dashboard.open("empty");
    await answerPastSessionsMany(page, 40);
    const dialog = await openLaunchDialog(page);
    // Unanswered browse: the error line shows on New, so New is at its tallest.
    await expect(dialog.locator("#launch-error")).toBeVisible();
    const onNew = await dialogHeight(dialog);
    const scrollOf = () => dialog.evaluate((el) => el.scrollHeight);
    const scrollOnNew = await scrollOf();
    const stack = dialog.locator(".form-stack");

    await resumeTab(dialog).click();
    await expect(dialog.getByRole("button", { name: /^Past session 1\b/ })).toBeVisible();
    await expect.poll(() => dialogHeight(dialog)).toBeCloseTo(onNew, 0);
    // The long list adds nothing to the dialog's scrollable height either.
    expect(await scrollOf()).toBeLessThanOrEqual(scrollOnNew + 1);
    const list = pastList(dialog);
    const overflow = await list.evaluate((el) => ({
      scroll: el.scrollHeight,
      client: el.clientHeight,
    }));
    expect(overflow.scroll).toBeGreaterThan(overflow.client);
    expect(await isInside(list, stack)).toBe(true);
    // The list scrolls inside itself; the dialog does not grow.
    await list.evaluate((el) => (el.scrollTop = el.scrollHeight));
    expect(await list.evaluate((el) => el.scrollTop)).toBeGreaterThan(0);
    expect(await dialogHeight(dialog)).toBeCloseTo(onNew, 0);

    await newTab(dialog).click();
    await expect(pluginHint(dialog)).toHaveText(NEW_HINT);
    await expect.poll(() => dialogHeight(dialog)).toBeCloseTo(onNew, 0);
    // New is unbounded again: no pinned height, and nothing in the stack is clipped.
    expect(await stack.evaluate((el) => (el as HTMLElement).style.height)).toBe("");
    expect(await stack.evaluate((el) => el.scrollHeight <= el.clientHeight + 1)).toBe(true);
  });
}

test("New keeps the folder's choice after a Resume visit whose pick has the opposite value, and keeps a user change (R2, REQ-12)", async ({
  page,
  dashboard,
}) => {
  await dashboard.open("launch-plugin-remembered");
  await answerBrowse(page);
  // Newest session ran without the plugin; the folder's last launch (plugin-on) had it.
  await answerPastSessionsWithPlugin(page, [false, true]);
  const dialog = await openLaunchDialog(page);
  await recentButton(dialog, "plugin-on").click();
  await expect(pluginSwitch(dialog)).toBeChecked();

  await resumeTab(dialog).click();
  await expect(dialog.getByRole("button", { name: /^Plugin 1\b/ })).toBeVisible();
  await expect(pluginSwitch(dialog)).not.toBeChecked();
  await newTab(dialog).click();
  await expect(pluginHint(dialog)).toHaveText(NEW_HINT);
  await expect(pluginSwitch(dialog)).toBeChecked();

  // A user change on New survives a Resume pick of the opposite value.
  await pluginSwitch(dialog).uncheck();
  await resumeTab(dialog).click();
  await dialog.getByRole("button", { name: /^Plugin 2\b/ }).click();
  await expect(pluginSwitch(dialog)).toBeChecked();
  await newTab(dialog).click();
  await expect(pluginHint(dialog)).toHaveText(NEW_HINT);
  await expect(pluginSwitch(dialog)).not.toBeChecked();
});

test("a toggle on Resume does not reach New (R2, REQ-12)", async ({ page, dashboard }) => {
  await dashboard.open("launch-plugin-remembered");
  await answerBrowse(page);
  await answerPastSessionsWithPlugin(page, [false]);
  const dialog = await openLaunchDialog(page);
  await recentButton(dialog, "plugin-on").click();
  await expect(pluginSwitch(dialog)).toBeChecked();

  await resumeTab(dialog).click();
  await expect(dialog.getByRole("button", { name: /^Plugin 1\b/ })).toBeVisible();
  await expect(pluginSwitch(dialog)).not.toBeChecked();
  await pluginSwitch(dialog).check();
  await newTab(dialog).click();
  await expect(pluginHint(dialog)).toHaveText(NEW_HINT);
  await expect(pluginSwitch(dialog)).toBeChecked();
  await pluginSwitch(dialog).uncheck();
  await resumeTab(dialog).click();
  await expect(pluginSwitch(dialog)).toBeChecked();
});

test("a switch changed on Resume survives a trip to New and back on the same pick; another pick replaces it; a reopen starts fresh (R2, REQ-12)", async ({
  page,
  dashboard,
}) => {
  await dashboard.open("launch-plugin-remembered");
  await answerBrowse(page);
  await answerPastSessionsWithPlugin(page, [false, true]);
  const dialog = await openLaunchDialog(page);
  await recentButton(dialog, "plugin-on").click();

  await resumeTab(dialog).click();
  await expect(dialog.getByRole("button", { name: /^Plugin 1\b/ })).toBeVisible();
  await expect(pluginSwitch(dialog)).not.toBeChecked();
  await pluginSwitch(dialog).check();

  // Same pick across a New trip: the user's change stays.
  await newTab(dialog).click();
  await expect(pluginHint(dialog)).toHaveText(NEW_HINT);
  await resumeTab(dialog).click();
  await expect(dialog.getByRole("button", { name: /^Plugin 1\b/ })).toBeVisible();
  await expect(pluginSwitch(dialog)).toBeChecked();

  // A different pick replaces it with that session's own value (true), then the other (false).
  await dialog.getByRole("button", { name: /^Plugin 2\b/ }).click();
  await expect(pluginSwitch(dialog)).toBeChecked();
  await pluginSwitch(dialog).uncheck();
  await dialog.getByRole("button", { name: /^Plugin 1\b/ }).click();
  await expect(pluginSwitch(dialog)).not.toBeChecked();
  await pluginSwitch(dialog).check();

  // Reopening the dialog starts fresh: the pick's own value again.
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
  const reopened = await openLaunchDialog(page);
  await resumeTab(reopened).click();
  await expect(reopened.getByRole("button", { name: /^Plugin 1\b/ })).toBeVisible();
  await expect(pluginSwitch(reopened)).not.toBeChecked();
});

test("with the daemon down after a failed Launch the dialog has one height on New and Resume (R3, REQ-16)", async ({
  page,
  dashboard,
}) => {
  await dashboard.open("empty");
  const dialog = await openLaunchDialog(page);
  await dialog.getByRole("button", { name: "Launch" }).click();
  await expect(dialog.locator("#launch-error")).toBeVisible();
  const onNew = await dialogHeight(dialog);

  await resumeTab(dialog).click();
  await expect(pastList(dialog)).toBeVisible();
  await expect.poll(() => dialogHeight(dialog)).toBeCloseTo(onNew, 0);
  await newTab(dialog).click();
  await expect(pluginHint(dialog)).toHaveText(NEW_HINT);
  await dialog.getByRole("button", { name: "Launch" }).click();
  await expect(dialog.locator("#launch-error")).toBeVisible();
  await resumeTab(dialog).click();
  await expect(pastList(dialog)).toBeVisible();
  await expect.poll(() => dialogHeight(dialog)).toBeCloseTo(onNew, 0);
});

test("an error that appears or clears while Resume shows keeps one dialog height on both tabs (R3, REQ-16)", async ({
  page,
  dashboard,
}) => {
  await dashboard.open("empty");
  await answerPastSessionsWithPlugin(page, [false, false]);
  const dialog = await openLaunchDialog(page);
  await expect(pluginHint(dialog)).toHaveText(NEW_HINT);
  const onNew = await dialogHeight(dialog);

  await resumeTab(dialog).click();
  await expect(dialog.getByText("Plugin 2")).toBeVisible();
  await expect.poll(() => dialogHeight(dialog)).toBeCloseTo(onNew, 0);

  // The resume POST is unmocked (404): its error line appears while Resume shows.
  await dialog.locator("#launch-button").click();
  await expect(dialog.locator("#launch-error")).toBeVisible();
  await expect.poll(() => dialogHeight(dialog)).toBeCloseTo(onNew, 0);

  // Picking another row clears it while Resume still shows.
  await dialog.getByText("Plugin 2").click();
  await expect(dialog.locator("#launch-error")).toBeHidden();
  await expect.poll(() => dialogHeight(dialog)).toBeCloseTo(onNew, 0);

  // It appears again, then the tab switch clears it: New is the same height.
  await dialog.locator("#launch-button").click();
  await expect(dialog.locator("#launch-error")).toBeVisible();
  await newTab(dialog).click();
  await expect(pluginHint(dialog)).toHaveText(NEW_HINT);
  await expect(dialog.locator("#launch-error")).toBeHidden();
  await expect.poll(() => dialogHeight(dialog)).toBeCloseTo(onNew, 0);
});
