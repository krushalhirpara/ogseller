import { test, expect } from "@playwright/test";
test.use({ channel: "msedge", baseURL: "http://localhost:3000" });
test("OgSeller identity and themes", async ({ page, request }) => {
  await page.goto("/");
  await expect(page).toHaveTitle(/OgSeller/);
  await expect(page.locator('meta[name="application-name"]')).toHaveAttribute(
    "content",
    "OgSeller",
  );
  const logo = page.locator("header .logo").first();
  await expect(logo).toHaveText("OgSeller");
  await expect(logo).toHaveCSS("color", "rgb(15, 23, 42)");
  await expect(logo.locator("span")).toHaveCSS("color", "rgb(37, 99, 235)");
  await page.getByRole("button", { name: "Switch theme" }).first().click();
  await expect(logo.locator("span")).toHaveCSS("color", "rgb(119, 172, 255)");
  const icon = await page
    .locator('link[rel="icon"]')
    .first()
    .getAttribute("href");
  expect(await (await request.get(icon!)).text()).toBe(
    await (await request.get("/bag.svg")).text(),
  );
  for (const path of ["/ogseller-dark.svg", "/ogseller-light.svg"]) {
    expect(
      await page.evaluate(async (src) => {
        const i = new Image();
        i.src = src;
        await i.decode();
        return i.naturalWidth;
      }, path),
    ).toBeGreaterThan(0);
  }
  for (const path of ["/login", "/register", "/missing-page"]) {
    await page.goto(path);
    await expect(page.locator(".logo").first()).toHaveText("OgSeller");
  }
  await expect(
    page.getByRole("heading", { name: "Page not found" }),
  ).toBeVisible();
});
