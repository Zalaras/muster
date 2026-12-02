import type { App } from "../app";
import { sendPrefsPatch } from "../api/prefs";
import { requireElement, requireElements } from "../dom";
import {
  bindNotifySettings,
  type NotifySettingsElements,
  type ThresholdKey,
} from "../render/notifysettings";
import { NOTIFY_PREF_EVENTS, type NotifyPrefEvent } from "../protocol/notifyprefs";
import type { NotifyTestResponse, PermissionReport } from "../protocol/notify";
import { permissionView, testResultText } from "./notifycopy";

export interface NotifySettingsDeps {
  notify: {
    permission(): PermissionReport;
    browserName(): string | null;
    allow(): Promise<void>;
    sendTest(): Promise<NotifyTestResponse | null>;
  };
}

function locateElements(): NotifySettingsElements {
  const panel = "#settings-notifications";
  const eventSwitches = {} as Record<NotifyPrefEvent, HTMLInputElement>;
  for (const event of NOTIFY_PREF_EVENTS) {
    eventSwitches[event] = requireElement<HTMLInputElement>(`${panel} [data-event="${event}"]`);
  }
  const thresholds: Record<ThresholdKey, HTMLSelectElement> = {
    fiveHourAt: requireElement<HTMLSelectElement>(`${panel} [data-threshold="fiveHourAt"]`),
    sevenDayAt: requireElement<HTMLSelectElement>(`${panel} [data-threshold="sevenDayAt"]`),
  };
  return {
    enabled: requireElement<HTMLInputElement>("#notify-enabled"),
    sound: requireElement<HTMLInputElement>("#notify-sound"),
    channelRadios: requireElements<HTMLInputElement>(`${panel} input[name="notifyChannel"]`),
    eventSwitches,
    thresholds,
    browserEl: requireElement<HTMLElement>("#notify-browser"),
    stateEl: requireElement<HTMLElement>("#notify-permission-state"),
    allowBtn: requireElement<HTMLButtonElement>("#notify-allow"),
    noteEl: requireElement<HTMLElement>("#notify-permission-note"),
    testBtn: requireElement<HTMLButtonElement>("#notify-test-button"),
    testStatusEl: requireElement<HTMLElement>("#notify-test-status"),
  };
}

export function initNotifySettings(app: App, deps: NotifySettingsDeps): void {
  const controller = bindNotifySettings(locateElements(), {
    onEnabled: (enabled) => sendPrefsPatch({ notifications: { enabled } }),
    onSound: (sound) => sendPrefsPatch({ notifications: { sound } }),
    onChannel: (channel) => sendPrefsPatch({ notifications: { channel } }),
    onEvent: (event, on) => sendPrefsPatch({ notifications: { events: { [event]: on } } }),
    onThreshold: (key, value) => sendPrefsPatch({ notifications: { [key]: value } }),
    onAllow: () => void deps.notify.allow(),
    onSendTest: () => {
      void deps.notify
        .sendTest()
        .then((result) => controller.setTestResult(testResultText(result)));
    },
  });

  app.on("prefs", (prefs) => controller.setPrefs(prefs.notifications));
  app.onRender(() =>
    controller.setPermission(permissionView(deps.notify.permission(), deps.notify.browserName())),
  );
}
