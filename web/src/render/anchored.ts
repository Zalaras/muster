// The one placement routine for a panel appended to `document.body` beside an anchor: below the
// anchor when it fits, above when it does not, and kept inside the viewport (or, for a right-click,
// at the pointer). Shared by the menu
// (`menu.ts`) and the group popover (`grouppopover.ts`); a caller whose panel is wider than the
// room to the anchor's right asks for `alignRight`, and the left edge is clamped either way.

/** Minimum distance kept between the panel and every viewport edge. */
const EDGE_GAP = 8;
/** Distance between the anchor and the panel. */
const ANCHOR_GAP = 4;

export interface PlacementOptions {
  /** When the panel would run past the right edge starting at the anchor's left, line its right
   * edge up with the anchor's instead. Default: keep the left edge and clamp. */
  alignRight?: boolean;
}

export interface Box {
  left: number;
  right: number;
  top: number;
  bottom: number;
}

export interface Size {
  width: number;
  height: number;
}

export interface Position {
  left: number;
  top: number;
}

export function anchoredPosition(
  anchor: Box,
  panel: Size,
  viewport: Size,
  options: PlacementOptions = {},
): Position {
  const overflowsRight = anchor.left + panel.width > viewport.width - EDGE_GAP;
  const left =
    options.alignRight === true && overflowsRight ? anchor.right - panel.width : anchor.left;
  const below = anchor.bottom + ANCHOR_GAP;
  const top =
    below + panel.height > viewport.height - EDGE_GAP
      ? anchor.top - ANCHOR_GAP - panel.height
      : below;
  return {
    left: Math.max(EDGE_GAP, Math.min(left, viewport.width - panel.width - EDGE_GAP)),
    top: Math.max(EDGE_GAP, top),
  };
}

export function pointPosition(
  point: { x: number; y: number },
  panel: Size,
  viewport: Size,
): Position {
  const left = Math.min(point.x, viewport.width - panel.width - EDGE_GAP);
  const top = Math.min(point.y, viewport.height - panel.height - EDGE_GAP);
  return { left: Math.max(EDGE_GAP, left), top: Math.max(EDGE_GAP, top) };
}

function writePosition(panel: HTMLElement, position: Position): void {
  panel.style.left = `${position.left}px`;
  panel.style.top = `${position.top}px`;
}

function viewportSize(): Size {
  return { width: window.innerWidth, height: window.innerHeight };
}

export function placeAnchored(
  panel: HTMLElement,
  anchor: HTMLElement,
  options: PlacementOptions = {},
): void {
  const panelSize = { width: panel.offsetWidth, height: panel.offsetHeight };
  writePosition(
    panel,
    anchoredPosition(anchor.getBoundingClientRect(), panelSize, viewportSize(), options),
  );
}

export function placeAtPoint(panel: HTMLElement, point: { x: number; y: number }): void {
  const panelSize = { width: panel.offsetWidth, height: panel.offsetHeight };
  writePosition(panel, pointPosition(point, panelSize, viewportSize()));
}
