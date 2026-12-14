import { button } from "../dom";

const SVG_NS = "http://www.w3.org/2000/svg";

export function noteGlyphClass(note: string | null): string {
  return note === null ? "ng" : "ng has";
}

export function buildNoteGlyph(): HTMLButtonElement {
  const svg = document.createElementNS(SVG_NS, "svg");
  svg.setAttribute("aria-hidden", "true");
  svg.setAttribute("focusable", "false");
  const use = document.createElementNS(SVG_NS, "use");
  use.setAttribute("href", "#note-glyph");
  svg.append(use);
  return button(
    {
      class: noteGlyphClass(null),
      "aria-label": "Note",
      "aria-haspopup": "dialog",
      "aria-expanded": "false",
    },
    svg,
  );
}
