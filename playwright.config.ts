import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: "./e2e",
  // Sequential: account.spec.ts performs several UI sign-ups, and Better Auth
  // allows only 8 sign-ups per 60s per IP, so parallel workers trip the limit.
  workers: 1,
  // Generous per-test budget: `next dev` compiles routes on first request.
  timeout: 90000,
  fullyParallel: false,
  retries: 0,
  use: {
    baseURL: "http://localhost:3000",
    channel: "chrome",
  },
  webServer: {
    command: "npm run dev",
    port: 3000,
    reuseExistingServer: true,
    timeout: 120000,
  },
});
