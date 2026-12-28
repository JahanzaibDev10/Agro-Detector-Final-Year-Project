import { test, expect } from "@playwright/test";
test("recovery links open fresh forms and session password changes work", async ({
  page,
}) => {
  await page.goto("/forgot-password");
  await page
    .getByLabel("Email address", { exact: true })
    .fill("farmer@agrodetector.demo");
  await page
    .getByRole("button", { name: "Create demo recovery link", exact: true })
    .click();
  await page
    .getByRole("link", { name: "Open demo reset link", exact: true })
    .click();
  await page.getByLabel("Password", { exact: true }).fill("Recovered123!");
  await page
    .getByLabel("Confirm password", { exact: true })
    .fill("Recovered123!");
  await page
    .getByRole("button", { name: "Reset password", exact: true })
    .click();
  await expect(page.getByText("Demo reset completed.")).toBeVisible();
  await page
    .getByRole("link", { name: "Continue to login", exact: true })
    .click();
  await page
    .getByLabel("Email or mobile number")
    .fill("farmer@agrodetector.demo");
  await page.getByLabel("Password", { exact: true }).fill("Recovered123!");
  await page.getByRole("button", { name: "Login", exact: true }).click();
  await expect(page.locator(".workspace-main h1")).toBeVisible();
  await page
    .getByRole("link", { name: "Settings", exact: true })
    .first()
    .click();
  await page
    .getByLabel("Full name", { exact: true })
    .fill("Updated Demo Farmer");
  await page.getByRole("button", { name: "Save changes", exact: true }).click();
  await expect(
    page.getByText(
      "Account details saved. They will appear on your next sign-in.",
    ),
  ).toBeVisible();
  await page.getByLabel("New password", { exact: true }).fill("Changed123!");
  await page
    .getByLabel("Confirm password", { exact: true })
    .fill("Changed123!");
  await page
    .getByRole("button", {
      name: "Change password for this session",
      exact: true,
    })
    .click();
  await expect(
    page.getByText(
      "Password changed for this browser session. It resets on refresh.",
    ),
  ).toBeVisible();
  await page
    .getByRole("button", { name: "Logout", exact: true })
    .first()
    .click();
  if (await page.getByRole("link", { name: "Login", exact: true }).isVisible())
    await page.getByRole("link", { name: "Login", exact: true }).click();
  await page
    .getByLabel("Email or mobile number")
    .fill("farmer@agrodetector.demo");
  await page.getByLabel("Password", { exact: true }).fill("Changed123!");
  await page.getByRole("button", { name: "Login", exact: true }).click();
  await expect(page.locator(".workspace-main h1")).toBeVisible();
  await page.goto("/verify-account");
  await page.getByLabel("Verification code").fill("123456");
  await page
    .getByRole("button", { name: "Verify account", exact: true })
    .click();
  await expect(page.getByText("Demo account verified.")).toBeVisible();
});
