import { defineConfig } from "@playwright/test";
export default defineConfig({
  testDir: "./e2e",
  timeout: 120000,
  fullyParallel: false,
  workers: 1,
  reporter: [
    ["list"],
    ["json", { outputFile: "test-results/browser-results.json" }],
  ],
  use: {
    baseURL: "http://localhost:5179",
    channel: "chrome",
    headless: true,
    viewport: { width: 1440, height: 1000 },
    actionTimeout: 15000,
    screenshot: "only-on-failure",
  },
  webServer: {
    command:
      "npm run dev -- --host localhost --mode fixtures --port 5179 --strictPort --bypass-lock",
    url: "http://localhost:5179",
    env: {
      VITE_API_MODE: "mock",
      VITE_API_BASE_URL: "http://localhost:5179/api",
    },
    reuseExistingServer: false,
    timeout: 60000,
  },
});
