import { test, expect } from "@playwright/test";
import fs from "node:fs/promises";
test("Urdu advisory report embeds its Arabic font and downloads", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("/login");
  await page
    .getByLabel("Email or mobile number")
    .fill("farmer@agrodetector.demo");
  await page.getByLabel("Password", { exact: true }).fill("Farmer123!");
  await page.getByRole("button", { name: "Login", exact: true }).click();
  await expect(page.locator(".workspace-main h1")).toBeVisible();
  await page.goto("/farmer/irrigation");
  await page
    .getByRole("button", { name: "Generate plan", exact: true })
    .click();
  await page.getByRole("button", { name: "Change language" }).click();
  await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
  const event = page.waitForEvent("download");
  await page
    .getByRole("button", { name: "پی ڈی ایف ڈاؤن لوڈ", exact: true })
    .click();
  const download = await event;
  await download.saveAs("test-results/urdu-irrigation.pdf");
  const pdf = await fs.readFile("test-results/urdu-irrigation.pdf");
  expect(pdf.subarray(0, 4).toString()).toBe("%PDF");
  expect(pdf.toString("latin1")).toContain("NotoNaskhArabic");
  expect(errors).toEqual([]);
});
