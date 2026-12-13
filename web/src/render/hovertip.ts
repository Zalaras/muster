import { placeAnchored } from "./anchored";

export const POPOVER_DELAY_MS = 350;

export interface HoverTip<M> {
  show(anchor: HTMLElement, model: () => M | null): void;
  attachHover(anchor: HTMLElement, model: () => M | null, region?: HTMLElement): () => void;
  refresh(): void;
  close(): void;
}

interface Open<M> {
  panel: HTMLElement;
  anchor: HTMLElement;
  model: () => M | null;
  key: string;
}

export type TipAction = "keep" | "rebuild";

export function tipAction(openKey: string, next: unknown): TipAction {
  return JSON.stringify(next) === openKey ? "keep" : "rebuild";
}

export function createHoverTip<M>(build: (model: M) => HTMLElement): HoverTip<M> {
  let timer: ReturnType<typeof setTimeout> | null = null;
  let open: Open<M> | null = null;

  function cancelPending(): void {
    if (timer !== null) clearTimeout(timer);
    timer = null;
  }

  function close(): void {
    cancelPending();
    open?.panel.remove();
    open = null;
  }

  function mount(anchor: HTMLElement, model: () => M | null, current: M): void {
    const panel = build(current);
    document.body.append(panel);
    placeAnchored(panel, anchor);
    open = { panel, anchor, model, key: JSON.stringify(current) };
  }

  function show(anchor: HTMLElement, model: () => M | null): void {
    close();
    const current = model();
    if (current !== null) mount(anchor, model, current);
  }

  function refresh(): void {
    if (open === null) return;
    const { anchor, model, key, panel } = open;
    const current = model();
    if (current === null) {
      close();
    } else if (anchor.getClientRects().length === 0) {
      close();
    } else if (tipAction(key, current) === "rebuild") {
      panel.remove();
      mount(anchor, model, current);
    } else {
      placeAnchored(panel, anchor);
    }
  }

  function attachHover(
    anchor: HTMLElement,
    model: () => M | null,
    region?: HTMLElement,
  ): () => void {
    const closeOn = region ?? anchor;
    const onEnter = (): void => {
      if (region !== undefined && open?.anchor === anchor) return;
      close();
      timer = setTimeout(() => show(anchor, model), POPOVER_DELAY_MS);
    };
    const onAnchorLeave = region === undefined ? close : cancelPending;
    anchor.addEventListener("mouseenter", onEnter);
    anchor.addEventListener("mouseleave", onAnchorLeave);
    closeOn.addEventListener("pointerdown", close);
    if (region !== undefined) region.addEventListener("mouseleave", close);
    return () => {
      anchor.removeEventListener("mouseenter", onEnter);
      anchor.removeEventListener("mouseleave", onAnchorLeave);
      closeOn.removeEventListener("pointerdown", close);
      if (region !== undefined) region.removeEventListener("mouseleave", close);
    };
  }

  return { show, attachHover, refresh, close };
}
