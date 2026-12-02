import { checkRadioValue, setText } from "../dom";
import {
  isNotifyChannelChoice,
  isUsageThreshold,
  type NotificationPrefs,
  type NotifyChannelChoice,
  NOTIFY_PREF_EVENTS,
  type NotifyPrefEvent,
  type UsageThreshold,
} from "../protocol/notifyprefs";

export interface PermissionView {
  browser: string;
  state: "Allowed" | "Not asked yet" | "Blocked";
  showAllow: boolean;
  note: string;
}

export type ThresholdKey = "fiveHourAt" | "sevenDayAt";

export interface NotifySettingsElements {
  enabled: HTMLInputElement;
  sound: HTMLInputElement;
  channelRadios: HTMLInputElement[];
  eventSwitches: Record<NotifyPrefEvent, HTMLInputElement>;
  thresholds: Record<ThresholdKey, HTMLSelectElement>;
  browserEl: HTMLElement;
  stateEl: HTMLElement;
  allowBtn: HTMLButtonElement;
  noteEl: HTMLElement;
  testBtn: HTMLButtonElement;
  testStatusEl: HTMLElement;
}

export interface NotifySettingsHandlers {
  onEnabled: (enabled: boolean) => void;
  onSound: (sound: boolean) => void;
  onChannel: (channel: NotifyChannelChoice) => void;
  onEvent: (event: NotifyPrefEvent, on: boolean) => void;
  onThreshold: (key: ThresholdKey, value: UsageThreshold) => void;
  onAllow: () => void;
  onSendTest: () => void;
}

export interface NotifySettingsController {
  setPrefs: (prefs: NotificationPrefs) => void;
  setPermission: (view: PermissionView) => void;
  setTestResult: (text: string) => void;
}

const THRESHOLD_EVENT: Record<ThresholdKey, NotifyPrefEvent> = {
  fiveHourAt: "fiveHour",
  sevenDayAt: "sevenDay",
};

function setChecked(input: HTMLInputElement, checked: boolean): void {
  if (input.checked !== checked) input.checked = checked;
}

function setSelectValue(select: HTMLSelectElement, value: string): void {
  if (select.value !== value) select.value = value;
}

function wireControls(el: NotifySettingsElements, handlers: NotifySettingsHandlers): void {
  el.enabled.addEventListener("change", () => handlers.onEnabled(el.enabled.checked));
  el.sound.addEventListener("change", () => handlers.onSound(el.sound.checked));
  for (const radio of el.channelRadios) {
    radio.addEventListener("change", () => {
      if (radio.checked && isNotifyChannelChoice(radio.value)) handlers.onChannel(radio.value);
    });
  }
  for (const event of NOTIFY_PREF_EVENTS) {
    const input = el.eventSwitches[event];
    input.addEventListener("change", () => handlers.onEvent(event, input.checked));
  }
  for (const key of ["fiveHourAt", "sevenDayAt"] as const) {
    const select = el.thresholds[key];
    select.addEventListener("change", () => {
      const value = Number(select.value);
      if (isUsageThreshold(value)) handlers.onThreshold(key, value);
    });
  }
  el.allowBtn.addEventListener("click", () => handlers.onAllow());
  el.testBtn.addEventListener("click", () => handlers.onSendTest());
}

export function bindNotifySettings(
  el: NotifySettingsElements,
  handlers: NotifySettingsHandlers,
): NotifySettingsController {
  wireControls(el, handlers);
  return {
    setPrefs(prefs) {
      setChecked(el.enabled, prefs.enabled);
      setChecked(el.sound, prefs.sound);
      checkRadioValue(el.channelRadios, prefs.channel);
      for (const event of NOTIFY_PREF_EVENTS)
        setChecked(el.eventSwitches[event], prefs.events[event]);
      for (const key of ["fiveHourAt", "sevenDayAt"] as const) {
        setSelectValue(el.thresholds[key], String(prefs[key]));
        const disabled = !prefs.events[THRESHOLD_EVENT[key]];
        if (el.thresholds[key].disabled !== disabled) el.thresholds[key].disabled = disabled;
      }
    },
    setPermission(view) {
      setText(el.browserEl, view.browser);
      setText(el.stateEl, view.state);
      if (el.allowBtn.hidden === view.showAllow) el.allowBtn.hidden = !view.showAllow;
      setText(el.noteEl, view.note);
    },
    setTestResult(text) {
      setText(el.testStatusEl, text);
    },
  };
}
