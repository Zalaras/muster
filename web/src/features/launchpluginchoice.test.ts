import { describe, expect, it } from "vitest";
import { FOLDER_HINT, KEPT_HINT, NEW_HINT, pluginForPick, pluginHint } from "./launchpluginchoice";

// What the Plugin switch and its hint show for a picked past session or none.
describe("pluginForPick (REQ-14)", () => {
  it.each([
    ["a pick that ran with the plugin, folder off", { plugin: true }, false, true, true],
    ["a pick that ran without it, folder on", { plugin: false }, true, false, true],
    ["a pick with no record, folder on", { plugin: null }, true, true, false],
    ["a pick with no record, folder off", { plugin: null }, false, false, false],
    ["a pick with no record, folder never launched", { plugin: null }, null, false, false],
    ["no pick, folder on", null, true, true, false],
    ["no pick, folder never launched", null, null, false, false],
  ])("%s", (_label, pick, folderLast, checked, kept) => {
    expect(pluginForPick(pick, folderLast)).toEqual({ checked, kept });
  });
});

describe("pluginHint (REQ-13)", () => {
  it.each([
    ["new", false, NEW_HINT],
    ["new", true, NEW_HINT],
    ["resume", true, KEPT_HINT],
    ["resume", false, FOLDER_HINT],
  ] as const)("%s tab, kept %s", (tab, kept, hint) => {
    expect(pluginHint(tab, kept)).toBe(hint);
  });
});
