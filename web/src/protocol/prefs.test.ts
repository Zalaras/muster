import { describe, expect, it } from "vitest";
import { parseMessage } from "./messages";
import { validSnapshot } from "./wirefixtures";

describe("parsePrefs — railSort (plan order-sidebar REQ-5 / kb:anchor/prefs.put)", () => {
  it("defaults a missing railSort to 'manual' (pre-plan daemon payload)", () => {
    const snapshot = {
      ...validSnapshot,
      prefs: { view: "focus", density: "2x2", usageModel: "Fable" },
    };
    expect(parseMessage(snapshot)).toEqual({
      ...snapshot,
      prefs: {
        ...snapshot.prefs,
        railSort: "manual",
        theme: "follow",
        updateCheck: true,
        railDensity: "comfortable",
        railActivity: "turn",
        hideEnded: false,
        notifications: validSnapshot.prefs.notifications,
      },
    });
  });

  it("parses an explicit railSort of 'attention'", () => {
    const snapshot = { ...validSnapshot, prefs: { ...validSnapshot.prefs, railSort: "attention" } };
    expect(parseMessage(snapshot)).toEqual(snapshot);
  });

  it("rejects a railSort value outside the manual|attention enum", () => {
    const snapshot = { ...validSnapshot, prefs: { ...validSnapshot.prefs, railSort: "priority" } };
    expect(parseMessage(snapshot)).toBeNull();
  });

  it("rejects a non-string railSort", () => {
    const snapshot = { ...validSnapshot, prefs: { ...validSnapshot.prefs, railSort: 1 } };
    expect(parseMessage(snapshot)).toBeNull();
  });
});
// (kb:anchor/prefs.put) Same missing-key-defaults /
// out-of-enum-rejects shape as railSort above — an older daemon payload (no
// railDensity/railActivity keys at all) must still parse, defaulting to the daemon's own
// documented defaults ("comfortable"/"turn").
describe("parsePrefs — railDensity (plan rail-card-improvements / kb:anchor/prefs.put)", () => {
  it("defaults a missing railDensity to 'comfortable' (pre-plan daemon payload)", () => {
    const { railDensity, ...restPrefs } = validSnapshot.prefs;
    const snapshot = { ...validSnapshot, prefs: restPrefs };
    expect(parseMessage(snapshot)).toEqual({
      ...snapshot,
      prefs: { ...restPrefs, railDensity: "comfortable" },
    });
  });

  it.each(["compact", "comfortable", "expanded"] as const)(
    "parses an explicit railDensity of '%s'",
    (railDensity) => {
      const snapshot = { ...validSnapshot, prefs: { ...validSnapshot.prefs, railDensity } };
      expect(parseMessage(snapshot)).toEqual(snapshot);
    },
  );

  it("rejects a railDensity value outside the compact|comfortable|expanded enum", () => {
    const snapshot = { ...validSnapshot, prefs: { ...validSnapshot.prefs, railDensity: "cosy" } };
    expect(parseMessage(snapshot)).toBeNull();
  });

  it("rejects a non-string railDensity", () => {
    const snapshot = { ...validSnapshot, prefs: { ...validSnapshot.prefs, railDensity: 1 } };
    expect(parseMessage(snapshot)).toBeNull();
  });
});
describe("parsePrefs — railActivity (plan rail-card-improvements / kb:anchor/prefs.put)", () => {
  it("defaults a missing railActivity to 'turn' (pre-plan daemon payload)", () => {
    const { railActivity, ...restPrefs } = validSnapshot.prefs;
    const snapshot = { ...validSnapshot, prefs: restPrefs };
    expect(parseMessage(snapshot)).toEqual({
      ...snapshot,
      prefs: { ...restPrefs, railActivity: "turn" },
    });
  });

  it.each(["turn", "prompt", "reply", "both"] as const)(
    "parses an explicit railActivity of '%s'",
    (railActivity) => {
      const snapshot = { ...validSnapshot, prefs: { ...validSnapshot.prefs, railActivity } };
      expect(parseMessage(snapshot)).toEqual(snapshot);
    },
  );

  it("rejects a railActivity value outside the turn|prompt|reply|both enum", () => {
    const snapshot = {
      ...validSnapshot,
      prefs: { ...validSnapshot.prefs, railActivity: "summary" },
    };
    expect(parseMessage(snapshot)).toBeNull();
  });

  it("rejects a non-string railActivity", () => {
    const snapshot = { ...validSnapshot, prefs: { ...validSnapshot.prefs, railActivity: 1 } };
    expect(parseMessage(snapshot)).toBeNull();
  });
});
describe("parseMessage — prefs (the PUT /api/prefs echo broadcast)", () => {
  const validPrefsMessage = {
    type: "prefs",
    prefs: {
      view: "tiles",
      density: "3x2",
      usageModel: "Fable",
      railSort: "manual",
      theme: "follow",
      updateCheck: true,
      railDensity: "comfortable",
      railActivity: "turn",
      hideEnded: false,
      notifications: validSnapshot.prefs.notifications,
    },
  };

  it("parses a fully-populated prefs message", () => {
    expect(parseMessage(validPrefsMessage)).toEqual(validPrefsMessage);
  });

  it("rejects a prefs message missing the prefs field", () => {
    expect(parseMessage({ type: "prefs" })).toBeNull();
  });

  it("rejects a prefs message whose density is invalid", () => {
    expect(parseMessage({ type: "prefs", prefs: { view: "focus", density: "1x1" } })).toBeNull();
  });

  it("rejects a prefs message whose prefs is not an object", () => {
    expect(parseMessage({ type: "prefs", prefs: "tiles" })).toBeNull();
  });

  it("ignores unknown fields inside prefs (additive evolution)", () => {
    const message = { type: "prefs", prefs: { view: "focus", density: "2x2", futureField: 1 } };
    expect(parseMessage(message)).toEqual({
      type: "prefs",
      prefs: {
        view: "focus",
        density: "2x2",
        usageModel: "Fable",
        railSort: "manual",
        theme: "follow",
        updateCheck: true,
        railDensity: "comfortable",
        railActivity: "turn",
        hideEnded: false,
        notifications: validSnapshot.prefs.notifications,
      },
    });
  });
});
describe("parsePrefs — theme (plan new-ui-design-colors REQ-19, W7)", () => {
  it("defaults a missing theme key to 'follow' (pre-plan daemon payload)", () => {
    const snapshot = {
      ...validSnapshot,
      prefs: { view: "focus", density: "2x2", usageModel: "Fable", railSort: "manual" },
    };
    expect(parseMessage(snapshot)).toEqual({
      ...snapshot,
      prefs: {
        ...snapshot.prefs,
        theme: "follow",
        updateCheck: true,
        railDensity: "comfortable",
        railActivity: "turn",
        hideEnded: false,
        notifications: validSnapshot.prefs.notifications,
      },
    });
  });

  it("parses an explicit opaque theme name unchanged (the daemon treats it as opaque, kb:anchor/prefs.put)", () => {
    const snapshot = { ...validSnapshot, prefs: { ...validSnapshot.prefs, theme: "dark" } };
    expect(parseMessage(snapshot)).toEqual(snapshot);
  });

  it("rejects a non-string theme", () => {
    const snapshot = { ...validSnapshot, prefs: { ...validSnapshot.prefs, theme: 42 } };
    expect(parseMessage(snapshot)).toBeNull();
  });

  it("rejects a null theme (the field is required and string, never nullable)", () => {
    const snapshot = { ...validSnapshot, prefs: { ...validSnapshot.prefs, theme: null } };
    expect(parseMessage(snapshot)).toBeNull();
  });
});
describe("parsePrefs — updateCheck (plan auto-update REQ-1 / kb:anchor/prefs.put, W6)", () => {
  it("defaults a missing updateCheck key to true (pre-plan daemon payload, the daemon's own documented default)", () => {
    const { updateCheck, ...restPrefs } = validSnapshot.prefs;
    void updateCheck;
    const snapshot = { ...validSnapshot, prefs: restPrefs };
    expect(parseMessage(snapshot)).toEqual({
      ...validSnapshot,
      prefs: { ...restPrefs, updateCheck: true },
    });
  });

  it("parses an explicit updateCheck: false", () => {
    const snapshot = { ...validSnapshot, prefs: { ...validSnapshot.prefs, updateCheck: false } };
    expect(parseMessage(snapshot)).toEqual(snapshot);
  });

  it("parses an explicit updateCheck: true unchanged", () => {
    const snapshot = { ...validSnapshot, prefs: { ...validSnapshot.prefs, updateCheck: true } };
    expect(parseMessage(snapshot)).toEqual(snapshot);
  });

  it("rejects a non-boolean updateCheck", () => {
    const snapshot = { ...validSnapshot, prefs: { ...validSnapshot.prefs, updateCheck: "true" } };
    expect(parseMessage(snapshot)).toBeNull();
  });

  it("rejects a null updateCheck (the field is required and boolean when present, never nullable)", () => {
    const snapshot = { ...validSnapshot, prefs: { ...validSnapshot.prefs, updateCheck: null } };
    expect(parseMessage(snapshot)).toBeNull();
  });
});

// hideEnded (kb:anchor/prefs.put): default false for an older daemon, boolean when present.
describe("parsePrefs — hideEnded (plan grouped-tile-view REQ-21)", () => {
  it("defaults a missing hideEnded to false (pre-plan daemon payload)", () => {
    const { hideEnded, ...restPrefs } = validSnapshot.prefs;
    void hideEnded;
    expect(parseMessage({ ...validSnapshot, prefs: restPrefs })).toEqual(validSnapshot);
  });

  it.each([true, false])("parses an explicit hideEnded of %s", (hideEnded) => {
    const snapshot = { ...validSnapshot, prefs: { ...validSnapshot.prefs, hideEnded } };
    expect(parseMessage(snapshot)).toEqual(snapshot);
  });

  it.each([
    ["string", "true"],
    ["null", null],
    ["number", 1],
  ])("rejects a %s hideEnded", (_name, hideEnded) => {
    const snapshot = { ...validSnapshot, prefs: { ...validSnapshot.prefs, hideEnded } };
    expect(parseMessage(snapshot)).toBeNull();
  });
});
