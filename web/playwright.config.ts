import { defineConfig, devices } from "@playwright/test";

// Deploy smoke test (critique #2). Two ways to run it:
//   npm run test:smoke                         -> builds this branch, serves
//                                                 it on :5174, tests that
//   SMOKE_URL=https://chegga-web.vercel.app npm run test:smoke
//                                              -> tests the live deploy
//
// One-time setup before the first run: `npx playwright install chromium webkit`
// (downloads the browsers; not committed, not in node_modules).
//
// The `webkit` project is real Safari's engine -- `mobile` (Pixel 7) is still
// Chromium, so it never covered Safari. WebKit is far heavier per worker than
// headless Chromium: on a small machine run it with `--workers=2`, or its
// browser processes are killed mid-test under memory pressure.
const SMOKE_URL = process.env.SMOKE_URL;

export default defineConfig({
  testDir: "./tests/e2e",
  timeout: 30_000,
  expect: { timeout: 10_000 },
  fullyParallel: true,
  reporter: [["list"]],
  use: {
    baseURL: SMOKE_URL ?? "http://localhost:5174",
    trace: "on-first-retry",
    // The production build registers sw.js. Once it controls the page, its
    // fetches skip page.route(), so the network stubs would race it.
    serviceWorkers: "block",
  },
  projects: [
    { name: "desktop", use: { ...devices["Desktop Chrome"] } },
    { name: "mobile", use: { ...devices["Pixel 7"] } },
    { name: "webkit", use: { ...devices["iPhone 14"] } },
  ],
  webServer: SMOKE_URL
    ? undefined
    : [
        {
          command: "npm run build && npm run preview",
          url: "http://localhost:5174",
          reuseExistingServer: !process.env.CI,
          timeout: 120_000,
        },
        // A second build with a dummy sponsor, for ad-slot.spec.ts.
        {
          command: "npx vite build --outDir dist-sponsor && npx vite preview --outDir dist-sponsor --port 5176",
          env: { VITE_TEST_SPONSOR: "1" },
          url: "http://localhost:5176",
          reuseExistingServer: !process.env.CI,
          timeout: 120_000,
        },
      ],
});
