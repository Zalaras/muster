import { defineConfig, devices } from "@playwright/test";

// Every spec drives its own scratch `musterd` through web/e2e/helpers/fixtures.ts (fresh
// per test, or one per file — the fixture decides; never a shared dev server, per
// docs/conventions.md "never attach to an existing server"), so there is no `webServer`
// block and no shared `use.baseURL` here.
//
// The three numbers below are the suite's load policy (docs/conventions.md §Testing;
// docs/history/design/test-strategy.md has the measurements). Each scratch daemon is a musterd
// process plus a tmux server plus a stub shell, so `workers` caps how many coexist; the
// expect timeout is what every daemon- or tmux-side wait inherits — a spec shortens it
// with a comment, never lengthens it; the test timeout allows a few such waits back to
// back. This file is web-impl's (gate integrity): the agent judged by the suite does not
// hold the knobs that decide what "passing" means.
export default defineConfig({
  testDir: "./e2e",
  // Every run holds the machine-wide gate lock exclusively (helpers/gatelock.ts; its
  // returned function is the teardown that releases it). A second sweep, or a unit-test
  // run in another worktree, turns this suite red — kb:lesson/concurrent-e2e-across-worktrees-goes-red.
  // `--list` never runs globalSetup, so listing tests is not serialised.
  globalSetup: "./e2e/helpers/gatelock.ts",
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: 0,
  workers: 4,
  timeout: 60_000,
  expect: { timeout: 15_000 },
  // `dot`, not `list`: a line per passing test puts a sweep past what an agent's shell shows,
  // with the failures at the far end. Each failure still prints in full, then the summary.
  // The JSON report keeps every test's duration, so slow specs can be found after a sweep.
  reporter: [
    [process.env.CI ? "github" : "dot"],
    ["json", { outputFile: "playwright-report/e2e.json" }],
  ],

  use: {
    // retries are 0, so "on-first-retry" never recorded anything. A trace for a failure costs
    // recording every test, so it is opt-in: MUSTER_TRACE=1 make e2e SPECS=…
    trace: process.env.MUSTER_TRACE ? "retain-on-failure" : "off",
  },

  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
});
