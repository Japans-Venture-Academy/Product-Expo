import { defineConfig, devices } from "@playwright/test";

// End-to-end tests drive the app running in Docker (`docker compose up -d`)
// against the local Supabase stack (`supabase start`). There is no webServer
// entry: the tests use whatever is already serving localhost:3000.
// They reset the local database, so never point them at the cloud project.

try {
  process.loadEnvFile(".env.local");
} catch {
  // Variables may come from the environment instead.
}

export default defineConfig({
  testDir: "e2e",
  // One event_state row is shared by everyone, so tests must not overlap.
  fullyParallel: false,
  workers: 1,
  timeout: 180_000,
  expect: { timeout: 10_000 },
  reporter: [["list"]],
  use: {
    ...devices["Pixel 7"],
    baseURL: process.env.E2E_BASE_URL ?? "http://localhost:3000",
    navigationTimeout: 60_000,
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
  },
});
