import { test, expect } from "@playwright/test";
import fs from "node:fs/promises";
test("dataset bulk review and ZIP, simulated model promotion/retirement, knowledge publish/retire", async ({
  page,
}) => {
  await page.goto("/admin/login");
  await page
    .getByLabel("Email or mobile number")
    .fill("admin@agrodetector.demo");
  await page.getByLabel("Password", { exact: true }).fill("Admin123!");
  await page.getByRole("button", { name: "Login", exact: true }).click();
  await expect(page.locator(".workspace-main h1")).toBeVisible();
  await page.goto("/admin/datasets");
  await page.locator(".dataset-image input").nth(0).check();
  await page.locator(".dataset-image input").nth(1).check();
  await page.getByLabel("Bulk class label").selectOption("Loamy");
  await page.getByRole("button", { name: "Apply label", exact: true }).click();
  await expect(page.getByText("Labels updated.")).toBeVisible();
  await page.getByRole("button", { name: "Approve", exact: true }).click();
  await expect(page.getByText("Images approved.")).toBeVisible();
  const zip = page.waitForEvent("download");
  await page
    .getByRole("button", { name: "Export images ZIP", exact: true })
    .click();
  await (await zip).saveAs("test-results/dataset-export.zip");
  expect(
    (await fs.readFile("test-results/dataset-export.zip"))
      .subarray(0, 2)
      .toString(),
  ).toBe("PK");
  await page.goto("/admin/models");
  const model = page.locator(".model-card").filter({ hasText: "v1.1-demo" });
  await model
    .getByRole("button", { name: "Simulate promotion", exact: true })
    .click();
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Continue", exact: true })
    .click();
  await expect(model.locator(".badge")).toHaveText("Active");
  await model.getByRole("button", { name: "Retire", exact: true }).click();
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Continue", exact: true })
    .click();
  await expect(model.locator(".badge")).toHaveText("Retired");
  await page.goto("/admin/knowledge-base/kb1/edit");
  await page
    .getByLabel("Reviewer", { exact: true })
    .fill("Demo agricultural reviewer");
  await page.getByLabel("Publication status").selectOption("Approved");
  await page
    .getByRole("button", { name: "Save guidance", exact: true })
    .click();
  const guidance = page
    .locator(".knowledge-grid>article")
    .filter({ hasText: "Understanding loamy soil" });
  await expect(guidance.locator(".badge")).toHaveText("Approved");
  await guidance.getByRole("button", { name: "Retire", exact: true }).click();
  await expect(guidance.locator(".badge")).toHaveText("Retired");
  await page.goto("/admin/audit-logs");
  await page.getByRole("textbox", { name: "Search audit logs" }).fill("model");
  await expect(page.locator("tbody tr")).toHaveCount(2);
});
test("validated contact, new farmer registration and onboarding save", async ({
  page,
}) => {
  await page.goto("/contact");
  await page.getByLabel("Full name", { exact: true }).fill("Demo Visitor");
  await page
    .getByLabel("Email address", { exact: true })
    .fill("visitor@example.test");
  await page
    .getByLabel("Subject", { exact: true })
    .fill("Research demonstration");
  await page
    .getByLabel("Message", { exact: true })
    .fill(
      "I would like to learn about the local agricultural dataset initiative.",
    );
  await page.getByRole("button", { name: "Send message", exact: true }).click();
  await expect(page.getByText("Your message is saved.")).toBeVisible();
  await page.goto("/register");
  await page.getByLabel("Full name", { exact: true }).fill("Demo New Farmer");
  await page.getByLabel("Mobile number", { exact: true }).fill("03007654321");
  await page
    .getByLabel("Email address", { exact: true })
    .fill("newfarmer@example.test");
  await page.getByLabel("Password", { exact: true }).fill("NewFarmer123!");
  await page
    .getByLabel("Confirm password", { exact: true })
    .fill("NewFarmer123!");
  await page.getByRole("checkbox").check();
  await page
    .getByRole("button", { name: "Create farmer account", exact: true })
    .click();
  await expect(page).toHaveURL(/farmer\/onboarding/);
  await page.getByLabel("Village", { exact: true }).fill("Demo village");
  await page.getByLabel("Farm size (acres)", { exact: true }).fill("5");
  await page
    .getByRole("button", { name: "Save & explore your dashboard", exact: true })
    .click();
  await expect(page).toHaveURL(/farmer\/dashboard/);
  await expect(page.locator(".farm-hero")).toContainText("5");
});
