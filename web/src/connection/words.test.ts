import { describe, expect, it } from "vitest";
import { describeConnectionHealth } from "../features/connectionhealth";
import { diffErrorText } from "../features/diffbutton";
import { unsavedStatus, windowStatus } from "../features/notesview";
import { deriveNotice } from "../reader/notice";
import { NOT_SAVED } from "../render/diffcomment";
import { CONNECTING_WORD, RECONNECTING_WORD, UNREACHABLE } from "./words";

describe("the agreed words", () => {
  it.each([
    ["CONNECTING_WORD", CONNECTING_WORD, "connecting…"],
    ["RECONNECTING_WORD", RECONNECTING_WORD, "reconnecting…"],
    ["UNREACHABLE", UNREACHABLE, "musterd unreachable"],
  ])("%s", (_name, word, text) => {
    expect(word).toBe(text);
  });
});

describe("every surface's connection text is built on the owner's words", () => {
  it.each<[string, string, "contains" | "equals", string]>([
    [
      "reader, lost connection",
      deriveNotice("reconnecting", null, false, null) ?? "",
      "contains",
      UNREACHABLE,
    ],
    [
      "note window, lost connection",
      windowStatus("reconnecting", false).text,
      "contains",
      UNREACHABLE,
    ],
    ["note window, failed save", unsavedStatus(true), "contains", UNREACHABLE],
    [
      "masthead down title",
      describeConnectionHealth("reconnecting", null).title,
      "contains",
      UNREACHABLE,
    ],
    [
      "diff load error",
      diffErrorText({ code: "network_error", message: "x" }),
      "contains",
      UNREACHABLE,
    ],
    ["diff comment not saved", NOT_SAVED, "contains", UNREACHABLE],
    [
      "reader before first hello",
      deriveNotice("connecting", null, false, null) ?? "",
      "equals",
      CONNECTING_WORD,
    ],
    [
      "note window before first hello",
      windowStatus("connecting", false).text,
      "equals",
      CONNECTING_WORD,
    ],
    [
      "masthead connecting",
      describeConnectionHealth("connecting", null).word,
      "equals",
      CONNECTING_WORD,
    ],
    [
      "masthead down",
      describeConnectionHealth("reconnecting", null).word,
      "equals",
      RECONNECTING_WORD,
    ],
    [
      "masthead updating",
      describeConnectionHealth("reconnecting", { neutral: false }).word,
      "equals",
      RECONNECTING_WORD,
    ],
  ])("%s", (_name, text, how, word) => {
    if (how === "equals") expect(text).toBe(word);
    else expect(text).toContain(word);
  });
});
