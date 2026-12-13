import type { App } from "../app";

export interface ConfirmParts {
  dialog: HTMLDialogElement;
  confirmBtn: HTMLButtonElement;
  cancelBtn: HTMLButtonElement;
}

const wired = new Set<HTMLDialogElement>();

export function wireConfirmDialog<T>(
  parts: ConfirmParts,
  onConfirm: (target: T) => void,
): (target: T) => void {
  let held: { target: T } | null = null;
  wired.add(parts.dialog);
  parts.cancelBtn.addEventListener("click", () => parts.dialog.close());
  parts.confirmBtn.addEventListener("click", () => {
    const current = held;
    parts.dialog.close();
    if (current !== null) onConfirm(current.target);
  });
  return (target) => {
    held = { target };
    if (!parts.dialog.open) parts.dialog.showModal();
  };
}

export function closeConfirmsOnStatus(app: App): void {
  app.on("status", () => {
    for (const dialog of wired) if (dialog.open) dialog.close();
  });
}
