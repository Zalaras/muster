import { setText } from "../dom";
import { summaryStateWord, type SummaryState } from "../sessions/sections";
import { ALL_TAB, tabCountText, type TileTab } from "../sessions/livetabs";
import type { EmptyNote } from "../sessions/liveview";
import { displayTitle } from "../sessions/card";
import type { Session } from "../protocol/session";
import { reconcileKeyedOrder, type KeyedReorderEntry } from "./keyedreorder";

export interface TileBarElements {
  tablist: HTMLElement;
  addButton: HTMLButtonElement;
  inboxButton: HTMLButtonElement;
  actionsButton: HTMLButtonElement;
  row: HTMLElement;
  empty: HTMLElement;
}

export interface TabBarModel {
  tabs: readonly TileTab[];
  chosen: string;
  inboxText: string;
  connected: boolean;
}

export interface ChipModel {
  session: Session;
  ended: boolean;
}

export interface RowModel {
  chips: readonly ChipModel[];
  reveal: string | null;
  connected: boolean;
}

export interface TileBarHandlers {
  onChooseTab(key: string): void;
  onChip(id: number, opener: HTMLElement, ended: boolean): void;
  onReveal(): void;
}

export interface TileBar {
  renderTabs(model: TabBarModel): void;
  renderRow(model: RowModel): void;
  renderEmpty(note: EmptyNote | null): void;
}

function stateDot(state: SummaryState): HTMLElement {
  const dot = document.createElement("i");
  dot.className = "tdot";
  dot.dataset["state"] = state;
  dot.title = summaryStateWord(state);
  return dot;
}

function dotsSignature(tab: TileTab): string {
  return tab.dots.join(",");
}

interface TabNode {
  root: HTMLButtonElement;
  name: HTMLElement;
  dots: HTMLElement;
  count: HTMLElement;
}

function buildTabNode(key: string, onChoose: (key: string) => void): TabNode {
  const root = document.createElement("button");
  root.type = "button";
  root.className = "tt";
  root.setAttribute("role", "tab");
  root.dataset["tabKey"] = key;
  if (key !== ALL_TAB) root.dataset["tabDrop"] = key;
  const name = document.createElement("span");
  name.className = "tname";
  const dots = document.createElement("span");
  dots.className = "tdots";
  dots.setAttribute("aria-hidden", "true");
  const count = document.createElement("span");
  count.className = "tn";
  root.append(name, dots, count);
  root.addEventListener("click", () => onChoose(key));
  return { root, name, dots, count };
}

function writeTab(node: TabNode, tab: TileTab, chosen: boolean): void {
  setText(node.name, tab.name);
  setText(node.count, tabCountText(tab));
  const signature = dotsSignature(tab);
  if (node.dots.dataset["signature"] !== signature) {
    node.dots.dataset["signature"] = signature;
    node.dots.replaceChildren(...tab.dots.map(stateDot));
  }
  const selected = String(chosen);
  if (node.root.getAttribute("aria-selected") !== selected)
    node.root.setAttribute("aria-selected", selected);
}

interface ChipNode {
  root: HTMLButtonElement;
}

function buildChip(id: number, handlers: TileBarHandlers): ChipNode {
  const root = document.createElement("button");
  root.type = "button";
  root.dataset["chipId"] = String(id);
  const dot = document.createElement("i");
  dot.className = "tdot";
  dot.setAttribute("aria-hidden", "true");
  const title = document.createElement("span");
  title.className = "ctitle";
  root.append(dot, title);
  root.addEventListener("click", () => handlers.onChip(id, root, root.classList.contains("ended")));
  return { root };
}

function writeChip(node: ChipNode, chip: ChipModel): void {
  const className = chip.ended ? "chip ended" : "chip";
  if (node.root.className !== className) node.root.className = className;
  const dot = node.root.firstElementChild as HTMLElement;
  const state: SummaryState = chip.ended ? "ended" : chip.session.state;
  if (dot.dataset["state"] !== state) dot.dataset["state"] = state;
  const word = summaryStateWord(state);
  if (dot.title !== word) dot.title = word;
  const title = displayTitle(chip.session);
  setText(node.root.lastElementChild as HTMLElement, title);
  if (node.root.title !== title) node.root.title = title;
}

export function createTileBar(el: TileBarElements, handlers: TileBarHandlers): TileBar {
  const tabNodes = new Map<string, TabNode>();
  const chipNodes = new Map<number, ChipNode>();
  const label = document.createElement("span");
  label.className = "rowlabel";
  label.textContent = "off-screen";
  const chipHost = document.createElement("span");
  chipHost.className = "chips";
  const revealEl = document.createElement("span");
  revealEl.className = "reveal";
  const revealText = document.createElement("span");
  const revealButton = document.createElement("button");
  revealButton.type = "button";
  revealButton.className = "linkbtn";
  revealButton.textContent = "Show";
  revealButton.addEventListener("click", () => handlers.onReveal());
  revealEl.append(revealText, revealButton);
  el.row.append(label, chipHost, revealEl);

  function renderTabs(model: TabBarModel): void {
    const entries: KeyedReorderEntry[] = [];
    const live = new Set<string>();
    for (const tab of model.tabs) {
      live.add(tab.key);
      let node = tabNodes.get(tab.key);
      if (!node) {
        node = buildTabNode(tab.key, handlers.onChooseTab);
        tabNodes.set(tab.key, node);
        el.tablist.append(node.root);
      }
      writeTab(node, tab, tab.key === model.chosen);
      entries.push({ id: tab.key, root: node.root });
    }
    for (const [key, node] of tabNodes) {
      if (live.has(key)) continue;
      node.root.remove();
      tabNodes.delete(key);
    }
    reconcileKeyedOrder(el.tablist, entries, null);
    setText(el.inboxButton, model.inboxText);
    el.addButton.disabled = !model.connected;
  }

  function renderRow(model: RowModel): void {
    const showRow = model.chips.length > 0 || model.reveal !== null;
    el.row.hidden = !showRow;
    if (!showRow) return;
    label.hidden = model.chips.length === 0;
    const entries: KeyedReorderEntry[] = [];
    const live = new Set<number>();
    for (const chip of model.chips) {
      const id = chip.session.id;
      live.add(id);
      let node = chipNodes.get(id);
      if (!node) {
        node = buildChip(id, handlers);
        chipNodes.set(id, node);
        chipHost.append(node.root);
      }
      writeChip(node, chip);
      entries.push({ id, root: node.root });
    }
    for (const [id, node] of chipNodes) {
      if (live.has(id)) continue;
      node.root.remove();
      chipNodes.delete(id);
    }
    reconcileKeyedOrder(chipHost, entries, null);
    revealEl.hidden = model.reveal === null;
    if (model.reveal !== null) setText(revealText, `${model.reveal} · `);
    revealButton.disabled = !model.connected;
  }

  function renderEmpty(note: EmptyNote | null): void {
    el.empty.hidden = note === null;
    if (note === null) return;
    if (el.empty.firstChild?.nodeValue === note.text) return;
    if (note.hint === null) {
      el.empty.replaceChildren(note.text);
      return;
    }
    const hint = document.createElement("span");
    hint.className = "hint";
    hint.textContent = note.hint;
    el.empty.replaceChildren(note.text, hint);
  }

  return { renderTabs, renderRow, renderEmpty };
}
