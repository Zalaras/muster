import { describe, expect, it } from "vitest";
import { sizenoteState } from "./focusview";

const SIZENOTE = "80×24 · one live client · geometry owned by this pane";

describe("sizenoteState", () => {
  it.each([
    {
      name: "geometry shows the note",
      geometry: { cols: 80, rows: 24 },
      reserving: false,
      want: { hidden: false, text: SIZENOTE },
    },
    {
      name: "geometry shows the note while reserving too",
      geometry: { cols: 80, rows: 24 },
      reserving: true,
      want: { hidden: false, text: SIZENOTE },
    },
    {
      name: "no geometry, reserving: one NBSP holds the row's height",
      geometry: null,
      reserving: true,
      want: { hidden: false, text: " " },
    },
    {
      name: "no geometry, not reserving: hidden and empty",
      geometry: null,
      reserving: false,
      want: { hidden: true, text: "" },
    },
  ])("$name", ({ geometry, reserving, want }) => {
    expect(sizenoteState(geometry, reserving)).toEqual(want);
  });
});
