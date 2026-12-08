import type { LaunchTab } from "../sessions/permission";
import { pluginHint } from "./launchpluginchoice";

export interface LaunchPluginElements {
  field: HTMLElement;
  input: HTMLInputElement;
  hint: HTMLElement;
  fields: HTMLElement;
  resumeSlot: HTMLElement;
}

export interface LaunchPluginHandle {
  reset(): void;
  set(checked: boolean): void;
  setResume(checked: boolean, kept: boolean): void;
  place(tab: LaunchTab): void;
  checked(): boolean;
}

export function initLaunchPlugin(elements: LaunchPluginElements): LaunchPluginHandle {
  let tab: LaunchTab = "new";
  let newChecked = false;
  let resumeChecked = false;
  let resumeKept = false;

  function render(): void {
    const checked = tab === "new" ? newChecked : resumeChecked;
    if (elements.input.checked !== checked) elements.input.checked = checked;
    const text = pluginHint(tab, tab === "resume" && resumeKept);
    if (elements.hint.textContent !== text) elements.hint.textContent = text;
  }

  elements.input.addEventListener("change", () => {
    if (tab === "new") newChecked = elements.input.checked;
    else resumeChecked = elements.input.checked;
  });

  return {
    reset() {
      newChecked = false;
      resumeChecked = false;
      resumeKept = false;
      render();
    },
    set(checked) {
      newChecked = checked;
      render();
    },
    setResume(checked, kept) {
      resumeChecked = checked;
      resumeKept = kept;
      render();
    },
    place(next) {
      tab = next;
      if (tab === "resume") {
        if (elements.field.parentElement !== elements.resumeSlot)
          elements.resumeSlot.append(elements.field);
      } else if (elements.field.parentElement !== elements.fields) {
        elements.fields.append(elements.field);
      }
      render();
    },
    checked: () => elements.input.checked,
  };
}
