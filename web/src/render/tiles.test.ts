// buildTile clones real `<template>` DOM (`#tile-template`) — per docs/conventions.md that's
// Playwright's / the render tier's job. This file covers the paths that never touch a template:
// renderTileGeometry, renderTileDiff and updateTile (pure element mutation on an already-built
// TileRefs/chrome — no cloning, no re-parenting; existing nodes are mutated in place rather than
// the chrome being rebuilt).
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Session } from "../protocol/session";
import type { RenameEditorController } from "./rename";
import type { SurfaceSegmentRefs } from "./surfaceseg";
import {
  renderTileDiff,
  renderTileGeometry,
  updateTile,
  type TileChromeContext,
  type TileRefs,
} from "./tiles";
import { makeSession as sharedSession } from "../sessions/testfixtures";

function fakeElement(): HTMLElement {
  const attrs = new Map<string, string>();
  const classes = new Set<string>();
  return {
    textContent: "",
    className: "",
    title: "",
    hidden: false,
    disabled: false,
    firstChild: null,
    dataset: {},
    classList: {
      add: (name: string) => classes.add(name),
      remove: (name: string) => classes.delete(name),
    },
    getAttribute: (name: string) => attrs.get(name) ?? null,
    setAttribute: (name: string, value: string) => attrs.set(name, value),
    replaceChildren(text?: string) {
      (this as unknown as { textContent: string }).textContent = text ?? "";
    },
    querySelector: () => null,
    remove: () => {},
    append: () => {},
  } as unknown as HTMLElement;
}

/** An element whose `querySelector` resolves the given selectors. */
function withChildren(children: Record<string, HTMLElement>): HTMLElement {
  const el = fakeElement();
  (el as unknown as { querySelector: (s: string) => HTMLElement | null }).querySelector = (
    selector: string,
  ) => children[selector] ?? null;
  return el;
}

/** `.nm`'s real shape: a wrapper with no text of its
 * own, holding one `button.rename` child whose text `updateTileChrome` writes (see
 * render/tiles.ts's `updateTileChrome`, which reads `nameEl.dataset["editing"]` and
 * writes `nameEl.querySelector("button.rename")`'s textContent, never `.nm`'s own). This
 * fake's `textContent` getter proxies to that button, mirroring real `HTMLElement`
 * behaviour (a parent's `.textContent` aggregates its descendants') so every existing
 * `root.querySelector(".nm")?.textContent` assertion below keeps working unchanged. */
function fakeNameEl(): HTMLElement {
  const button = { textContent: "" } as unknown as HTMLElement;
  return {
    className: "",
    hidden: false,
    dataset: {} as Record<string, string | undefined>,
    replaceChildren: () => {},
    querySelector: (selector: string) => (selector === "button.rename" ? button : null),
    get textContent(): string {
      return button.textContent as string;
    },
  } as unknown as HTMLElement;
}

/** A minimal `SurfaceSegmentRefs` fake — no test in this file asserts on the surface
 * segment itself (render/surfaceseg.test.ts owns `updateSurfaceSegment`'s own contract);
 * `TileRefs.surfaceSegment` just needs to exist, since neither `updateTile` nor
 * `renderTileGeometry` reads it (only `features/tiles.ts`'s own render pass does). */
function fakeSurfaceSegmentRefs(): SurfaceSegmentRefs {
  return {
    root: fakeElement(),
    claudeBtn: fakeElement() as unknown as HTMLButtonElement,
    shellBtn: fakeElement() as unknown as HTMLButtonElement,
    docsBtn: fakeElement() as unknown as HTMLButtonElement,
    terminalsBtn: fakeElement() as unknown as HTMLButtonElement,
    countEl: fakeElement(),
    shellActEl: fakeElement(),
  };
}

/** Every `TileRefs` fixture in this file, in one place — `root` and `rename` are the only
 * fields most tests vary; the rest are inert fakes `updateTile` reads or writes by selector
 * (`.rf` in the location block, `.ig-name` in the group control). */
function fakeTileRefs(
  root: HTMLElement = fakeElement(),
  rename?: RenameEditorController,
): TileRefs {
  return {
    root,
    bodySlot: fakeElement(),
    geoEl: fakeElement(),
    markerEl: fakeElement(),
    noteGlyph: fakeElement() as HTMLButtonElement,
    locationEl: withChildren({ ".rf": fakeElement() }),
    modelBtn: fakeElement() as HTMLButtonElement,
    groupBtn: withChildren({ ".ig-name": fakeElement() }) as HTMLButtonElement,
    maximiseBtn: fakeElement() as HTMLButtonElement,
    moreBtn: fakeElement() as HTMLButtonElement,
    diffBtn: fakeElement() as HTMLButtonElement,
    rename: rename ?? fakeRenameController().controller,
    surfaceSegment: fakeSurfaceSegmentRefs(),
  };
}

/** Review Minor 3: `updateTile` now asks `refs.rename?.isEditing()` instead of reading
 * `.nm`'s `data-editing` DOM attribute — this fixture stands in for a tile's real
 * `RenameEditorController` (attached by `buildTile` in production), with a mutable
 * `setEditing` escape hatch so a test can flip it mid-sequence the same way an editor's
 * own `open()`/`closeEditor()` would. `open`/`cancel`/`setEnabled`/`dispose` are no-ops —
 * `updateTile` never calls them. */
function fakeRenameController(initialEditing = false): {
  controller: RenameEditorController;
  setEditing: (editing: boolean) => void;
} {
  let editing = initialEditing;
  return {
    controller: {
      open: () => {},
      cancel: () => {},
      isEditing: () => editing,
      setEnabled: () => {},
      dispose: () => {},
    },
    setEditing: (value: boolean) => {
      editing = value;
    },
  };
}

// The model button's effort span is created with `document.createElement`; this environment has
// no DOM, so a stub hands back a fake element.
beforeEach(() => {
  vi.stubGlobal("document", { createElement: () => fakeElement() });
});
afterEach(() => {
  vi.unstubAllGlobals();
});

const NOW = new Date("2026-08-22T00:00:10Z");

/** The per-pass chrome context; a test overrides only what it is about. */
function ctxOf(overrides: Partial<TileChromeContext> = {}): TileChromeContext {
  return {
    now: NOW,
    connected: true,
    groupLabel: "no group",
    maximised: false,
    active: false,
    ...overrides,
  };
}

/** An untitled session in bob's checkout; each test overrides only what it is about. */
function makeSession(overrides: Partial<Session> & { id: number }): Session {
  return sharedSession({
    title: null,
    directory: "/Users/bob/code/muster",
    ...overrides,
  });
}

/** A root whose `.querySelector` resolves the chrome selectors `updateTileChrome` mutates,
 * backed by plain fake elements — no real DOM/template involved. */
function fakeTileRoot(): HTMLElement & { className: string } {
  const srOnly = fakeElement();
  const byClass: Record<string, HTMLElement> = {
    ".nm": fakeNameEl(),
    ".chip-danger": fakeElement(),
    ".wh-claude": withChildren({ ".sr-only": srOnly }),
    ".ctxinfo": fakeElement(),
    ".tm": fakeElement(),
    ".sdot": fakeElement(),
    ".tstate": fakeElement(),
  };
  return withChildren(byClass) as HTMLElement & { className: string };
}

function find(root: HTMLElement, selector: string): HTMLElement {
  return root.querySelector(selector) as HTMLElement;
}

describe("renderTileGeometry — REQ-15's tile footer: real geometry + live/stopped marker driven by `alive`, not geometry nullability (review m2-terminal Critical 5)", () => {
  it("renders cols×rows and the 'live' marker when alive and geometry is present", () => {
    const refs = fakeTileRefs();
    renderTileGeometry(refs, true, { cols: 100, rows: 30 });
    expect(refs.geoEl.textContent).toBe("100×30");
    expect(refs.markerEl.textContent).toBe("live");
    expect(refs.markerEl.className).toBe("marker live");
  });

  it("renders an empty geometry string and the 'stopped' marker when not alive and geometry is null (the surface never attached)", () => {
    const refs = fakeTileRefs();
    renderTileGeometry(refs, false, null);
    expect(refs.geoEl.textContent).toBe("");
    expect(refs.markerEl.textContent).toBe("stopped");
    expect(refs.markerEl.className).toBe("marker");
  });

  it("renders the 'stopped' marker even though geometry is still non-null — a session that died while its tile was live must not keep reading 'live' off its last-known geometry", () => {
    const refs = fakeTileRefs();
    renderTileGeometry(refs, false, { cols: 100, rows: 30 });
    expect(refs.geoEl.textContent).toBe("100×30");
    expect(refs.markerEl.textContent).toBe("stopped");
    expect(refs.markerEl.className).toBe("marker");
  });

  it("renders the 'live' marker even though geometry is null — alive is the sole source of truth, not geometry presence", () => {
    const refs = fakeTileRefs();
    renderTileGeometry(refs, true, null);
    expect(refs.geoEl.textContent).toBe("");
    expect(refs.markerEl.textContent).toBe("live");
    expect(refs.markerEl.className).toBe("marker live");
  });
});

describe("updateTile — note glyph (kb:spec/notes)", () => {
  it.each([
    ["no note", null, "ng"],
    ["a note", "## Where I am", "ng has"],
    ["a blank-looking note kept verbatim", "  ", "ng has"],
  ])("%s", (_label, note, className) => {
    const refs = fakeTileRefs(fakeTileRoot());
    updateTile(refs, makeSession({ id: 1, note }), ctxOf());
    expect(refs.noteGlyph.className).toBe(className);
  });

  it("clears the glyph's filled state again when the note is removed", () => {
    const refs = fakeTileRefs(fakeTileRoot());
    updateTile(refs, makeSession({ id: 1, note: "x" }), ctxOf());
    updateTile(refs, makeSession({ id: 1, note: null }), ctxOf());
    expect(refs.noteGlyph.className).toBe("ng");
  });
});

describe("updateTile — refreshes existing chrome in place, never touches bodySlot (review m2-terminal Critical 2)", () => {
  it("writes the shared view-model's title, location, context, state and class onto the existing nodes", () => {
    const root = fakeTileRoot();
    const refs = fakeTileRefs(root);
    updateTile(refs, makeSession({ id: 1, title: "fix the thing", state: "working" }), ctxOf());

    expect(find(root, ".nm").textContent).toBe("fix the thing");
    expect(find(refs.locationEl, ".rf").textContent).toBe("muster");
    expect(find(root, ".ctxinfo").textContent).toBe("ctx unknown");
    expect(find(root, ".tstate").textContent).toBe("working");
    expect(root.className).toBe("tile s-work");
  });

  it("re-derives everything fresh on every call, so a stale title/state is overwritten", () => {
    const root = fakeTileRoot();
    const refs = fakeTileRefs(root);
    updateTile(refs, makeSession({ id: 1, title: "first", state: "idle" }), ctxOf());
    expect(find(root, ".nm").textContent).toBe("first");
    expect(root.className).toBe("tile s-idle");

    updateTile(refs, makeSession({ id: 1, title: "second", state: "needs_input" }), ctxOf());
    expect(find(root, ".nm").textContent).toBe("second");
    expect(root.className).toBe("tile s-blocked");
  });

  it("never touches bodySlot (the mounted surface's container)", () => {
    const refs = fakeTileRefs(fakeTileRoot());
    updateTile(refs, makeSession({ id: 1 }), ctxOf());
    expect(refs.bodySlot.textContent).toBe("");
    expect(refs.bodySlot.className).toBe("");
  });
});

describe("updateTile — class and controls follow the pass context (REQ-23, REQ-24)", () => {
  it.each([
    ["active", { active: true }, "tile s-idle active"],
    ["not active", { active: false }, "tile s-idle"],
  ])("%s tile", (_n, ctx, want) => {
    const root = fakeTileRoot();
    updateTile(fakeTileRefs(root), makeSession({ id: 1 }), ctxOf(ctx));
    expect(root.className).toBe(want);
  });

  it("an ended session reads `ended` in the header state word and carries the ended class", () => {
    const root = fakeTileRoot();
    updateTile(
      fakeTileRefs(root),
      makeSession({ id: 1, alive: false, endedAt: "2026-08-22T00:00:00Z" }),
      ctxOf(),
    );
    expect(find(root, ".tstate").textContent).toBe("ended");
    expect(root.className).toContain(" ended");
  });

  it("the group control carries the pass's label", () => {
    const refs = fakeTileRefs(fakeTileRoot());
    updateTile(refs, makeSession({ id: 1 }), ctxOf({ groupLabel: "Infra" }));
    expect(find(refs.groupBtn, ".ig-name").textContent).toBe("Infra");
  });

  it.each([
    [false, "Maximise", "⤢"],
    [true, "Back to the grid", "⤡"],
  ])("maximised=%s labels the button %s", (maximised, label, glyph) => {
    const refs = fakeTileRefs(fakeTileRoot());
    updateTile(refs, makeSession({ id: 1 }), ctxOf({ maximised }));
    expect(refs.maximiseBtn.getAttribute("aria-label")).toBe(label);
    expect(refs.maximiseBtn.textContent).toBe(glyph);
  });

  it("disables the group control while the daemon is down and enables it again on reconnect", () => {
    const refs = fakeTileRefs(fakeTileRoot());
    updateTile(refs, makeSession({ id: 1 }), ctxOf({ connected: false }));
    expect(refs.groupBtn.disabled).toBe(true);
    updateTile(refs, makeSession({ id: 1 }), ctxOf({ connected: true }));
    expect(refs.groupBtn.disabled).toBe(false);
  });

  it.each([
    ["bypass mode shows the danger chip", "bypassPermissions", false],
    ["default mode hides it", "default", true],
  ])("%s", (_n, value, hidden) => {
    const root = fakeTileRoot();
    updateTile(
      fakeTileRefs(root),
      makeSession({ id: 1, permissionMode: { value, source: "seed" } }),
      ctxOf(),
    );
    expect(find(root, ".chip-danger").hidden).toBe(hidden);
  });
});

describe("updateTile — Claude-location `↳` marker (REQ-14)", () => {
  const markerOf = (root: HTMLElement) => ({
    hidden: find(root, ".wh-claude").hidden,
    text: find(find(root, ".wh-claude"), ".sr-only").textContent,
  });

  it.each([
    ["not moved: hidden and empty", undefined, { hidden: true, text: "" }],
    [
      "moved to a non-git directory: shown with its text",
      { directory: "/tmp/scratch", repo: null },
      { hidden: false, text: "Claude is in /tmp/scratch" },
    ],
  ])("%s", (_n, claudeLocation, want) => {
    const root = fakeTileRoot();
    updateTile(
      fakeTileRefs(root),
      makeSession({ id: 1, claudeLocation: claudeLocation ?? null }),
      ctxOf(),
    );
    expect(markerOf(root)).toEqual(want);
  });

  it("hides the marker again once the session returns to the launch checkout", () => {
    const root = fakeTileRoot();
    const refs = fakeTileRefs(root);
    updateTile(
      refs,
      makeSession({ id: 1, claudeLocation: { directory: "/tmp/scratch", repo: null } }),
      ctxOf(),
    );
    updateTile(refs, makeSession({ id: 1 }), ctxOf());
    expect(markerOf(root)).toEqual({ hidden: true, text: "" });
  });
});

describe("updateTile — the model button reads the model, `unknown` before one is known (REQ-24)", () => {
  it("writes the model's display name as the button's text", () => {
    const refs = fakeTileRefs(fakeTileRoot());
    updateTile(
      refs,
      makeSession({ id: 1, model: { id: "claude-opus-4-7", displayName: "Opus 4.7" } }),
      ctxOf(),
    );
    expect(refs.modelBtn.textContent).toBe("Opus 4.7");
  });

  it("reads the word unknown, never blank, for a null model", () => {
    const refs = fakeTileRefs(fakeTileRoot());
    updateTile(refs, makeSession({ id: 1, model: null }), ctxOf());
    expect(refs.modelBtn.textContent).toBe("unknown");
  });
});

describe("updateTile — the state dot's title is the state badge word, so a hover explains the colour", () => {
  it.each([
    ["started", "started"],
    ["planning", "planning"],
    ["working", "working"],
    ["needs_input", "needs input"],
    ["failed", "failed"],
    ["idle", "idle"],
  ] as const)("state %s reads %s", (state, word) => {
    const root = fakeTileRoot();
    updateTile(fakeTileRefs(root), makeSession({ id: 1, state }), ctxOf());
    expect(find(root, ".sdot").title).toBe(word);
  });

  it("updates on every pass, so a stale word doesn't linger after a transition", () => {
    const root = fakeTileRoot();
    const refs = fakeTileRefs(root);
    updateTile(refs, makeSession({ id: 1, state: "working" }), ctxOf());
    updateTile(refs, makeSession({ id: 1, state: "needs_input" }), ctxOf());
    expect(find(root, ".sdot").title).toBe("needs input");
  });
});

// The 1s render tick must leave an open rename field's value untouched: `updateTile` asks the
// tile's own `refs.rename.isEditing()`.
describe("updateTile — skips the title write while refs.rename.isEditing() is true (W12)", () => {
  it("leaves the rename button's text untouched while an edit is open, then writes once it closes", () => {
    const root = fakeTileRoot();
    const { controller, setEditing } = fakeRenameController();
    const refs = fakeTileRefs(root, controller);
    updateTile(refs, makeSession({ id: 1, title: "before" }), ctxOf());
    expect(find(root, ".nm").textContent).toBe("before");

    setEditing(true);
    updateTile(refs, makeSession({ id: 1, title: "sneaking in mid-edit" }), ctxOf());
    expect(find(root, ".nm").textContent).toBe("before");

    setEditing(false);
    updateTile(refs, makeSession({ id: 1, title: "committed name" }), ctxOf());
    expect(find(root, ".nm").textContent).toBe("committed name");
  });
});

describe("renderTileDiff — the footer's diff chip (REQ-13)", () => {
  it("shows the chip's text, hover and pressed state", () => {
    const refs = fakeTileRefs();
    renderTileDiff(refs, { text: "±3 +10 −2", title: "3 files", open: true });
    expect(refs.diffBtn.hidden).toBe(false);
    expect(refs.diffBtn.textContent).toBe("±3 +10 −2");
    expect(refs.diffBtn.title).toBe("3 files");
    expect(refs.diffBtn.getAttribute("aria-pressed")).toBe("true");
  });

  it("hides and empties the chip when there is none", () => {
    const refs = fakeTileRefs();
    renderTileDiff(refs, { text: "x", title: "y", open: false });
    renderTileDiff(refs, null);
    expect(refs.diffBtn.hidden).toBe(true);
    expect(refs.diffBtn.textContent).toBe("");
  });
});
