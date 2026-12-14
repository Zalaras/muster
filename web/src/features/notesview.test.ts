import { describe, expect, it } from "vitest";
import type { ConnectionStatus } from "../app";
import { adoptIncoming, unsavedStatus, windowStatus } from "./notesview";

describe("windowStatus", () => {
  it.each<[string, ConnectionStatus, boolean, string, string]>([
    ["failed save beats connected", "connected", true, "unsaved, musterd unreachable", "warn"],
    [
      "failed save beats reconnecting",
      "reconnecting",
      true,
      "unsaved, musterd unreachable",
      "warn",
    ],
    ["failed save beats connecting", "connecting", true, "unsaved, musterd unreachable", "warn"],
    [
      "reconnecting reads musterd unreachable",
      "reconnecting",
      false,
      "musterd unreachable",
      "warn",
    ],
    ["before first hello reads connecting", "connecting", false, "connecting…", "info"],
    ["connected and saved is empty", "connected", false, "", "warn"],
  ])("%s", (_label, connection, failed, text, kind) => {
    expect(windowStatus(connection, failed)).toEqual({ text, kind });
  });
});

describe("adoptIncoming", () => {
  it.each([
    ["not editing: the incoming text replaces the shown text", "old", "new", false, "new"],
    ["editing: the shown text stays", "mine, half typed", "theirs", true, "mine, half typed"],
    ["not editing: an incoming clear replaces", "old", "", false, ""],
    ["editing: an incoming clear is ignored", "typing", "", true, "typing"],
    ["not editing: identical text stays", "same", "same", false, "same"],
  ])("%s", (_label, shown, incoming, editing, expected) => {
    expect(adoptIncoming(shown, incoming, editing)).toBe(expected);
  });
});

describe("unsavedStatus", () => {
  it("reads the warning text iff the latest save failed to reach musterd", () => {
    expect(unsavedStatus(true)).toBe("unsaved, musterd unreachable");
  });

  it("is empty once a later save succeeded (or none failed)", () => {
    expect(unsavedStatus(false)).toBe("");
  });
});
