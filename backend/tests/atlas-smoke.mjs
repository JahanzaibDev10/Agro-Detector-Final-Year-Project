// Read-only check for the running application. No authentication or test records needed.
import { chromium, expect } from "@playwright/test";
const browser = await chromium.launch({ channel: "chrome" });
try {
  const page = await browser.newPage({ baseURL: "http://localhost:5173" });
  page.setDefaultNavigationTimeout(90000);
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.name));
  const response = page.waitForResponse(
    (r) => r.url().startsWith("http://localhost:8000/api/diseases?"),
    { timeout: 90000 },
  );
  await page.goto("/features");
  const result = await response;
  expect(result.status()).toBe(200);
  const { items } = await result.json();
  expect(items.length).toBeGreaterThanOrEqual(3);
  for (const name of [
    "Cotton Leaf Curl Disease",
    "Bacterial Blight",
    "Alternaria Leaf Spot",
  ]) {
    const reference = items.find((d) => d.name === name);
    expect(Boolean(reference)).toBe(true);
    const panel = page.locator("details").filter({ hasText: name }).first();
    await panel.locator("summary").click();
    await expect(panel).toContainText(reference.symptoms);
  }
  for (const width of [1440, 375, 320]) {
    await page.setViewportSize({ width, height: 850 });
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(width);
  }
  const health = await page.evaluate(async () =>
    (
      await fetch("http://localhost:8000/api/health/services", {
        credentials: "include",
      })
    ).json(),
  );
  expect(health.database.status).toBe("Connected");
  expect(health.backend.status).toBe("Connected");
  for (const k of ["inference", "weather", "chatbot"])
    expect(health[k]).toBe("Not Connected");
  await page.goto("/admin/dashboard");
  await page.waitForURL("**/admin/login");
  expect(errors).toEqual([]);
  console.log(
    "PASS. Live browser rendered three Atlas references, three widths, guest redirect, service status. Ping ms",
    health.database.latency_ms,
  );
} finally {
  await browser.close();
}
