import { test, expect } from "@playwright/test";

const routes = {
  public:
    "/ /features /how-it-works /about /contact /faq /privacy-policy /terms-and-conditions /help /login /register /forgot-password /reset-password /verify-account /admin/login",
  farmer:
    "dashboard onboarding profile soil-analysis disease-detection soil-analysis/result/a1 disease-detection/result/a2 crop-recommendation fertilizer-advice irrigation weather alerts notifications chatbot history history/a1 reports feedback settings help",
  admin:
    "dashboard users users/farmer-demo datasets datasets/soil datasets/leaf datasets/upload datasets/IMG-1001 models models/soil models/disease models/soil-v1 knowledge-base knowledge-base/create knowledge-base/kb1/edit feedback reports analytics audit-logs system-health settings profile",
};
for (const language of ["en", "ur"]) {
  for (const [role, paths] of Object.entries(routes)) {
    test(`${language} ${role} responsive routes`, async ({ page }) => {
      test.setTimeout(300000);
      await page.addInitScript(
        ({ role, language }) => {
          localStorage.setItem("agro:language", language);
          if (role === "farmer")
            localStorage.setItem(
              "agro:history",
              JSON.stringify(
                ["soil", "leaf"].map((type, i) => ({
                  id: "a" + (i + 1),
                  type,
                  owner: "farmer-demo",
                  prediction: i ? "Healthy" : "Loamy",
                  confidence: 92,
                  model: "demo",
                  date: "2026-12-28T08:40:00",
                  location: "Bahawalpur",
                  image: "/images/" + type + "-demo.jpg",
                  saved: true,
                })),
              ),
            );
          if (role !== "public")
            sessionStorage.setItem("agro:session", role + "-demo");
        },
        { role, language },
      );
      const issues: string[] = [];
      for (const path of paths.split(" ")) {
        const url = role === "public" ? path : `/${role}/${path}`;
        await page.goto(url);
        await expect(page.locator("h1").first(), url).toBeVisible();
        expect(new URL(page.url()).pathname).toBe(url);
        await page.evaluate(() => document.fonts.ready.then(() => true));
        for (const width of [320, 375, 480, 768, 1024, 1440, 1920]) {
          await page.setViewportSize({ width, height: 850 });
          if (url === "/") {
            await expect(
              page.locator('.footer-main a[href="/contact"]'),
            ).toBeVisible();
            if (width <= 480) {
              const note = await page.locator(".hero-note").boundingBox();
              const card = await page.locator(".hero-insight").boundingBox();
              expect(card!.y).toBeGreaterThan(note!.y + note!.height);
            }
          }
          if (path === "chatbot")
            await expect(page.locator(".chat-history .btn")).toBeVisible();
          const problem = await page.evaluate(async () => {
            await new Promise(requestAnimationFrame);
            const outside = Array.from(
              document.querySelectorAll<HTMLElement>("body *"),
            )
              .filter((el) => {
                const box = el.getBoundingClientRect();
                if (
                  !box.width ||
                  (box.left >= -1 && box.right <= innerWidth + 1)
                )
                  return false;
                for (
                  let parent = el.parentElement;
                  parent && parent !== document.body;
                  parent = parent.parentElement
                ) {
                  if (getComputedStyle(parent).overflowX !== "visible")
                    return false;
                }
                return !el.matches(".sidebar, input[type=file]");
              })
              .slice(0, 3)
              .map((el) => el.tagName + "." + el.className);
            return document.documentElement.scrollWidth > innerWidth ||
              outside.length
              ? outside.join(",") || "document"
              : "";
          });
          if (problem) issues.push(`${path} ${width} ${problem}`);
        }
      }
      expect(issues).toEqual([]);
    });
  }
}
