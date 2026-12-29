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
      "npm run dev -- --host localhost --port 5179 --strictPort --bypass-lock",
    url: "http://localhost:5179",
    env: {
      VITE_EMAILJS_SERVICE_ID: "test-service",
      VITE_EMAILJS_TEMPLATE_ID: "test-template",
      VITE_EMAILJS_PUBLIC_KEY: "test-public-key",
    },
    reuseExistingServer: false,
    timeout: 60000,
  },
});
