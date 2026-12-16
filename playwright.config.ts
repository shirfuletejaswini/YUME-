import { defineConfig, devices } from "@playwright/test";

const PORT = 3100;
const isCI = Boolean(process.env.CI);

/**
 * End-to-end tests run the production build in guest mode: Supabase settings
 * are blanked, so no account, password or real data is ever involved.
 *
 * In CI they reuse the build the workflow just made (CI has no Supabase
 * settings). Locally they build a separate copy into `.next-e2e`, leaving the
 * dev server and the normal build alone.
 */
const guestEnv = {
  NEXT_PUBLIC_SUPABASE_URL: "",
  NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "",
  NEXT_TELEMETRY_DISABLED: "1",
  ...(isCI ? {} : { NEXT_DIST_DIR: ".next-e2e" }),
};

export default defineConfig({
  testDir: "tests/e2e",
  fullyParallel: true,
  forbidOnly: isCI,
  retries: isCI ? 1 : 0,
  reporter: isCI ? [["list"], ["html", { open: "never" }]] : "list",
  timeout: 60_000,
  expect: { timeout: 15_000 },
  use: {
    baseURL: `http://localhost:${PORT}`,
    trace: "retain-on-failure",
  },
  projects: [
    { name: "desktop", use: { ...devices["Desktop Chrome"] } },
    {
      name: "tablet",
      // iPad-sized Chrome with touch, for the tablet layout and gestures.
      use: {
        ...devices["Desktop Chrome"],
        viewport: { width: 1024, height: 768 },
        hasTouch: true,
      },
    },
  ],
  webServer: {
    command: isCI
      ? `npm run start -- -p ${PORT}`
      : `npm run build && npm run start -- -p ${PORT}`,
    url: `http://localhost:${PORT}`,
    env: guestEnv,
    reuseExistingServer: false,
    timeout: 300_000,
  },
});
