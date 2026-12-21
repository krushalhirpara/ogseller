import { readFile } from "node:fs/promises";
import readWorkbook from "read-excel-file/node";
import { test, expect } from "@playwright/test";
import { tools, slug, labels } from "../lib/tools";
import { PDFDocument } from "pdf-lib";
import write from "write-excel-file/node";
test.use({ channel: "msedge", baseURL: "http://localhost:3000" });
test("tools process synthetic inputs", async ({ page }) => {
  test.setTimeout(240000);
  const pdf = await PDFDocument.create();
  for (let j = 0; j < 2; j++) pdf.addPage().drawText("Fixture " + j);
  const sample = Buffer.from(await pdf.save());
  const sheet = Buffer.from(
    await write([[{ value: "sku" }], [{ value: "001" }]]).toArrayBuffer(),
  );
  for (const [i, t] of tools.entries()) {
    await test.step(t, async () => {
      await page.setViewportSize({ width: i % 2 ? 390 : 320, height: 820 });
      await page.goto("/tools/" + slug(t));
      await expect(page.getByRole("heading", { name: t })).toBeVisible();
      const form = page.locator("form");
      const input = form.locator("input[type=file]");
      if (await input.count()) {
        const ext =
          i === 37
            ? "xlsx"
            : i === 11 || i >= 36
              ? "csv"
              : i === 34 || (i >= 24 && i < 30)
                ? i === 28
                  ? "jpeg"
                  : "png"
                : "pdf";
        const buffer =
          ext === "pdf"
            ? sample
            : ext === "xlsx"
              ? sheet
              : ext === "csv"
                ? Buffer.from("sku,sale,cost\nA,120,50\nA,120,50")
                : await page.screenshot({ type: ext });
        const file = {
          name: "sample." + ext,
          mimeType: ["png", "jpeg"].includes(ext)
            ? "image/" + ext
            : "application/" + ext,
          buffer,
        };
        await input.setInputFiles(i === 30 ? [file, file] : file);
      }
      for (const [j, n] of labels[i].entries()) {
        const v =
          n === "Date"
            ? "2026-01-01"
            : n === "SKU column"
              ? "sku"
              : n === "Page order"
                ? "2,1"
                : n.startsWith("Page")
                  ? "1"
                  : n === "Degrees"
                    ? "90"
                    : n.includes("px")
                      ? "120"
                      : n.includes("%")
                        ? "10"
                        : "20";
        await form.locator('input[name="' + j + '"]').fill(v);
      }
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth),
      ).toEqual(page.viewportSize()?.width);
      const down =
        (await input.count()) || i === 13 || i === 14
          ? page.waitForEvent("download", { timeout: 15000 }).catch(() => null)
          : null;
      await form.locator("button").click();
      await expect(page.locator(".printout,form + [role=alert]")).toBeVisible({
        timeout: 20000,
      });
      expect(await page.locator("p[role=alert]").allTextContents()).toEqual([]);
      if (i === 15 || i === 16) {
        await page.emulateMedia({ media: "print" });
        await expect(page.locator(".printout strong")).toContainText(
          "OgSeller",
        );
        await expect(page.locator(".printout img")).toBeVisible();
        await expect(page.locator(".printout")).toContainText(
          "Your Sales. Your Profits. Your Control.",
        );
        await page.emulateMedia({ media: "screen" });
      }
      if (down) {
        const file = await down;
        expect(file?.suggestedFilename()).toContain("OgSeller");
        if (i === 36 || i === 34) {
          const bytes = await readFile(await file!.path());
          if (i === 36) {
            const [sheet] = await readWorkbook(bytes);
            expect(sheet.sheet).toBe("OgSeller Data");
            expect(sheet.data).toEqual([
              ["sku", "sale", "cost"],
              ["A", "120", "50"],
              ["A", "120", "50"],
            ]);
          } else {
            const generated = await PDFDocument.load(bytes);
            expect(generated.getCreator()).toBe("OgSeller");
            expect(generated.getPageCount()).toBeGreaterThan(0);
          }
        }
      }
    });
  }
});
test("protected services and invalid webhook", async ({ page, request }) => {
  for (const path of [
    "admin",
    "admin/users",
    "admin/businesses",
    "admin/plans",
    "admin/coupons",
    "admin/support",
    "admin/payments",
    "admin/settings",
    "admin/imports",
    "admin/subscriptions",
    "admin/audit-logs",
    "dashboard/reconciliation",
    "dashboard/upload",
    "dashboard/inventory",
    "dashboard/subscription",
  ]) {
    await page.goto("/" + path);
    await expect(page).toHaveURL(/\/login$/);
  }
  expect(
    (await request.post("/api/cashfree/webhook", { data: {} })).status(),
  ).toBe(401);
  expect((await request.post("/api/parse", { data: "x" })).status()).toBe(403);
});

test("export rejects invalid business identifiers", async ({ request }) => {
  expect((await request.get("/api/export?business=bad")).status()).toBe(400);
});
