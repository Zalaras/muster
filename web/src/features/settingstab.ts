import { isSettingsTab, type SettingsTab } from "../render/settings";
import { readJson, type StorageLike, writeJson } from "../storage";

export const SETTINGS_TAB_KEY = "muster.settingsTab";

export function readSettingsTab(storage: Pick<StorageLike, "getItem">): SettingsTab {
  return readJson(storage, SETTINGS_TAB_KEY, (v) => (isSettingsTab(v) ? v : null), "general");
}

export function writeSettingsTab(storage: Pick<StorageLike, "setItem">, tab: SettingsTab): void {
  writeJson(storage, SETTINGS_TAB_KEY, tab);
}
