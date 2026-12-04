import type { MainheadMeta } from "../sessions/card";

export function writeModelReadout(
  modelEl: HTMLElement,
  model: string,
  effort: MainheadMeta["effort"],
): void {
  writeModelText(modelEl, model);
  writeEffort(modelEl, effort);
}

function writeModelText(modelEl: HTMLElement, model: string): void {
  const first = modelEl.firstChild;
  if (first && first.nodeType === Node.TEXT_NODE) {
    if (first.nodeValue !== model) first.nodeValue = model;
    return;
  }
  modelEl.replaceChildren(model);
}

function writeEffort(modelEl: HTMLElement, effort: MainheadMeta["effort"]): void {
  const existing = modelEl.querySelector<HTMLElement>(".eff");
  if (effort.brackets === null) {
    existing?.remove();
    return;
  }
  const eff = existing ?? document.createElement("span");
  if (!existing) modelEl.append(eff);
  const className = effort.warn ? "eff warn" : "eff";
  if (eff.className !== className) eff.className = className;
  if (eff.textContent !== effort.brackets) eff.textContent = effort.brackets;
}
