import { test, expect, type Page } from "@playwright/test";
import fs from "node:fs/promises";
async function login(page: Page, admin = false) {
  await page.goto(admin ? "/admin/login" : "/login");
  await page
    .getByLabel("Email or mobile number")
    .fill(admin ? "admin@agrodetector.demo" : "farmer@agrodetector.demo");
  await page
    .getByLabel("Password", { exact: true })
    .fill(admin ? "Admin123!" : "Farmer123!");
  await page.getByRole("button", { name: "Login", exact: true }).click();
  await expect(page.locator(".workspace-main h1")).toBeVisible();
}
const png = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jRZkAAAAASUVORK5CYII=",
  "base64",
);
test("recommendations generate, save and download a valid PDF", async ({
  page,
}) => {
  await login(page);
  for (const [path, button] of [
    ["crop-recommendation", "Get recommendations"],
    ["fertilizer-advice", "Get fertilizer guidance"],
    ["irrigation", "Generate plan"],
  ]) {
    await page.goto("/farmer/" + path);
    await page.getByRole("button", { name: button, exact: true }).click();
    await expect(
      page.getByRole("button", {
        name: path === "irrigation" ? "Save plan" : "Save recommendation",
        exact: true,
      }),
    ).toBeVisible();
    await page
      .getByRole("button", {
        name: path === "irrigation" ? "Save plan" : "Save recommendation",
        exact: true,
      })
      .click();
    await expect(
      page.getByText("Recommendation saved to your reports."),
    ).toBeVisible();
  }
  const event = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download PDF", exact: true }).click();
  const download = await event;
  await download.saveAs("test-results/irrigation-report.pdf");
  expect(
    (await fs.readFile("test-results/irrigation-report.pdf"))
      .subarray(0, 4)
      .toString(),
  ).toBe("%PDF");
  await page.goto("/farmer/reports");
  await expect(page.locator(".saved-recommendations>div")).toHaveCount(3);
});
test("assistant consented context, conversation tools and feedback admin review", async ({
  page,
}) => {
  await login(page);
  await page.goto("/farmer/soil-analysis");
  await page
    .getByLabel("Upload image", { exact: true })
    .setInputFiles({ name: "soil.png", mimeType: "image/png", buffer: png });
  await page
    .getByRole("button", { name: "Analyze image", exact: true })
    .click();
  await expect(page).toHaveURL(/\/result\//);
  await page
    .getByRole("link", { name: "Ask Agro Assistant", exact: true })
    .click();
  await page.getByRole("switch", { name: /Include analysis context/ }).click();
  await page
    .getByRole("button", {
      name: "Which crop is suitable for loamy soil?",
      exact: true,
    })
    .click();
  await expect(page.locator(".chat-message.assistant")).toContainText(
    "Context: Loamy",
  );
  await page.getByRole("button", { name: "Thumbs up", exact: true }).click();
  await page
    .getByRole("button", { name: "New conversation", exact: true })
    .click();
  await expect(page.locator(".chat-welcome")).toBeVisible();
  await page.goto("/farmer/feedback");
  await page.getByRole("button", { name: "5 stars", exact: true }).click();
  await page
    .getByLabel("Your feedback", { exact: true })
    .fill(
      "The demonstration tools helped me understand the crop planning workflow.",
    );
  await page
    .getByRole("button", { name: "Submit feedback", exact: true })
    .click();
  await expect(
    page.getByText("Your feedback has been saved for admin review."),
  ).toBeVisible();
  await login(page, true);
  await page.goto("/admin/feedback");
  await page.getByRole("button", { name: "Review", exact: true }).click();
  await page
    .getByRole("dialog")
    .getByLabel("Review status")
    .selectOption("Reviewed");
  await expect(page.getByText("Feedback review status saved.")).toBeVisible();
});
test("offline image queue retries after reconnecting", async ({
  page,
  context,
}) => {
  await login(page);
  await page.goto("/farmer/soil-analysis");
  await page
    .getByLabel("Upload image", { exact: true })
    .setInputFiles({ name: "queued.png", mimeType: "image/png", buffer: png });
  await context.setOffline(true);
  await page
    .getByRole("button", { name: "Queue analysis", exact: true })
    .click();
  await expect(
    page.getByText("Analysis queued. Retry it from History when online."),
  ).toBeVisible();
  await context.setOffline(false);
  await page.goto("/farmer/history");
  await expect(page.getByText("1/5 analyses pending")).toBeVisible();
  await page
    .getByRole("button", { name: "Retry queued analyses", exact: true })
    .click();
  await expect(page.getByText("Queued analyses completed.")).toBeVisible();
  await expect(page.locator("tbody tr")).toHaveCount(1);
});
test("mobile portal routes remain within viewport and images load", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await login(page);
  for (const p of [
    "dashboard",
    "onboarding",
    "profile",
    "soil-analysis",
    "disease-detection",
    "crop-recommendation",
    "fertilizer-advice",
    "weather",
    "alerts",
    "irrigation",
    "chatbot",
    "history",
    "reports",
    "feedback",
    "settings",
    "notifications",
    "help",
  ]) {
    await page.goto("/farmer/" + p);
    await expect(page.locator(".workspace-main h1")).toBeVisible();
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
      `farmer mobile ${p}`,
    ).toBe(true);
  }
  await login(page, true);
  for (const p of [
    "dashboard",
    "users",
    "users/farmer-demo",
    "datasets",
    "datasets/upload",
    "datasets/IMG-1001",
    "models",
    "models/disease-v1",
    "knowledge-base",
    "knowledge-base/create",
    "feedback",
    "reports",
    "analytics",
    "audit-logs",
    "system-health",
    "settings",
    "profile",
  ]) {
    await page.goto("/admin/" + p);
    await expect(page.locator(".workspace-main h1")).toBeVisible();
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
      `admin mobile ${p}`,
    ).toBe(true);
  }
  await page.goto("/");
  await page
    .locator("img")
    .evaluateAll((images) => images.forEach((i) => (i.loading = "eager")));
  await page.waitForFunction(() =>
    Array.from(document.images).every((i) => i.complete && i.naturalWidth > 0),
  );
});
