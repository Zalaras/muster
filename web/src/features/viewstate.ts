import type { View } from "../protocol/prefs";
import type { ShownView } from "../render/masthead";

export interface ViewChange {
  terminal: boolean;
  patch: View | null;
}

export function shownView(persisted: View, terminal: boolean): ShownView {
  return terminal ? "terminal" : persisted;
}

export function chooseTerminal(): ViewChange {
  return { terminal: true, patch: null };
}

export function chooseView(persisted: View, view: View): ViewChange {
  return { terminal: false, patch: view === persisted ? null : view };
}

export function toggleView(persisted: View, terminal: boolean): ViewChange {
  if (terminal) return { terminal: false, patch: null };
  return { terminal: false, patch: persisted === "focus" ? "tiles" : "focus" };
}
