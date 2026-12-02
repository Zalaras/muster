import { describe, expect, it } from "vitest";
import { memoryStorage, throwingStorage } from "../storagefakes";
import { isSettingsTab } from "../render/settings";
import { readSettingsTab, SETTINGS_TAB_KEY, writeSettingsTab } from "./settingstab";

describe("settings tab storage (REQ-15)", () => {
  it("opens on General with nothing stored", () => {
    expect(readSettingsTab(memoryStorage())).toBe("general");
  });

  it("round-trips the last tab", () => {
    const storage = memoryStorage();
    writeSettingsTab(storage, "notifications");
    expect(readSettingsTab(storage)).toBe("notifications");
  });

  it.each(['"other"', "not json", "5", "null"])(
    "a foreign stored value %s falls back to General",
    (raw) => {
      expect(readSettingsTab(memoryStorage({ [SETTINGS_TAB_KEY]: raw }))).toBe("general");
    },
  );

  it("blocked storage reads General and writes without throwing", () => {
    const storage = throwingStorage();
    expect(readSettingsTab(storage)).toBe("general");
    expect(() => writeSettingsTab(storage, "notifications")).not.toThrow();
  });

  it("isSettingsTab guards unknown values", () => {
    expect(isSettingsTab("general")).toBe(true);
    expect(isSettingsTab("notifications")).toBe(true);
    expect(isSettingsTab("about")).toBe(false);
    expect(isSettingsTab(undefined)).toBe(false);
  });
});
