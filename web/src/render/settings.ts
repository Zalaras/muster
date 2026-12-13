// The Settings dialog's DOM + wiring (kb:spec/settings) — split out of
// features/settings.ts (this "elements in, handlers in, controller out"
// shape matches its siblings render/confirm.ts and render/update.ts's
// `initRestartConfirm`, which already live here). `features/settings.ts` owns the PUT and
// the "the prefs broadcast is the only source of the checked radio" invariant; this
// module never touches `app` or the network. The Updates section's own
// toggle/apply/restart/check buttons are no longer wired here — `features/update.ts` wires
// its own elements, so `settings` carries no `update` dependency at all.
import { isThemeChoice, type ThemeChoice } from "../theme";
import { type Density, isDensity, isRailActivity, type RailActivity } from "../protocol/prefs";
import { checkRadioValue } from "../dom";

export const SETTINGS_TABS = ["general", "notifications"] as const;
export type SettingsTab = (typeof SETTINGS_TABS)[number];

export function isSettingsTab(value: unknown): value is SettingsTab {
  return (SETTINGS_TABS as readonly unknown[]).includes(value);
}

export function radioChoice<T extends string>(
  checked: boolean,
  value: string,
  guard: (v: string) => v is T,
): T | null {
  return checked && guard(value) ? value : null;
}

export function adjacentTab(index: number, key: string, count: number): number | null {
  if (key !== "ArrowRight" && key !== "ArrowLeft") return null;
  const step = key === "ArrowRight" ? 1 : -1;
  return (index + step + count) % count;
}

export interface SettingsDialogElements {
  dialog: HTMLDialogElement;
  themeRadios: HTMLInputElement[];
  closeBtn: HTMLButtonElement;
  // The "Rail card shows" fieldset's four radios (kb:spec/rail).
  railActivityRadios: HTMLInputElement[];
  densityRadios: HTMLInputElement[];
  tabs: HTMLButtonElement[];
  panels: Record<SettingsTab, HTMLElement>;
}

export interface SettingsDialogHandlers {
  /** Fires immediately on change ("no Save") — this module turns this into a
   * fire-and-forget `PUT /api/prefs`. Never updates the checked radio itself; that only
   * ever happens via `setChecked`, driven by the next `prefs`/`snapshot` broadcast. */
  onChooseTheme: (theme: ThemeChoice) => void;
  /** Fires immediately on change, same
   * fire-and-forget/no-optimistic-update shape as `onChooseTheme`. */
  onChooseRailActivity: (mode: RailActivity) => void;
  onChooseDensity: (density: Density) => void;
  onChooseTab: (tab: SettingsTab) => void;
}

export interface SettingsDialogController {
  open: () => void;
  close: () => void;
  selectTab: (tab: SettingsTab) => void;
  /** The checked radio always reflects the daemon's last `prefs` broadcast
   * (kb:adr/theme-pref-follows-claude-until-picked). `theme` is the raw pref string — a
   * name none of the four radios carry (a renamed
   * theme, or no snapshot yet) leaves every radio unchecked — honest, and the next pick
   * fixes it. `railActivity` follows the same
   * discipline — the checked radio follows the broadcast, never the click. */
  setChecked: (theme: string, railActivity: RailActivity, density: Density) => void;
}

export function initSettingsDialog(
  elements: SettingsDialogElements,
  handlers: SettingsDialogHandlers,
): SettingsDialogController {
  function selectTab(tab: SettingsTab): void {
    for (const button of elements.tabs) {
      const selected = button.dataset["tab"] === tab;
      button.setAttribute("aria-selected", String(selected));
      button.tabIndex = selected ? 0 : -1;
    }
    for (const name of SETTINGS_TABS) elements.panels[name].hidden = name !== tab;
  }

  function chooseTab(button: HTMLButtonElement): void {
    const tab = button.dataset["tab"];
    if (!isSettingsTab(tab)) return;
    selectTab(tab);
    button.focus();
    handlers.onChooseTab(tab);
  }

  elements.tabs.forEach((button, index) => {
    button.addEventListener("click", () => chooseTab(button));
    button.addEventListener("keydown", (event) => {
      const nextIndex = adjacentTab(index, event.key, elements.tabs.length);
      if (nextIndex === null) return;
      event.preventDefault();
      const next = elements.tabs[nextIndex];
      if (next) chooseTab(next);
    });
  });

  elements.closeBtn.addEventListener("click", () => elements.dialog.close());

  for (const radio of elements.themeRadios) {
    radio.addEventListener("change", () => {
      const choice = radioChoice(radio.checked, radio.value, isThemeChoice);
      if (choice !== null) handlers.onChooseTheme(choice);
    });
  }

  for (const radio of elements.railActivityRadios) {
    radio.addEventListener("change", () => {
      const choice = radioChoice(radio.checked, radio.value, isRailActivity);
      if (choice !== null) handlers.onChooseRailActivity(choice);
    });
  }

  for (const radio of elements.densityRadios) {
    radio.addEventListener("change", () => {
      const choice = radioChoice(radio.checked, radio.value, isDensity);
      if (choice !== null) handlers.onChooseDensity(choice);
    });
  }

  return {
    open() {
      if (!elements.dialog.open) elements.dialog.showModal();
    },
    close() {
      if (elements.dialog.open) elements.dialog.close();
    },
    selectTab,
    setChecked(theme, railActivity, density) {
      checkRadioValue(elements.themeRadios, theme);
      checkRadioValue(elements.railActivityRadios, railActivity);
      checkRadioValue(elements.densityRadios, density);
    },
  };
}
