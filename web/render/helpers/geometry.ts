// Box geometry shared by the render specs and helpers.
import type { Locator } from "./harness";

/** The `x/y/width/height` shape `boundingBox()` returns. */
export interface Box {
  x: number;
  y: number;
  width: number;
  height: number;
}

/** A locator's bounding box, failing loudly when it has none (not laid out). */
export async function boxOf(locator: Locator): Promise<Box> {
  const box = await locator.boundingBox();
  if (!box) throw new Error("boxOf: the element has no bounding box");
  return box;
}
