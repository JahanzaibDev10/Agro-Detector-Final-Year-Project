import { test, expect } from "@playwright/test";

for (const width of [768, 1440]) {
  test(`contact submission at ${width}px preserves entries on failure and waits for acceptance`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 850 });
    await page.clock.install();
    await page.goto("/contact");
    const form = page.locator(".contact-grid form");
    const submit = form.getByRole("button", { name: "Submit Application" });
    const fields = {
      name: "Demo Visitor",
      email: "visitor@example.test",
      phone: "+92 300 1234567",
      subject: "Application",
      message: "Please share the project details.",
    };
    for (const [key, value] of Object.entries(fields))
      await form.locator(`[name="${key}"]`).fill(value);
    let attempts = 0;
    await page.route("**/api/contact", async (route) => {
      attempts++;
      expect(route.request().postDataJSON()).toEqual(fields);
      await route.fulfill({
        status: attempts === 1 ? 503 : 201,
        json:
          attempts === 1
            ? { detail: "Submission could not be sent" }
            : { id: "saved", delivery: "accepted" },
        headers: {
          "Access-Control-Allow-Origin": "http://localhost:5179",
          "Access-Control-Allow-Credentials": "true",
        },
      });
    });
    await submit.click();
    await expect(form.getByRole("alert")).toContainText("could not be sent");
    await expect(form.locator("textarea")).toHaveValue(fields.message);
    await expect(page.locator(".contact-grid [role=status]")).toHaveCount(0);
    await page.clock.fastForward(16000);
    await submit.click();
    await expect(page.locator(".contact-grid [role=status]")).toContainText(
      "email service accepted",
    );
    expect(attempts).toBe(2);
    await page.getByRole("button", { name: "Write another message" }).click();
    await expect(form.locator("textarea")).toHaveValue("");
  });
}

test("mobile public menu reaches contact and validates required fields", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await page.goto("/");
  await page.locator('[aria-controls="public-menu"]').click();
  await page.locator("#public-menu a[href='/contact']").click();
  await expect(page.locator("#public-menu")).toBeHidden();
  const form = page.locator(".contact-grid form");
  await form.getByRole("button", { name: "Submit Application" }).click();
  await expect(form.locator(":required:invalid")).toHaveCount(5);
  await form.getByLabel("Full name").fill("Demo Visitor");
  await form.getByLabel("Email address").fill("visitor@example.test");
  await form.getByLabel("Phone number").fill("123");
  await form.getByLabel("Subject").fill("Question");
  await form.getByLabel("Message").fill("Please share more details.");
  await form.getByRole("button").click();
  await expect(form.getByRole("alert")).toContainText("7 to 15");
  await page.locator(".public-actions .language").click();
  await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
  await expect(form.getByRole("alert")).toContainText("فون");
  await page.route("**/api/contact", async (route) => {
    const payload = route.request().postDataJSON();
    expect(payload.email).toBe("visitor@example.test");
    await route.fulfill({
      status: 201,
      json: { id: "saved", delivery: "accepted" },
      headers: { "Access-Control-Allow-Origin": "*" },
    });
  });
  await expect(form.locator('input[name="website"]')).toHaveCount(0);
  await form.locator("[name=phone]").fill("03123456789");
  await form.getByRole("button").click();
  await expect(page.locator(".contact-grid [role=status]")).toContainText(
    "محفوظ ہو گئی",
  );
});

for (const role of ["farmer", "admin"])
  test(
    role + " sidebar expands on mobile after desktop collapse",
    async ({ page }) => {
      await page.addInitScript(
        (role) => sessionStorage.setItem("agro:session", role + "-demo"),
        role,
      );
      await page.goto("/" + role + "/dashboard");
      await page.getByLabel("Collapse navigation").click();
      await expect(page.locator(".portal")).toHaveClass(/collapsed/);
      await page.setViewportSize({ width: 320, height: 568 });
      await page.locator(".bottom-nav button").click();
      await expect(page.locator(".sidebar nav a span").first()).toBeVisible();
      await page.keyboard.press("Escape");
      await expect(page.locator(".sidebar")).toBeHidden();
      await page.locator(".topbar .language").click();
      await page.locator(".topbar [aria-controls='portal-menu']").click();
      await page.locator(".sidebar a[href='/" + role + "/settings']").click();
      await expect(page).toHaveURL(new RegExp(role + "/settings$"));
      await expect(page.locator(".sidebar")).toBeHidden();
      await page.locator(".bottom-nav a").first().click();
      await expect(page).toHaveURL(new RegExp(role + "/dashboard$"));
    },
  );
