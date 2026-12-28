import { test, expect, type Page } from "@playwright/test";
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
test("public route sweep, images, desktop and mobile layout", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  for (const path of [
    "/",
    "/features",
    "/how-it-works",
    "/about",
    "/contact",
    "/faq",
    "/privacy-policy",
    "/terms-and-conditions",
    "/help",
    "/login",
    "/register",
    "/forgot-password",
    "/reset-password",
    "/verify-account",
    "/admin/login",
  ]) {
    await page.goto(path);
    await expect(page.locator("h1")).toBeVisible();
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
      path,
    ).toBe(true);
  }
  await page.goto("/");
  await page.screenshot({
    path: "test-results/landing-desktop.png",
    fullPage: true,
  });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.reload();
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  await page.screenshot({
    path: "test-results/landing-mobile.png",
    fullPage: true,
  });
  expect(errors).toEqual([]);
});
test("farmer login, all farmer routes, analysis upload, report and owner history", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await login(page);
  await page.screenshot({
    path: "test-results/dashboard-desktop.png",
    fullPage: true,
  });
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
    await page.goto(`/farmer/${p}`);
    await expect(page.locator(".workspace-main h1")).toBeVisible();
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
      p,
    ).toBe(true);
  }
  const png = Buffer.from(
    "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jRZkAAAAASUVORK5CYII=",
    "base64",
  );
  for (const p of ["soil-analysis", "disease-detection"]) {
    await page.goto(`/farmer/${p}`);
    await page.getByLabel("Upload image", { exact: true }).setInputFiles({
      name: "test-field.png",
      mimeType: "image/png",
      buffer: png,
    });
    await expect(page.getByAltText("Selected image preview")).toBeVisible();
    await page
      .getByRole("button", { name: "Analyze image", exact: true })
      .click();
    await expect(page).toHaveURL(/\/result\//);
    await expect(page.getByText("ANALYSIS COMPLETE · SIMULATED")).toBeVisible();
    const download = page.waitForEvent("download");
    await page
      .getByRole("button", { name: "Download PDF", exact: true })
      .click();
    expect((await download).suggestedFilename()).toMatch(/\.pdf$/);
  }
  await page.goto("/farmer/history");
  await expect(page.locator("tbody tr")).toHaveCount(2);
  await page.goto("/admin/users");
  await expect(page).toHaveURL(/farmer\/dashboard/);
  await page.setViewportSize({ width: 390, height: 844 });
  for (const p of [
    "dashboard",
    "soil-analysis",
    "crop-recommendation",
    "weather",
    "chatbot",
    "history",
    "settings",
  ]) {
    await page.goto(`/farmer/${p}`);
    await expect(page.locator(".workspace-main h1")).toBeVisible();
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
      `mobile ${p}`,
    ).toBe(true);
  }
  await page.goto("/farmer/dashboard");
  await page.screenshot({
    path: "test-results/dashboard-mobile.png",
    fullPage: true,
  });
  expect(errors).toEqual([]);
});
test("admin routes, dataset upload/review, user status, knowledge and audit", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await login(page, true);
  for (const p of [
    "dashboard",
    "users",
    "users/farmer-demo",
    "datasets",
    "datasets/soil",
    "datasets/leaf",
    "datasets/upload",
    "datasets/IMG-1001",
    "models",
    "models/soil",
    "models/disease",
    "models/soil-v1",
    "models/disease-v1",
    "knowledge-base",
    "knowledge-base/create",
    "knowledge-base/kb1/edit",
    "feedback",
    "reports",
    "analytics",
    "audit-logs",
    "system-health",
    "settings",
    "profile",
  ]) {
    await page.goto(`/admin/${p}`);
    await expect(page.locator(".workspace-main h1")).toBeVisible();
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
      `admin ${p}`,
    ).toBe(true);
  }
  await page.goto("/admin/users");
  await page
    .getByRole("button", { name: "Suspend", exact: true })
    .first()
    .click();
  await page.getByRole("button", { name: "Continue", exact: true }).click();
  await expect(
    page.getByText("Farmer status updated and audit event recorded."),
  ).toBeVisible();
  await page.goto("/admin/datasets/upload");
  const png = Buffer.from(
    "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jRZkAAAAASUVORK5CYII=",
    "base64",
  );
  await page.getByLabel("Upload dataset images").setInputFiles({
    name: "dataset-soil.png",
    mimeType: "image/png",
    buffer: png,
  });
  await page.getByLabel("Village", { exact: true }).fill("Demo village");
  await page.getByLabel("Collector", { exact: true }).fill("Demo researcher");
  await page.getByRole("button", { name: "Save 1 images for review" }).click();
  await expect(page).toHaveURL(/\/admin\/datasets$/);
  await expect(page.locator(".dataset-tile")).toHaveCount(6);
  await page
    .getByRole("button", { name: "Create version", exact: true })
    .click();
  await page.getByLabel("Version name").fill("test-v2");
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Create version" })
    .click();
  await expect(page.getByText("Dataset version snapshot saved.")).toBeVisible();
  await page.goto("/admin/knowledge-base/create");
  await page.getByLabel("Title", { exact: true }).fill("Test field guidance");
  await page
    .getByLabel("Content", { exact: true })
    .fill(
      "This is demonstration field guidance requiring review by a qualified local agricultural expert.",
    );
  await page.getByLabel("Source reference").fill("Test project source");
  await page
    .getByRole("button", { name: "Save guidance", exact: true })
    .click();
  await expect(page.getByText("Test field guidance")).toBeVisible();
  await page.goto("/admin/audit-logs");
  await expect(page.getByText("Created dataset version")).toBeVisible();
  await page.goto("/admin/datasets");
  await page.screenshot({
    path: "test-results/datasets-desktop.png",
    fullPage: true,
  });
  expect(errors).toEqual([]);
});
test("language, RTL, theme and notification preferences persist", async ({
  page,
}) => {
  await login(page);
  await page.goto("/farmer/settings");
  await page.getByLabel("Language", { exact: true }).selectOption("Urdu");
  await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
  await expect(page.locator(".workspace-main h1")).toHaveText("ترتیبات");
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
  await page.screenshot({
    path: "test-results/settings-urdu.png",
    fullPage: true,
  });
  await page.getByRole("button", { name: "Change language" }).click();
  await page.getByLabel("Theme", { exact: true }).selectOption("Dark");
  await expect(page.locator("html")).toHaveClass(/dark/);
  await page
    .getByRole("switch", { name: "Image training consent", exact: true })
    .click();
  await expect(
    page.getByRole("switch", { name: "Image training consent", exact: true }),
  ).toHaveAttribute("aria-checked", "true");
  await page.reload();
  await expect(
    page.getByRole("switch", { name: "Image training consent", exact: true }),
  ).toHaveAttribute("aria-checked", "true");
  await page.goto("/farmer/alerts");
  await page
    .getByRole("button", { name: "Mark all as read", exact: true })
    .click();
  await expect(page.getByText("All alerts marked as read.")).toBeVisible();
});
