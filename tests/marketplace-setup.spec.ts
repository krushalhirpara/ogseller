import { test, expect } from "@playwright/test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import MarketplaceSetup from "../app/dashboard/marketplace-setup";
import type { Workspace } from "../lib/workspace";
import type { Batch } from "../lib/modules";

function render(role: string, batches: Batch[] = []) {
  const w = {
    role,
    business: { id: "shop" },
    markets: ["Meesho"],
  } as Workspace;
  return renderToStaticMarkup(createElement(MarketplaceSetup, { w, batches }));
}
test("first dashboard offers all five portals and business-specific actions", () => {
  const html = render("owner");
  expect(html).toContain('open=""');
  expect(html.match(/target="_blank"/g)).toHaveLength(5);
  expect(html).toContain("/dashboard/upload?business=shop&amp;market=Meesho");
  expect(html).toContain(
    "/dashboard/settings/marketplaces?business=shop&amp;market=AJIO",
  );
  expect(render("accountant")).not.toContain("/settings/");
});
test("only active imports count toward setup", () => {
  const batch = {
    marketplace: "Meesho",
    created_at: "2026-12-24T00:00:00Z",
    rolled_back_at: null,
  } as Batch;
  expect(render("owner", [batch])).toContain("Last import · 2026-12-24");
  expect(render("owner", [batch])).not.toContain('open=""');
  expect(
    render("owner", [{ ...batch, rolled_back_at: "2026-12-25" }]),
  ).toContain('open=""');
});
