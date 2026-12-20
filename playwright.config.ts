import { defineConfig } from "@playwright/test"

const baseURL = "http://127.0.0.1:3099"
export default defineConfig({
  testDir: "./tests",
  timeout: 60_000,
  workers: 1,
  use: {
    baseURL,
    browserName: "chromium",
    channel: process.env.PLAYWRIGHT_CHANNEL || (process.platform === "win32" ? "chrome" : undefined),
    viewport: { width: 1366, height: 768 },
    actionTimeout: 8_000,
    screenshot: "only-on-failure",
  },
  webServer: {
    command: "npm start",
    url: baseURL + "/health",
    reuseExistingServer: false,
    env: { PORT: "3099", BUZZ_FAST: "1", BUZZ_DB: ":memory:", BUZZ_RECOVERY: "name", PUBLIC_URL: baseURL },
  },
})

