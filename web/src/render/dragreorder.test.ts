import { describe, expect, it } from "vitest";
import type { FocusedControl } from "./focuskeep";
import {
  dragStep,
  IDLE_DRAG,
  type DragEffect,
  type DragInput,
  type DragState,
} from "./dragreorder";

// The reducer only carries the snapshot; it never reads `element`.
const SNAPSHOT: FocusedControl = {
  sessionId: 9,
  action: "end",
  element: {} as never,
};

/** Folds a sequence of inputs through the reducer and returns the last effect and state. */
function run(inputs: DragInput[]): {
  state: DragState;
  effects: (DragEffect | null)[];
} {
  let state = IDLE_DRAG;
  const effects: (DragEffect | null)[] = [];
  for (const input of inputs) {
    const step = dragStep(state, input);
    state = step.state;
    effects.push(step.effect);
  }
  return { state, effects };
}

const mousedown = (focus: FocusedControl | null = SNAPSHOT): DragInput => ({
  kind: "mousedown",
  focus,
});
const dragstart = (id: number): DragInput => ({ kind: "dragstart", id });
const drop = (targetId: number | null, zoneKey?: string): DragInput => ({
  kind: "drop",
  targetId,
  zoneKey,
});

// The focus snapshot is taken on the handle's mousedown, before the browser's blur
// default action, handed to the drop's effect exactly once, and never reused by a later drag.
describe("dragStep — the pre-blur focus snapshot and the drag's lifecycle", () => {
  it.each<[string, DragInput[], DragEffect | null]>([
    [
      "a mousedown on the handle: the snapshot rides the move effect",
      [mousedown(), dragstart(1), drop(2)],
      { kind: "move", from: 1, to: 2, focus: SNAPSHOT },
    ],
    [
      "a mousedown with no focused control takes no snapshot",
      [mousedown(null), dragstart(1), drop(2)],
      { kind: "move", from: 1, to: 2, focus: null },
    ],
    [
      "the snapshot rides a zone drop too",
      [mousedown(), dragstart(1), drop(null, "5")],
      { kind: "zone", from: 1, key: "5", focus: SNAPSHOT },
    ],
    [
      "a zone key wins over a target id",
      [dragstart(1), drop(2, "ungrouped")],
      { kind: "zone", from: 1, key: "ungrouped", focus: null },
    ],
    ["a drop on the dragged item itself is no move", [dragstart(1), drop(1)], null],
    ["a drop on nothing is no move", [dragstart(1), drop(null)], null],
    ["a drop with no drag in progress does nothing", [drop(2)], null],
  ])("%s", (_name, inputs, want) => {
    const { effects } = run(inputs);
    expect(effects[effects.length - 1]).toEqual(want);
  });

  it("consumes the snapshot once: a second drag with no fresh mousedown gets none", () => {
    const { effects } = run([mousedown(), dragstart(1), drop(2), dragstart(2), drop(1)]);
    expect(effects[2]).toEqual({
      kind: "move",
      from: 1,
      to: 2,
      focus: SNAPSHOT,
    });
    expect(effects[4]).toEqual({ kind: "move", from: 2, to: 1, focus: null });
  });

  it("clears the snapshot on an aborted drag (dragend without drop)", () => {
    const { state, effects } = run([
      mousedown(),
      dragstart(1),
      { kind: "dragend" },
      dragstart(2),
      drop(1),
    ]);
    expect(state).toEqual(IDLE_DRAG);
    expect(effects[4]).toEqual({ kind: "move", from: 2, to: 1, focus: null });
  });

  it("a drop ends the drag, so the next drop needs a new dragstart", () => {
    const { state, effects } = run([dragstart(1), drop(null, "5"), drop(null, "5")]);
    expect(state).toEqual(IDLE_DRAG);
    expect(effects[1]).toEqual({
      kind: "zone",
      from: 1,
      key: "5",
      focus: null,
    });
    expect(effects[2]).toBeNull();
  });
});
