import type { Page } from "./fixtures";

/** Counts the `sessionUpsert` frames the dashboard receives, so a check can wait for a hook's or
 * a save's re-render-causing echo deterministically instead of holding for it. */
export function countUpserts(page: Page): () => number {
  let n = 0;
  page.on("websocket", (ws) => {
    ws.on("framereceived", ({ payload }) => {
      if (typeof payload !== "string") return;
      try {
        if ((JSON.parse(payload) as { type?: string }).type === "sessionUpsert") n += 1;
      } catch {
        // not a JSON frame
      }
    });
  });
  return () => n;
}
