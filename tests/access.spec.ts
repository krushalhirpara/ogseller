import { test, expect } from "@playwright/test";
test.use({ channel: "msedge", baseURL: "http://localhost:3000" });
for (const width of [320, 360, 390, 414, 768, 1024, 1280, 1440, 1920])
  test("account layouts " + width, async ({ page }) => {
    await page.setViewportSize({ width, height: 850 });
    for (const path of [
      "/login",
      "/register",
      "/forgot-password",
      "/reset-password",
      "/verify-email",
    ]) {
      await page.goto(path);
      await expect(page.locator("form.fields")).toBeVisible();
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth),
      ).toBe(width);
      if (path === "/login") {
        if (process.env.GOOGLE_LOGIN === "true")
          await expect(
            page.getByRole("button", { name: "Continue with Google" }),
          ).toBeVisible();
        await page.getByLabel("Show or hide password").click();
        await expect(page.locator("[name=password]")).toHaveAttribute(
          "type",
          "text",
        );
        await page.getByLabel("Switch theme").click();
        await expect(page.locator("html")).toHaveClass(/dark/);
      }
      if (path === "/register") {
        if (process.env.GOOGLE_LOGIN === "true")
          await expect(
            page.getByRole("button", { name: "Sign up with Google" }),
          ).toBeVisible();
        await expect(page.locator("html")).toHaveClass(/dark/);
        expect(
          await page
            .locator("form.fields")
            .evaluate((el: HTMLFormElement) => el.checkValidity()),
        ).toBe(false);
        await page.screenshot({
          path: "test-results/register" + width + ".png",
        });
      }
    }
  });
test("anonymous access never returns demo or seller records", async ({
  page,
}) => {
  for (const path of [
    "/dashboard",
    "/onboarding",
    ...[
      "profile",
      "business",
      "marketplaces",
      "security",
      "preferences",
      "team",
    ].map((n) => "/dashboard/settings/" + n),
  ]) {
    await page.goto(path);
    await expect(page).toHaveURL(/\/login$/);
    await expect(page.locator("body")).not.toContainText(
      /Urban Threads|Demo mode|SH-100/,
    );
  }
});
test("plan selection routes to signup without payment", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Yearly" }).click();
  await page.getByText("Choose Annual").click();
  await expect(page.getByText(/Selected plan: Annual/)).toBeVisible();
});
