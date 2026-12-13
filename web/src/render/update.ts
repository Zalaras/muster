// The Settings dialog's Updates section (kb:spec/update)
// (`#settings-update`) plus the masthead Settings-button badge and the restart confirm's
// body. DOM only; the restart confirm's Cancel/Confirm/open wiring is confirm/dialog.ts's.
// `UpdateViewModel` below is this module's render
// contract — `features/updateview.ts`'s `buildUpdateViewModel` is its one producer: that
// derivation is a DOM-free decision with one controller caller, so it lives
// beside `features/update.ts`, not here.
import { wireConfirmDialog } from "../confirm/dialog";

export interface UpdateViewModel {
  running: string;
  available: string;
  toggleDisabled: boolean;
  buttonsVisible: boolean;
  updateEnabled: boolean;
  restartEnabled: boolean;
  restartLabel: string;
  status: string;
  /** `available != null && installed == null`. */
  badged: boolean;
  /** `aria-busy` on `#settings-update` while an apply phase is in flight. */
  busy: boolean;
  checkEnabled: boolean;
  /** Whether this window's own `Check now` request is in flight — `aria-busy` on the
   * button, same shape as `busy` above for the apply buttons. */
  checkBusy: boolean;
}

export interface UpdateSectionElements {
  section: HTMLElement;
  runningEl: HTMLElement;
  availableEl: HTMLElement;
  /** `.checked` is written only by `features/update.ts`'s `prefs` handler, straight from
   * `prefs.updateCheck` — `renderUpdateSection` below never touches it, only `.disabled`. */
  toggle: HTMLInputElement;
  statusEl: HTMLElement;
  applyBtn: HTMLButtonElement;
  restartBtn: HTMLButtonElement;
  /** `#update-check-button`, always the first child of `.update-actions`. */
  checkBtn: HTMLButtonElement;
}

/** Applies one `UpdateViewModel` to the Updates section's DOM. Never writes
 * `toggle.checked` (see the field's own doc comment above) — only its `disabled` state,
 * which (unlike `checked`) depends on `install`, something only this view model carries. */
export function renderUpdateSection(elements: UpdateSectionElements, vm: UpdateViewModel): void {
  elements.runningEl.textContent = vm.running;
  elements.availableEl.textContent = vm.available;
  elements.toggle.disabled = vm.toggleDisabled;
  elements.statusEl.textContent = vm.status;
  elements.applyBtn.hidden = !vm.buttonsVisible;
  elements.restartBtn.hidden = !vm.buttonsVisible;
  elements.applyBtn.disabled = !vm.updateEnabled;
  elements.restartBtn.disabled = !vm.restartEnabled;
  elements.restartBtn.textContent = vm.restartLabel;
  elements.checkBtn.disabled = !vm.checkEnabled && !vm.checkBusy;
  if (vm.checkBusy) {
    elements.checkBtn.setAttribute("aria-busy", "true");
    elements.checkBtn.setAttribute("aria-disabled", "true");
  } else {
    elements.checkBtn.removeAttribute("aria-busy");
    elements.checkBtn.removeAttribute("aria-disabled");
  }
  if (vm.busy) {
    elements.section.setAttribute("aria-busy", "true");
  } else {
    elements.section.removeAttribute("aria-busy");
  }
}

/** The masthead Settings button's badge dot plus its accessible name/data
 * attribute — `#settings-button .update-dot` (aria-hidden, so never located by role). */
export function renderSettingsBadge(button: HTMLButtonElement, badged: boolean): void {
  const dot = button.querySelector<HTMLElement>(".update-dot");
  if (badged) {
    button.setAttribute("aria-label", "Settings, update available");
    button.dataset["update"] = "available";
    if (dot) dot.hidden = false;
  } else {
    button.removeAttribute("aria-label");
    delete button.dataset["update"];
    if (dot) dot.hidden = true;
  }
}

export interface RestartConfirmElements {
  dialog: HTMLDialogElement;
  body: HTMLElement;
  confirmBtn: HTMLButtonElement;
  cancelBtn: HTMLButtonElement;
}

export interface RestartConfirmHandlers {
  onConfirm: () => void;
}

export interface RestartConfirmController {
  open: (bodyText: string) => void;
}

export function initRestartConfirm(
  elements: RestartConfirmElements,
  handlers: RestartConfirmHandlers,
): RestartConfirmController {
  const show = wireConfirmDialog<void>(elements, handlers.onConfirm);
  return {
    open(bodyText) {
      elements.body.textContent = bodyText;
      show();
    },
  };
}
