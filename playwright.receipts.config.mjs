import { defineConfig } from "@playwright/test";
export default defineConfig({
  testDir: "./tests",
  testMatch: ["receipt-ui.spec.mjs", "dashboard-layout.spec.mjs"],
  workers: 1,
  timeout: 120000,
  use: {
    baseURL: process.env.RECEIPTS_UI_URL || "http://localhost:8091",
    headless: true,
    actionTimeout: 30000,
    navigationTimeout: 30000,
    trace: "retain-on-failure",
    launchOptions: process.env.CHROMIUM_PATH
      ? { executablePath: process.env.CHROMIUM_PATH }
      : {},
    viewport: { width: 430, height: 932 },
  },
});
