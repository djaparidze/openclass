import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: "test/e2e",
  workers: 1,
  timeout: 60_000,
  use: { baseURL: "http://localhost:3399", viewport: { width: 1440, height: 900 } },
  webServer: { command: "node test/e2e/serve.mjs", url: "http://localhost:3399/api/courses", reuseExistingServer: false, timeout: 60_000 },
});
