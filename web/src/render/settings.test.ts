// initSettingsDialog is wiring only (elements in, handlers in, controller out — no
// document.createElement anywhere in the module), matching render/confirm.ts's and
// render/update.ts's initRestartConfirm precedent, so it's exercised the same way: plain
// fakes recording listeners/state, no jsdom (docs/conventions.md defers DOM construction to
// Playwright).
import { describe, expect, it, vi } from "vitest";
import type { SettingsDialogElements, SettingsDialogHandlers } from "./settings";
import { initSettingsDialog } from "./settings";

/** A minimal `<dialog>` fake — matches render/update.test.ts's fakeDialog. */
function fakeDialog(): HTMLDialogElement {
  const dialog = {
    open: false,
    showModal: () => {
      dialog.open = true;
    },
    close: () => {
      dialog.open = false;
    },
  };
  return dialog as unknown as HTMLDialogElement;
}

/** A fake button recording its one `click` listener. */
function fakeClickButton(): HTMLButtonElement & { click: () => void } {
  let handler: (() => void) | null = null;
  return {
    addEventListener: (type: string, listener: () => void) => {
      if (type === "click") handler = listener;
    },
    click: () => handler?.(),
  } as unknown as HTMLButtonElement & { click: () => void };
}

/** A fake radio/checkbox: `fireChange()` simulates the browser dispatching `change` after
 * the caller has already set `.checked`/`.value`, matching real radio-group semantics. */
function fakeInput(value: string, checked = false): HTMLInputElement & { fireChange: () => void } {
  let handler: (() => void) | null = null;
  const input = {
    value,
    checked,
    addEventListener: (type: string, listener: () => void) => {
      if (type === "change") handler = listener;
    },
    fireChange: () => handler?.(),
  };
  return input as unknown as HTMLInputElement & { fireChange: () => void };
}

type FakeTab = HTMLButtonElement & {
  click: () => void;
  press: (key: string) => { prevented: boolean };
  attrs: Record<string, string>;
  focused: boolean;
};

/** A fake tab button: records `aria-selected`, `tabIndex` and focus, and replays click/keydown. */
function fakeTab(tab: string): FakeTab {
  const listeners: Record<string, (event: unknown) => void> = {};
  const attrs: Record<string, string> = {};
  const button = {
    dataset: { tab },
    tabIndex: 0,
    focused: false,
    attrs,
    setAttribute: (name: string, value: string) => {
      attrs[name] = value;
    },
    focus: () => {
      button.focused = true;
    },
    addEventListener: (type: string, listener: (event: unknown) => void) => {
      listeners[type] = listener;
    },
    click: () => listeners["click"]?.({}),
    press: (key: string) => {
      const event = { key, prevented: false, preventDefault: () => (event.prevented = true) };
      listeners["keydown"]?.(event);
      return { prevented: event.prevented };
    },
  };
  return button as unknown as FakeTab;
}

function fakePanel(): HTMLElement {
  return { hidden: false } as unknown as HTMLElement;
}

function fakeElements(): SettingsDialogElements & {
  tabs: FakeTab[];
  themeRadios: (HTMLInputElement & { fireChange: () => void })[];
  railActivityRadios: (HTMLInputElement & { fireChange: () => void })[];
  densityRadios: (HTMLInputElement & { fireChange: () => void })[];
  closeBtn: HTMLButtonElement & { click: () => void };
} {
  return {
    dialog: fakeDialog(),
    themeRadios: [fakeInput("follow"), fakeInput("dark"), fakeInput("light")],
    closeBtn: fakeClickButton(),
    tabs: [fakeTab("general"), fakeTab("notifications")],
    panels: { general: fakePanel(), notifications: fakePanel() },
    railActivityRadios: [
      fakeInput("turn"),
      fakeInput("prompt"),
      fakeInput("reply"),
      fakeInput("both"),
    ],
    densityRadios: [fakeInput("2x2"), fakeInput("3x2")],
  };
}

function fakeHandlers(): SettingsDialogHandlers {
  return {
    onChooseTheme: vi.fn(),
    onChooseRailActivity: vi.fn(),
    onChooseDensity: vi.fn(),
    onChooseTab: vi.fn(),
  };
}

describe("initSettingsDialog — close/open", () => {
  it("close button closes the dialog", () => {
    const els = fakeElements();
    els.dialog.open = true;
    initSettingsDialog(els, fakeHandlers());
    els.closeBtn.click();
    expect(els.dialog.open).toBe(false);
  });

  it("open() shows the modal only when not already open", () => {
    const els = fakeElements();
    const controller = initSettingsDialog(els, fakeHandlers());
    let showModalCalls = 0;
    const original = els.dialog.showModal.bind(els.dialog);
    els.dialog.showModal = () => {
      showModalCalls += 1;
      original();
    };
    controller.open();
    controller.open();
    expect(showModalCalls).toBe(1);
  });

  it("close() is a no-op when already closed", () => {
    const els = fakeElements();
    const controller = initSettingsDialog(els, fakeHandlers());
    expect(() => controller.close()).not.toThrow();
    expect(els.dialog.open).toBe(false);
  });
});

describe("initSettingsDialog — theme radios (REQ-9: fires immediately, no Save)", () => {
  it("calls onChooseTheme with the checked radio's value", () => {
    const els = fakeElements();
    const handlers = fakeHandlers();
    initSettingsDialog(els, handlers);
    const darkRadio = els.themeRadios[1]!;
    darkRadio.checked = true;
    darkRadio.fireChange();
    expect(handlers.onChooseTheme).toHaveBeenCalledWith("dark");
  });

  it("ignores a change event on a radio that isn't actually checked", () => {
    const els = fakeElements();
    const handlers = fakeHandlers();
    initSettingsDialog(els, handlers);
    const darkRadio = els.themeRadios[1]!;
    darkRadio.checked = false;
    darkRadio.fireChange();
    expect(handlers.onChooseTheme).not.toHaveBeenCalled();
  });

  it("ignores a checked radio whose value isn't a known theme (isThemeChoice guard)", () => {
    const els = fakeElements();
    els.themeRadios.push(fakeInput("bogus", true));
    const handlers = fakeHandlers();
    initSettingsDialog(els, handlers);
    els.themeRadios[3]!.fireChange();
    expect(handlers.onChooseTheme).not.toHaveBeenCalled();
  });
});

describe("initSettingsDialog — rail activity radios (REQ-13, INV-4)", () => {
  it("calls onChooseRailActivity with the checked radio's value", () => {
    const els = fakeElements();
    const handlers = fakeHandlers();
    initSettingsDialog(els, handlers);
    const replyRadio = els.railActivityRadios[2]!;
    replyRadio.checked = true;
    replyRadio.fireChange();
    expect(handlers.onChooseRailActivity).toHaveBeenCalledWith("reply");
  });

  it("ignores a checked radio whose value isn't a known rail activity", () => {
    const els = fakeElements();
    els.railActivityRadios.push(fakeInput("bogus", true));
    const handlers = fakeHandlers();
    initSettingsDialog(els, handlers);
    els.railActivityRadios[4]!.fireChange();
    expect(handlers.onChooseRailActivity).not.toHaveBeenCalled();
  });
});

describe("initSettingsDialog — Tiles size radios (REQ-16)", () => {
  it.each([
    [0, "2x2"],
    [1, "3x2"],
  ] as const)("radio %i calls onChooseDensity with %s", (index, want) => {
    const els = fakeElements();
    const handlers = fakeHandlers();
    initSettingsDialog(els, handlers);
    const radio = els.densityRadios[index]!;
    radio.checked = true;
    radio.fireChange();
    expect(handlers.onChooseDensity).toHaveBeenCalledWith(want);
  });

  it("ignores an unchecked radio and a value that is not a density", () => {
    const els = fakeElements();
    els.densityRadios.push(fakeInput("4x4", true));
    const handlers = fakeHandlers();
    initSettingsDialog(els, handlers);
    els.densityRadios[0]!.fireChange();
    els.densityRadios[2]!.fireChange();
    expect(handlers.onChooseDensity).not.toHaveBeenCalled();
  });
});

// review Major 7: the Updates section's toggle/apply/restart/check wiring moved to
// features/update.ts, which wires its own elements directly (no `SettingsDialogHandlers`
// entries for it any more). That module has no direct unit test of its own — same as
// features/usage.ts/features/actions.ts's controller-level code — but the wiring itself is
// covered end to end: unchecking/rechecking the toggle in e2e/update.spec.ts
// ("unchecking the toggle clears the badge and available version; rechecking triggers an
// immediate check"), Update ("clicking Update swaps the on-disk binary..."), Update
// and restart, and Check now (e.g. "pressing Check now with a newer
// release published shows that version...").
describe("initSettingsDialog — setChecked (INV-7: the broadcast is the only source of the checked radio)", () => {
  it("checks exactly the theme radio matching the given theme and the rail-activity radio", () => {
    const els = fakeElements();
    const controller = initSettingsDialog(els, fakeHandlers());
    controller.setChecked("dark", "prompt", "3x2");
    expect(els.themeRadios.map((r) => r.checked)).toEqual([false, true, false]);
    expect(els.railActivityRadios.map((r) => r.checked)).toEqual([false, true, false, false]);
    expect(els.densityRadios.map((r) => r.checked)).toEqual([false, true]);
  });

  it.each([
    ["2x2", [true, false]],
    ["3x2", [false, true]],
  ] as const)("checks the Tiles size radio for %s only", (density, want) => {
    const els = fakeElements();
    const controller = initSettingsDialog(els, fakeHandlers());
    controller.setChecked("follow", "turn", density);
    expect(els.densityRadios.map((r) => r.checked)).toEqual(want);
  });

  it("leaves every theme radio unchecked for a theme name none of them carry (edge case 6: renamed theme / no snapshot yet)", () => {
    const els = fakeElements();
    for (const radio of els.themeRadios) radio.checked = true; // simulate a stale prior check
    const controller = initSettingsDialog(els, fakeHandlers());
    controller.setChecked("some-removed-theme", "turn", "2x2");
    expect(els.themeRadios.every((r) => !r.checked)).toBe(true);
  });
});

describe("initSettingsDialog — tabs (REQ-15)", () => {
  it("selectTab shows only the chosen panel, marks aria-selected and roves tabIndex", () => {
    const els = fakeElements();
    const handlers = fakeHandlers();
    const controller = initSettingsDialog(els, handlers);
    controller.selectTab("notifications");
    expect(els.panels.general.hidden).toBe(true);
    expect(els.panels.notifications.hidden).toBe(false);
    expect((els.tabs as FakeTab[]).map((t) => t.attrs["aria-selected"])).toEqual(["false", "true"]);
    expect(els.tabs.map((t) => t.tabIndex)).toEqual([-1, 0]);
    controller.selectTab("general");
    expect(els.panels.general.hidden).toBe(false);
    expect(els.panels.notifications.hidden).toBe(true);
  });

  it("selectTab is programmatic: it never calls onChooseTab", () => {
    const els = fakeElements();
    const handlers = fakeHandlers();
    initSettingsDialog(els, handlers).selectTab("notifications");
    expect(handlers.onChooseTab).not.toHaveBeenCalled();
  });

  it("clicking a tab selects it, focuses it and reports the choice", () => {
    const els = fakeElements();
    const handlers = fakeHandlers();
    initSettingsDialog(els, handlers);
    els.tabs[1]!.click();
    expect(els.panels.notifications.hidden).toBe(false);
    expect(els.panels.general.hidden).toBe(true);
    expect(els.tabs[1]!.focused).toBe(true);
    expect(handlers.onChooseTab).toHaveBeenCalledExactlyOnceWith("notifications");
  });

  it.each([
    { from: 0, key: "ArrowRight", to: "notifications" },
    { from: 1, key: "ArrowRight", to: "general" },
    { from: 0, key: "ArrowLeft", to: "notifications" },
    { from: 1, key: "ArrowLeft", to: "general" },
  ])("$key on tab $from moves to $to (wrapping) and reports it", ({ from, key, to }) => {
    const els = fakeElements();
    const handlers = fakeHandlers();
    initSettingsDialog(els, handlers);
    const result = els.tabs[from]!.press(key);
    expect(result.prevented).toBe(true);
    expect(els.panels[to as "general" | "notifications"].hidden).toBe(false);
    expect(handlers.onChooseTab).toHaveBeenCalledExactlyOnceWith(to);
  });

  it("ignores other keys and a tab whose data-tab is unknown", () => {
    const els = fakeElements();
    const handlers = fakeHandlers();
    els.tabs[0]!.dataset["tab"] = "bogus";
    initSettingsDialog(els, handlers);
    expect(els.tabs[1]!.press("Enter").prevented).toBe(false);
    els.tabs[0]!.click();
    expect(handlers.onChooseTab).not.toHaveBeenCalled();
  });
});
