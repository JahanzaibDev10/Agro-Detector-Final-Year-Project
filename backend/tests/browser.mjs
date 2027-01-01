import { chromium, expect } from "@playwright/test";
import { randomUUID } from "node:crypto";
import { createInterface } from "node:readline";
const pipe = createInterface({ input: process.stdin });
const inbox = pipe[Symbol.asyncIterator]();
const browser = await chromium.launch({ channel: "chrome" });
try {
  const page = await browser.newPage({ baseURL: process.env.WEB });
  page.setDefaultTimeout(20000);
  page.setDefaultNavigationTimeout(100000);
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("response", (r) => {
    if (r.status() >= 400 && !r.url().endsWith("/auth/me"))
      console.log(r.status(), new URL(r.url()).pathname);
  });
  const fill = (label, value) =>
    page.getByLabel(label, { exact: true }).fill(value);
  const button = (name) =>
    page.getByRole("button", { name, exact: true }).click();
  async function checkWidths() {
    await page.evaluate(() => document.fonts.ready.then(() => true));
    for (const width of [320, 375, 768, 1024, 1440]) {
      await page.setViewportSize({ width, height: 900 });
      // Allow the responsive charts to process their ResizeObserver updates.
      await expect
        .poll(
          () =>
            page.evaluate(async () => {
              await new Promise(requestAnimationFrame);
              return document.documentElement.scrollWidth;
            }),
          { timeout: 2000 },
        )
        .toBeLessThanOrEqual(width);
    }
  }
  async function openLink(kind) {
    let timer;
    try {
      const { value } = await Promise.race([
        inbox.next(),
        new Promise((_, reject) => {
          timer = setTimeout(() => reject(new Error("No message")), 15000);
        }),
      ]);
      if (!value?.startsWith(process.env.WEB + "/" + kind + "#token="))
        throw new Error();
      await page.goto(value);
    } catch {
      throw new Error("Test email link unavailable");
    } finally {
      clearTimeout(timer);
    }
  }
  let password = "T!7a" + randomUUID();
  await page.goto("/register");
  await fill("Full name", "Browser Farmer");
  await fill("Mobile number", "03001234567");
  await fill("Email address", "browser@example.com");
  await fill("Password", password);
  await fill("Confirm password", password);
  await page.getByRole("checkbox").check();
  await button("Create farmer account");
  await page.waitForURL("**/farmer/onboarding");
  await fill("Tehsil", "City");
  await fill("Village", "Field");
  await fill("Farm size (acres)", "6");
  await button("Save & explore your dashboard");
  await expect(page.locator(".farm-hero")).toContainText("6");
  await page.reload();
  await expect(page.locator(".farm-hero")).toContainText("6");
  await openLink("verify-account");
  await button("Verify account");
  await expect(
    page.getByText("Email verified.", { exact: true }),
  ).toBeVisible();
  await page.waitForURL("**/login");
  await page.goto("/farmer/settings");
  await expect(page.getByText("Email verified", { exact: true })).toBeVisible();
  await page.goto("/farmer/soil-analysis");
  await page
    .getByLabel("Upload image", { exact: true })
    .setInputFiles("public/images/soil-demo.jpg");
  await button("Save image");
  await expect(
    page.getByText("Awaiting inference", { exact: true }),
  ).toBeVisible();
  await expect
    .poll(() =>
      page
        .getByAltText("Your uploaded image")
        .evaluate((img) => img.naturalWidth),
    )
    .toBeGreaterThan(0);
  await button("Save manual classification");
  await expect(page.getByText("Manual soil selection saved.")).toBeVisible();
  await page.goto("/farmer/notifications");
  await button("Mark as read");
  await expect(
    page.getByRole("button", { name: "Mark as read", exact: true }),
  ).toBeDisabled();
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto("/farmer/dashboard");
  await expect(page.locator(".farm-hero")).toBeVisible();
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(375);
  await page.setViewportSize({ width: 1440, height: 960 });
  await page.goto("/farmer/disease-detection");
  await expect(page.getByText("Cotton disease reference")).toBeVisible();
  await page.goto("/farmer/crop-recommendation");
  await button("Get recommendations");
  await button("Save recommendation");
  await expect(
    page.getByText("Recommendation saved to your reports."),
  ).toBeVisible();
  await page.goto("/farmer/feedback");
  await button("5 stars");
  await fill("Your feedback", "A useful field dashboard.");
  await button("Submit feedback");
  await expect(
    page.getByText("Your feedback has been saved for admin review."),
  ).toBeVisible();
  await page.goto("/contact");
  await fill("Full name", "Browser Farmer");
  await fill("Phone number", "03001234567");
  await fill("Email address", "browser@example.com");
  await fill("Subject", "Integration test");
  await fill("Message", "Isolated browser test only.");
  await button("Submit Application");
  await expect(page.getByText("Application saved.")).toBeVisible();
  const keys = await page.evaluate(() =>
    Object.keys(localStorage).concat(Object.keys(sessionStorage)),
  );
  expect(
    keys.filter(
      (k) =>
        k.startsWith("agro:") && !["agro:theme", "agro:language"].includes(k),
    ),
  ).toEqual([]);
  await page.goto("/farmer/settings");
  await page.locator(".sidebar-bottom button").click();
  await page.waitForURL(process.env.WEB + "/");
  await expect
    .poll(async () =>
      (await page.context().cookies()).some((c) => c.name === "agro_access"),
    )
    .toBe(false);
  await page.goto("/farmer/dashboard");
  await page.waitForURL("**/login");
  await page.goto("/forgot-password");
  await fill("Email address", "browser@example.com");
  await button("Send reset link");
  await expect(
    page.getByText("Check your email.", { exact: true }),
  ).toBeVisible();
  await openLink("reset-password");
  password = "N!9z" + randomUUID();
  await fill("Password", password);
  await fill("Confirm password", password);
  await button("Reset password");
  await expect(page.getByText("Password reset complete.")).toBeVisible();
  await page.waitForURL("**/login");
  await fill("Email or mobile number", "browser@example.com");
  await fill("Password", password);
  await button("Login");
  await expect(page.locator(".farm-hero")).toContainText("6");
  await page.goto("/admin/users");
  await page.waitForURL("**/farmer/dashboard");
  await page.goto("/admin/login");
  await fill("Email or mobile number", "user9@example.com");
  await fill("Password", process.env.TEST_ADMIN_PASSWORD);
  await button("Login");
  await page.waitForURL("**/admin/dashboard");
  await expect(page.getByText("Database totals")).toBeVisible();
  await expect(page.getByText("verified · 1", { exact: true })).toBeVisible();
  await checkWidths();
  await page.goto("/admin/users");
  await page
    .getByLabel("Verification", { exact: true })
    .selectOption("Verified");
  await expect(
    page.getByText("browser@example.com", { exact: true }),
  ).toBeVisible();
  await checkWidths();
  await button("Suspend");
  await button("Continue");
  await expect(
    page.getByRole("button", { name: "Activate", exact: true }),
  ).toBeVisible();
  await button("Activate");
  await button("Continue");
  await expect(
    page.getByRole("button", { name: "Suspend", exact: true }),
  ).toBeVisible();
  await page.goto("/admin/detections");
  await page.getByLabel("Detection type").selectOption("leaf");
  await expect(page.getByText("No matching records.")).toBeVisible();
  await page.getByLabel("Detection type").selectOption("soil");
  await expect(page.getByAltText("Field upload")).toBeVisible();
  await checkWidths();
  await page.goto("/admin/contact-messages");
  await expect(page.getByText("Updating records…")).toHaveCount(0);
  await expect(page.getByText("Integration test")).toBeVisible();
  await checkWidths();
  const savedContact = page.waitForResponse(
    (r) =>
      r.url().includes("/admin/contact-messages/") &&
      r.request().method() === "PATCH",
  );
  await page.getByLabel("Review status").selectOption("Read");
  expect((await savedContact).status()).toBe(200);
  await expect(
    page.locator(".toast").filter({ hasText: "Updated." }),
  ).toBeVisible();
  await page.reload();
  await expect(page.getByLabel("Review status")).toHaveValue("Read");
  await page.goto("/admin/feedback");
  await button("Review");
  await page
    .getByRole("dialog")
    .getByLabel("Review status")
    .selectOption("Reviewed");
  await expect(page.getByText("Feedback review status saved.")).toBeVisible();
  await page.goto("/admin/system-health");
  await expect(page.getByText(/MongoDB · .* ms/)).toBeVisible();
  const checked = page.waitForResponse(
    (r) =>
      r.url().endsWith("/health/services") && r.request().method() === "GET",
  );
  await button("Refresh health check");
  expect((await checked).status()).toBe(200);
  await page.locator(".sidebar-bottom button").click();
  await page.waitForURL(process.env.WEB + "/");
  await page.goto("/admin/dashboard");
  await page.waitForURL("**/admin/login");
  expect(errors).toEqual([]);
} finally {
  pipe.close();
  process.stdin.unref?.();
  await browser.close();
}
