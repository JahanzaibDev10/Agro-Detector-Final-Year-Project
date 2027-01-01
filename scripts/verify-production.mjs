// Verify the public shell without reaching Atlas or sending credentials.
import { chromium, expect } from "@playwright/test";
import { preview } from "vite";
import fs from "node:fs/promises";

const server = await preview({
  preview: { host: "localhost", port: 4173, strictPort: true },
});
let browser;
try {
  browser = await chromium.launch({ channel: "chrome" });
  const context = await browser.newContext({
    baseURL: "http://localhost:4173",
  });
  const page = await context.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.name));
  await page.route("**/api/**", (route) => route.abort());
  await page.goto("/");
  await page.evaluate(() =>
    Promise.race([
      navigator.serviceWorker.ready.then(() => true),
      new Promise((_, reject) =>
        setTimeout(() => reject(new Error("Worker install timed out")), 20000),
      ),
    ]),
  );
  await expect(page.getByRole("heading", {level:1})).toBeVisible({ timeout: 15000 });
  await page.reload();
  const assets = await page.evaluate(async () => {
    const name = (await caches.keys()).find((k) => k.startsWith("agro-shell"));
    return (await (await caches.open(name)).keys()).map(
      (r) => new URL(r.url).pathname,
    );
  });
  expect(assets).toContain("/index.html");
  expect(assets).toContain("/images/hero-field.jpg");
  expect(assets.some((p) => p.startsWith("/api/"))).toBe(false);
  await context.setOffline(true);
  await page.goto("/about");
  await expect(page.locator(".about-grid")).toBeVisible({ timeout: 15000 });
  await page.goto("/admin/dashboard");
  await expect(page).toHaveURL(/admin\/login/, { timeout: 15000 });
  await expect(page.locator(".demo-credentials")).toHaveCount(0);
  await expect(page.locator(".workspace-main")).toHaveCount(0);
  expect(errors).toEqual([]);
  await fs.mkdir("test-results", { recursive: true });
  await fs.writeFile(
    "test-results/production-offline.json",
    JSON.stringify(
      {
        passed: true,
        cachedAssets: assets.length,
        offlinePublicNavigation: true,
        privateRoutesProtected: true,
        runtimeErrors: errors,
      },
      null,
      2,
    ),
  );
  console.log(
    "Production shell and offline access checks passed. Public assets",
    assets.length,
  );
} finally {
  await browser?.close();
  await server.close();
}
