// Element-lookup helpers shared by every feature controller (main.ts itself never looks
// up an element, so these live here rather than there) and by every builder that scopes a
// lookup inside an already-cloned root, via the optional `root` parameter.
export function requireElement<T extends HTMLElement>(
  selector: string,
  root: ParentNode = document,
): T {
  const el = root.querySelector<T>(selector);
  if (!el) throw new Error(`missing required element: ${selector}`);
  return el;
}

/** Same "require" contract as `requireElement`: a selector matching nothing throws rather
 * than handing the caller a silent `[]`, which would read as a legitimately empty group
 * instead of a broken template. */
export function requireElements<T extends HTMLElement>(
  selector: string,
  root: ParentNode = document,
): T[] {
  const els = Array.from(root.querySelectorAll<T>(selector));
  if (els.length === 0) throw new Error(`missing required elements: ${selector}`);
  return els;
}

/** Checks exactly the radio in `radios` whose `value` matches, explicitly unchecking every
 * other one — this "sync a radio group from external state" idiom is shared by
 * `features/launch.ts` (models/permission-mode) and `render/settings.ts` (theme/rail-activity)
 * rather than each hand-rolling its own. Returns whether any radio matched, for a caller
 * that falls back when the stored value has no radio (`features/launch.ts`'s "unknown
 * model -> `other`"). */
export function checkRadioValue(radios: readonly HTMLInputElement[], value: string): boolean {
  let matched = false;
  for (const radio of radios) {
    radio.checked = radio.value === value;
    if (radio.checked) matched = true;
  }
  return matched;
}

/** Writes `text` only when it differs, so an unchanged value across the 1s render tick does not
 * replace the node's text and reset selection or hover state on it. */
export function setText(el: HTMLElement, text: string): void {
  if (el.textContent !== text) el.textContent = text;
}

export function isShown(el: HTMLElement): boolean {
  return !el.hidden && el.getClientRects().length > 0;
}

export function lowestShownBottom(els: readonly HTMLElement[], floor: number): number {
  let bottom = floor;
  for (const el of els) {
    if (isShown(el)) bottom = Math.max(bottom, el.getBoundingClientRect().bottom);
  }
  return bottom;
}

export type Attrs = Record<string, string>;
export type Child = Node | string | undefined;

export function el<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  attrs: string | Attrs = {},
  ...children: Child[]
): HTMLElementTagNameMap[K] {
  const element = document.createElement(tag);
  if (typeof attrs === "string") element.className = attrs;
  else for (const [name, value] of Object.entries(attrs)) element.setAttribute(name, value);
  for (const child of children) if (child !== undefined && child !== "") element.append(child);
  return element;
}

export function button(attrs: string | Attrs, ...children: Child[]): HTMLButtonElement {
  const base = typeof attrs === "string" ? { class: attrs } : attrs;
  return el("button", { type: "button", ...base }, ...children);
}
