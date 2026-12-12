import { defineConfig, devices } from "@playwright/test";

// The render tier (web/render/): the built dashboard bundle in real Chromium with every
// request fulfilled from disk and `/ws` faked from a generated fixture — no daemon, no
// tmux, no launch (kb:adr/process-render-fixtures-generated-from-daemon).
//
// A second config rather than a project in playwright.config.ts because the tiers differ in
// `testDir` and in what they start: this one spawns no daemon and no tmux. It still holds the
// gate lock exclusively, like every Playwright run: four Chromium workers beside another
// tree's `make test-race` push that run's timing tests red
// (kb:adr/process-render-sweep-holds-gate-lock-exclusively). The load numbers mirror the E2E
// config's so a render spec promoted from or demoted to e2e/ keeps its budget.
export default defineConfig({
  testDir: "./render",
  globalSetup: "./e2e/helpers/gatelock.ts",
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: 0,
  workers: 4,
  timeout: 60_000,
  expect: { timeout: 15_000 },
  // `dot` for the reason playwright.config.ts gives: failures print in full, passes as a dot.
  // The JSON report keeps every test's duration, so slow specs can be found after a sweep.
  reporter: [
    [process.env.CI ? "github" : "dot"],
    ["json", { outputFile: "playwright-report/render.json" }],
  ],

  use: {
    // retries are 0, so "on-first-retry" never recorded anything. A trace for a failure costs
    // recording every test, so it is opt-in: MUSTER_TRACE=1 make e2e SPECS=…
    trace: process.env.MUSTER_TRACE ? "retain-on-failure" : "off",
  },

  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
});
