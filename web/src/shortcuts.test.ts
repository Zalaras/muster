// Pure matcher tests for shortcuts.ts. No jsdom is configured in
// this Vitest environment — matchShortcut only reads plain
// boolean/string properties off the event, so a cast plain object stands in for a real
// KeyboardEvent.
import { describe, expect, it } from "vitest";
import { chordLabel, matchShortcut, type ShortcutAction } from "./shortcuts";

interface FakeKeyInit {
  readonly code: string;
  readonly metaKey?: boolean;
  readonly altKey?: boolean;
  readonly shiftKey?: boolean;
  readonly ctrlKey?: boolean;
  readonly key?: string;
}

function keyEvent(init: FakeKeyInit): KeyboardEvent {
  return {
    code: init.code,
    metaKey: init.metaKey ?? false,
    altKey: init.altKey ?? false,
    shiftKey: init.shiftKey ?? false,
    ctrlKey: init.ctrlKey ?? false,
    key: init.key ?? "",
    // unit-lint: seam matchShortcut input, a plain record per kb:adr/shortcuts-match-event-code-in-pure-module
  } as unknown as KeyboardEvent;
}

describe("matchShortcut — bound chords (W1/W2/W3)", () => {
  it("returns new-session for Opt+Cmd+N (W1)", () => {
    expect(
      matchShortcut(keyEvent({ code: "KeyN", metaKey: true, altKey: true, key: "n" })),
    ).toEqual({
      type: "new-session",
    });
  });

  it.each([1, 2, 3, 4, 5, 6, 7, 8, 9])("returns focus-nth with n=%i for Opt+Cmd+%i (W2)", (n) => {
    expect(
      matchShortcut(
        keyEvent({
          code: `Digit${n}`,
          metaKey: true,
          altKey: true,
          key: String(n),
        }),
      ),
    ).toEqual({ type: "focus-nth", n });
  });

  it("returns focus-neediest for Opt+Cmd+0 (W3)", () => {
    expect(
      matchShortcut(keyEvent({ code: "Digit0", metaKey: true, altKey: true, key: "0" })),
    ).toEqual({
      type: "focus-neediest",
    });
  });

  it("returns new-group for Opt+Cmd+G (plan groups W11)", () => {
    expect(
      matchShortcut(keyEvent({ code: "KeyG", metaKey: true, altKey: true, key: "g" })),
    ).toEqual({ type: "new-group" });
  });

  it("returns find for Cmd+F (docs-search-bar W2)", () => {
    expect(matchShortcut(keyEvent({ code: "KeyF", metaKey: true, key: "f" }))).toEqual({
      type: "find",
    });
  });

  it("returns toggle-view for Cmd+\\ (unchanged binding, REQ-10)", () => {
    expect(matchShortcut(keyEvent({ code: "Backslash", metaKey: true, key: "\\" }))).toEqual({
      type: "toggle-view",
    });
  });

  it("returns launch-parent-dir for Cmd+ArrowUp (unchanged binding, REQ-10)", () => {
    expect(matchShortcut(keyEvent({ code: "ArrowUp", metaKey: true }))).toEqual({
      type: "launch-parent-dir",
    });
  });
});

describe("matchShortcut — bare Cmd chords no longer match (W4/W5, REQ-2)", () => {
  it("returns null for bare Cmd+N (W4) — the browser's own Cmd+N is left alone", () => {
    expect(matchShortcut(keyEvent({ code: "KeyN", metaKey: true, key: "n" }))).toBeNull();
  });

  it.each([0, 1, 2, 3, 4, 5, 6, 7, 8, 9])("returns null for bare Cmd+%i, no Opt held (W5)", (n) => {
    expect(
      matchShortcut(keyEvent({ code: `Digit${n}`, metaKey: true, key: String(n) })),
    ).toBeNull();
  });
});

describe("matchShortcut — Opt+Cmd+G matches only itself (plan groups W11)", () => {
  it("returns null for bare Cmd+G: the browser's own Find Next is left alone", () => {
    expect(matchShortcut(keyEvent({ code: "KeyG", metaKey: true, key: "g" }))).toBeNull();
  });

  it("returns null for Opt+Shift+Cmd+G: the browser's own Find Previous is left alone", () => {
    expect(
      matchShortcut(keyEvent({ code: "KeyG", metaKey: true, altKey: true, shiftKey: true })),
    ).toBeNull();
  });

  it("returns null for Ctrl+Opt+Cmd+G", () => {
    expect(
      matchShortcut(keyEvent({ code: "KeyG", metaKey: true, altKey: true, ctrlKey: true })),
    ).toBeNull();
  });

  it("matches on `code` when macOS delivers Opt+G as the dead-key glyph '©'", () => {
    expect(
      matchShortcut(keyEvent({ code: "KeyG", metaKey: true, altKey: true, key: "©" })),
    ).toEqual({ type: "new-group" });
  });
});

describe("matchShortcut — unbound codes and bare modifier keydowns", () => {
  it("returns null for a code that isn't in the binding table at all", () => {
    expect(matchShortcut(keyEvent({ code: "KeyA", metaKey: true, altKey: true }))).toBeNull();
  });

  it("returns null for NumpadDigit1 even with the bound modifiers held (edge case 11 — numpad is deliberately unbound)", () => {
    expect(matchShortcut(keyEvent({ code: "Numpad1", metaKey: true, altKey: true }))).toBeNull();
  });

  it("returns null for a bare modifier keydown (MetaLeft) even though metaKey reads true on it", () => {
    expect(matchShortcut(keyEvent({ code: "MetaLeft", metaKey: true }))).toBeNull();
  });

  it("returns null for every binding's code with no modifiers held at all", () => {
    expect(matchShortcut(keyEvent({ code: "KeyN" }))).toBeNull();
    expect(matchShortcut(keyEvent({ code: "KeyG" }))).toBeNull();
    expect(matchShortcut(keyEvent({ code: "Digit1" }))).toBeNull();
    expect(matchShortcut(keyEvent({ code: "Backslash" }))).toBeNull();
    expect(matchShortcut(keyEvent({ code: "ArrowUp" }))).toBeNull();
  });
});

// `matchShortcut` returns non-null iff the event is exactly one of the bound
// chords. For each bound chord, every one of the 15 *other* modifier signatures must
// return null — only the exact signature matches. Written as a loop over all 16
// signatures per chord (the plan requires this, not "a handful of cases").
//
// This table is an independent transcription of the plan's Binding Table, not a read of
// shortcuts.ts's internal BINDINGS constant — the point of the test is to catch the
// table drifting from the plan, so it must not share data with the implementation.
const BOUND_CHORDS: ReadonlyArray<{
  readonly code: string;
  readonly meta: boolean;
  readonly alt: boolean;
  readonly shift: boolean;
  readonly ctrl: boolean;
  readonly action: ShortcutAction;
}> = [
  {
    code: "KeyN",
    meta: true,
    alt: true,
    shift: false,
    ctrl: false,
    action: { type: "new-session" },
  },
  {
    code: "KeyG",
    meta: true,
    alt: true,
    shift: false,
    ctrl: false,
    action: { type: "new-group" },
  },
  {
    code: "Backslash",
    meta: true,
    alt: false,
    shift: false,
    ctrl: false,
    action: { type: "toggle-view" },
  },
  {
    code: "ArrowUp",
    meta: true,
    alt: false,
    shift: false,
    ctrl: false,
    action: { type: "launch-parent-dir" },
  },
  {
    code: "Digit0",
    meta: true,
    alt: true,
    shift: false,
    ctrl: false,
    action: { type: "focus-neediest" },
  },
  {
    code: "KeyF",
    meta: true,
    alt: false,
    shift: false,
    ctrl: false,
    action: { type: "find" },
  },
  ...[1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => ({
    code: `Digit${n}`,
    meta: true,
    alt: true,
    shift: false,
    ctrl: false,
    action: { type: "focus-nth", n } as ShortcutAction,
  })),
];

const BOOLS = [true, false] as const;

/** All sixteen on/off combinations of the four modifiers, in meta-alt-shift-ctrl order —
 * the same order the four nested loops used to walk, flattened so the grid is one list
 * rather than a four-deep nest. */
const MODIFIER_COMBOS = BOOLS.flatMap((metaKey) =>
  BOOLS.flatMap((altKey) =>
    BOOLS.flatMap((shiftKey) => BOOLS.map((ctrlKey) => ({ metaKey, altKey, shiftKey, ctrlKey }))),
  ),
);

/** One cell of the modifier grid below: the chord matches iff every one of the four
 * modifiers matches the binding exactly. Lives at module scope, not inside the
 * five nested loops, so the assertion reads at zero nesting. */
function expectExactModifierMatch(
  bound: (typeof BOUND_CHORDS)[number],
  mods: {
    metaKey: boolean;
    altKey: boolean;
    shiftKey: boolean;
    ctrlKey: boolean;
  },
  isExact: boolean,
): void {
  const result = matchShortcut(keyEvent({ code: bound.code, ...mods }));
  if (isExact) {
    expect(result).toEqual(bound.action);
  } else {
    expect(result).toBeNull();
  }
}

describe("matchShortcut — INV-2 exact modifier match (W6)", () => {
  for (const bound of BOUND_CHORDS) {
    describe(`${bound.code} bound at meta=${bound.meta} alt=${bound.alt} shift=${bound.shift} ctrl=${bound.ctrl}`, () => {
      for (const mods of MODIFIER_COMBOS) {
        const isExact =
          mods.metaKey === bound.meta &&
          mods.altKey === bound.alt &&
          mods.shiftKey === bound.shift &&
          mods.ctrlKey === bound.ctrl;
        const outcome = isExact ? "matches" : "null";
        it(`meta=${mods.metaKey} alt=${mods.altKey} shift=${mods.shiftKey} ctrl=${mods.ctrlKey} -> ${outcome}`, () => {
          expectExactModifierMatch(bound, mods, isExact);
        });
      }
    });
  }
});

// The dead-key problem (edge case 1): on macOS, Opt+N delivers `key: "˜"` and Opt+1
// delivers `key: "¡"` — never "n" or "1". Playwright cannot emulate this transform
// (`press("Alt+Meta+Digit1")` delivers `key: "1"`), so this is the only place in the
// suite that can prove the matcher is `code`-based rather than incidentally working
// because tests always send a plausible `key`.
describe("matchShortcut — macOS Opt dead-key proof (W16)", () => {
  it("matches Opt+Cmd+N when `key` carries the dead-key glyph '˜' instead of 'n'", () => {
    expect(
      matchShortcut(keyEvent({ code: "KeyN", metaKey: true, altKey: true, key: "˜" })),
    ).toEqual({
      type: "new-session",
    });
  });

  it("matches Opt+Cmd+1 when `key` carries the dead-key glyph '¡' instead of '1'", () => {
    expect(
      matchShortcut(keyEvent({ code: "Digit1", metaKey: true, altKey: true, key: "¡" })),
    ).toEqual({
      type: "focus-nth",
      n: 1,
    });
  });

  it("matches Opt+Cmd+0 when `key` carries the dead-key glyph 'º' instead of '0'", () => {
    expect(
      matchShortcut(keyEvent({ code: "Digit0", metaKey: true, altKey: true, key: "º" })),
    ).toEqual({
      type: "focus-neediest",
    });
  });

  it("matches even when `key` is empty (some synthetic/older events never populate it)", () => {
    expect(matchShortcut(keyEvent({ code: "KeyN", metaKey: true, altKey: true, key: "" }))).toEqual(
      {
        type: "new-session",
      },
    );
  });
});

describe("chordLabel", () => {
  it.each([
    ["new-group", "⌥⌘G"],
    ["new-session", "⌥⌘N"],
    ["launch-parent-dir", "⌘↑"],
    ["toggle-view", "⌘\\"],
    ["focus-neediest", "⌥⌘0"],
    ["find", "⌘F"],
    ["no-such-action", ""],
    ["", ""],
  ])("chordLabel derives every shown chord from the binding table: %j", (type, label) => {
    expect(chordLabel(type)).toBe(label);
  });
});
