import { requireElement, setText } from "../dom";
import type { Session } from "../protocol/session";
import { buildDeadSurfaceFromTemplate, collectDeadSurfaceRefs, renderDeadSurface } from "./dead";
import {
  bypassChip,
  buildCardViewModel,
  displayTitle,
  mainheadMeta,
  stateBadgeText,
  tileHeaderTimerText,
  type PaneState,
  type SessionAction,
} from "../sessions/card";
import { renderContextRow } from "./context";
import { writeModelReadout } from "./modelreadout";
import { attachRenameEditor, type RenameEditorController } from "./rename";
import { renderRepoLines } from "./repolines";
import type { TitleCommand } from "../sessions/rename";
import type { SurfaceKind } from "../terminal/surfaceswitch";
import { buildSurfaceSegment, type SurfaceSegmentRefs } from "./surfaceseg";

export interface TileRefs {
  root: HTMLElement;
  bodySlot: HTMLElement;
  geoEl: HTMLElement;
  markerEl: HTMLElement;
  noteGlyph: HTMLButtonElement;
  locationEl: HTMLElement;
  modelBtn: HTMLButtonElement;
  groupBtn: HTMLButtonElement;
  maximiseBtn: HTMLButtonElement;
  moreBtn: HTMLButtonElement;
  diffBtn: HTMLButtonElement;
  /** This tile's rename editor (kb:adr/rename-muster-owned-title-override-wins), attached
   * to `.thead .nm`, built once in `buildTile` below. */
  rename: RenameEditorController;
  surfaceSegment: SurfaceSegmentRefs;
}

export interface TileRenameHandlers {
  getSession: (id: number) => Session | null;
  onCommit: (id: number, command: TitleCommand) => void;
}

export interface TileHandlers {
  rename: TileRenameHandlers;
  onSurfaceSelect(id: number, kind: SurfaceKind): void;
  onOpenTerminals(id: number, opener: HTMLElement): void;
  onNote(id: number, glyph: HTMLElement): void;
  onModel(id: number): void;
  onGroup(id: number, opener: HTMLElement): void;
  onMaximise(id: number): void;
  onMenu(id: number, opener: HTMLElement): void;
  onDiff(id: number): void;
}

export interface TileChromeContext {
  now: Date;
  connected: boolean;
  groupLabel: string;
  maximised: boolean;
  active: boolean;
}

function applyClaudeMarker(root: HTMLElement, note: string | null): void {
  const marker = requireElement<HTMLElement>(".wh-claude", root);
  marker.hidden = note === null;
  requireElement<HTMLElement>(".sr-only", marker).textContent = note ?? "";
}

function writeModel(btn: HTMLButtonElement, session: Session, now: Date): void {
  const meta = mainheadMeta(session, now);
  writeModelReadout(btn, meta.model, meta.effort);
  if (btn.title !== meta.effort.hover) btn.title = meta.effort.hover;
}

function writeLocation(locationEl: HTMLElement, session: Session, now: Date): void {
  const meta = mainheadMeta(session, now);
  renderRepoLines(locationEl, meta.repo, meta.addedCount);
}

/** Updates one tile's chrome in place from the shared view-model, without touching `bodySlot`'s
 * mounted surface — rebuilding a live tile's chrome re-parents its surface root and blurs xterm's
 * textarea, so updates mutate the existing nodes (and write a node only when its content
 * changes, so a focused control keeps its focus across the 1s tick). */
function updateTileChrome(
  refs: TileRefs,
  session: Session,
  ctx: TileChromeContext,
  isEditingName: boolean,
): void {
  const root = refs.root;
  const vm = buildCardViewModel(session, ctx.now);
  const className = `tile ${vm.stateClass}${vm.ended ? " ended" : ""}${ctx.active ? " active" : ""}`;
  if (root.className !== className) root.className = className;

  const dot = requireElement<HTMLElement>(".sdot", root);
  const nameEl = requireElement<HTMLElement>(".nm", root);
  const ctxEl = requireElement<HTMLElement>(".ctxinfo", root);
  const timer = requireElement<HTMLElement>(".tm", root);

  dot.title = stateBadgeText(session.state);
  if (!isEditingName) {
    const title = displayTitle(session);
    const rename = requireElement<HTMLButtonElement>("button.rename", nameEl);
    setText(rename, title);
    if (rename.title !== title) rename.title = title;
  }
  requireElement<HTMLElement>(".chip-danger", root).hidden = !bypassChip(session);
  writeLocation(refs.locationEl, session, ctx.now);
  applyClaudeMarker(root, vm.claudeNote);
  const glyphClass = session.note === null ? "ng" : "ng has";
  if (refs.noteGlyph.className !== glyphClass) refs.noteGlyph.className = glyphClass;
  renderContextRow(ctxEl, session.context, "ctxinfo");
  setText(timer, tileHeaderTimerText(session, ctx.now));

  writeModel(refs.modelBtn, session, ctx.now);
  const groupName = requireElement<HTMLElement>(".ig-name", refs.groupBtn);
  setText(groupName, ctx.groupLabel);
  setText(
    requireElement<HTMLElement>(".tstate", root),
    session.alive ? stateBadgeText(session.state) : "ended",
  );

  const maxLabel = ctx.maximised ? "Back to the grid" : "Maximise";
  if (refs.maximiseBtn.getAttribute("aria-label") !== maxLabel)
    refs.maximiseBtn.setAttribute("aria-label", maxLabel);
  setText(refs.maximiseBtn, ctx.maximised ? "⤡" : "⤢");
  refs.groupBtn.disabled = !ctx.connected;
  refs.rename.setEnabled(ctx.connected);
}

function button(className: string, root: HTMLElement): HTMLButtonElement {
  return requireElement<HTMLButtonElement>(`button.${className}`, root);
}

export function buildTile(
  session: Session,
  ctx: TileChromeContext,
  template: HTMLTemplateElement,
  handlers: TileHandlers,
): TileRefs {
  const fragment = template.content.cloneNode(true) as DocumentFragment;
  const root = fragment.querySelector<HTMLElement>(".tile");
  if (!root) throw new Error("tile-template is missing its .tile root");
  const id = session.id;
  root.dataset["sessionId"] = String(id);

  const nameEl = requireElement<HTMLElement>(".nm", root);
  const renameBtn = document.createElement("button");
  renameBtn.type = "button";
  renameBtn.className = "rename";
  nameEl.replaceChildren(renameBtn);
  const rename = attachRenameEditor(nameEl, {
    getSession: () => handlers.rename.getSession(id),
    onCommit: handlers.rename.onCommit,
    onEditingChange: (editing) => {
      requireElement<HTMLElement>(".thead", root).setAttribute(
        "draggable",
        editing ? "false" : "true",
      );
    },
  });

  const surfaceSegment = buildSurfaceSegment(
    (kind) => handlers.onSurfaceSelect(id, kind),
    (opener) => handlers.onOpenTerminals(id, opener),
  );
  requireElement<HTMLElement>(".tcluster", root).prepend(surfaceSegment.root);

  const noteGlyph = button("ng", root);
  const modelBtn = button("model", root);
  const groupBtn = button("ingroup", root);
  const maximiseBtn = button("max", root);
  const moreBtn = button("more", root);
  const diffBtn = button("diffbtn", root);
  noteGlyph.addEventListener("click", () => handlers.onNote(id, noteGlyph));
  modelBtn.addEventListener("click", () => handlers.onModel(id));
  groupBtn.addEventListener("click", () => handlers.onGroup(id, groupBtn));
  maximiseBtn.addEventListener("click", () => handlers.onMaximise(id));
  moreBtn.addEventListener("click", () => handlers.onMenu(id, moreBtn));
  diffBtn.addEventListener("click", () => handlers.onDiff(id));
  requireElement<HTMLElement>(".thead", root).addEventListener("dblclick", (event) => {
    if (event.target instanceof Element && event.target.closest("button, input, .surfseg")) return;
    handlers.onMaximise(id);
  });

  const refs: TileRefs = {
    root,
    bodySlot: requireElement<HTMLElement>(".tbody-slot", root),
    geoEl: requireElement<HTMLElement>(".geo", root),
    markerEl: requireElement<HTMLElement>(".marker", root),
    noteGlyph,
    locationEl: requireElement<HTMLElement>(".wh", root),
    modelBtn,
    groupBtn,
    maximiseBtn,
    moreBtn,
    diffBtn,
    rename,
    surfaceSegment,
  };
  updateTileChrome(refs, session, ctx, false);
  return refs;
}

/** Refreshes an existing tile's chrome for the current render pass — never rebuilds or
 * re-parents anything (see `updateTileChrome`). */
export function updateTile(refs: TileRefs, session: Session, ctx: TileChromeContext): void {
  updateTileChrome(refs, session, ctx, refs.rename.isEditing());
}

export function renderTileDiff(
  refs: TileRefs,
  chip: { text: string; title: string; open: boolean } | null,
): void {
  const btn = refs.diffBtn;
  btn.hidden = chip === null;
  if (chip === null) {
    setText(btn, "");
    return;
  }
  setText(btn, chip.text);
  btn.setAttribute("aria-pressed", String(chip.open));
  if (btn.title !== chip.title) btn.title = chip.title;
}

/** Tile footer geometry + live/stopped marker ("tile footers show their real geometry";
 * design-system §5: the marker reads `live` or `stopped`). Driven by the session's own `alive`
 * flag, not by geometry nullability — a surface that ever attached keeps a non-null `geometry`
 * forever. */
export function renderTileGeometry(
  refs: TileRefs,
  alive: boolean,
  geometry: { cols: number; rows: number } | null,
): void {
  setText(refs.geoEl, geometry ? `${geometry.cols}×${geometry.rows}` : "");
  setText(refs.markerEl, alive ? "live" : "stopped");
  const className = alive ? "marker live" : "marker";
  if (refs.markerEl.className !== className) refs.markerEl.className = className;
}

export interface MountTileDeadSurfaceOptions {
  connected: boolean;
  onAction: (action: SessionAction, id: number) => void;
}

export function mountTileDeadSurface(
  bodySlot: HTMLElement,
  session: Session,
  pane: PaneState,
  now: Date,
  template: HTMLTemplateElement,
  options: MountTileDeadSurfaceOptions,
): void {
  const existing = bodySlot.querySelector<HTMLElement>(".dead-surface");
  const refs = existing ? collectDeadSurfaceRefs(existing) : buildDeadSurfaceFromTemplate(template);
  if (!existing) {
    bodySlot.replaceChildren(refs.root);
    refs.resumeBtn.addEventListener("click", () => {
      if (!refs.resumeBtn.disabled) options.onAction("resume", session.id);
    });
  }
  renderDeadSurface(refs, session, pane, now, options.connected);
}
