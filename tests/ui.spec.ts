import { test, expect } from "@playwright/test";
test.use({ channel: "msedge", baseURL: "http://localhost:3000" });
for (const width of [320, 360, 390, 414, 768, 1024, 1280, 1440, 1920])
  test("demo " + width, async ({ page }) => {
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await page.setViewportSize({ width, height: 900 });
    for (const path of ["/", "/demo"]) {
      await page.goto(path);
      await (path === "/" ? page.frameLocator("iframe") : page)
        .locator(".recharts-area-curve")
        .first()
        .waitFor();
      await page.evaluate(() => document.fonts.ready);
      await page.screenshot({
        path:
          "test-results/" + width + (path === "/" ? "home" : "dash") + ".png",
      });
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth),
      ).toBe(width);
    }
    await page
      .getByLabel("Marketplace", { exact: true })
      .selectOption("Amazon");
    await page.getByLabel("Period", { exact: true }).selectOption("2");
    await page.getByText("Pending Settlement", { exact: true }).click();
    await page.locator("td button").first().click();
    await expect(page.locator("dialog")).toBeVisible();
    await page.keyboard.press("Escape");
    if (width <= 900) await page.getByLabel("Toggle sidebar").click();
    await page.getByRole("button", { name: "Analytics" }).click();
    await expect(page.locator(".metrics button")).toHaveCount(12);
    expect(errors).toEqual([]);
  });
