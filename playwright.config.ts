import { defineConfig, devices } from "@playwright/test";

const baseURL = "http://localhost:3100";

export default defineConfig({
  testDir: "e2e",
  reporter: "list",
  fullyParallel: true,
  retries: process.env.CI ? 1 : 0,
  use: { baseURL, trace: "retain-on-failure" },
  projects: [
    {
      name: "chromium",
      use: {
        ...devices["Desktop Chrome"],
        // Set to "chrome" to use an installed browser instead of the download.
        channel: process.env.PLAYWRIGHT_CHANNEL,
      },
    },
  ],
  webServer: {
    command: "pnpm db:migrate && pnpm build && pnpm start --port 3100",
    url: baseURL,
    env: { PAYMENTS: process.env.PAYMENTS ?? "simulator" },
    reuseExistingServer: !process.env.CI,
    timeout: 180_000,
  },
});
