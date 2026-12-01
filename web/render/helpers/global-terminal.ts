// Locators for the global Terminal view: the third segment of the masthead View switcher, the
// `Global terminal` region and the containers it hides (Testable UI Elements table).
import type { Locator, Page } from "./harness";

export function viewGroup(page: Page): Locator {
  return page.getByRole("group", { name: "View", exact: true });
}

export function viewSegment(page: Page, name: "Focus" | "Tiles" | "Terminal"): Locator {
  return viewGroup(page).getByRole("button", { name, exact: true });
}

export function terminalRegion(page: Page): Locator {
  return page.getByRole("region", { name: "Global terminal" });
}

/** The Focus container (rail + main), which has no role of its own. */
export function focusContainer(page: Page): Locator {
  return page.locator("#view-focus");
}

export function tilesContainer(page: Page): Locator {
  return page.locator("#view-tiles");
}

/** The Tiles toolbar's 2x2 / 3x2 group, the only density control Tiles shows. */
export function tilesDensityGroup(page: Page): Locator {
  return page.getByRole("group", { name: "Density", exact: true });
}
