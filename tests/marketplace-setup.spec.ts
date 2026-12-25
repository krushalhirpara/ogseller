import { test, expect } from "@playwright/test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import MarketplaceSetup from "../app/dashboard/marketplace-setup";
import type { Workspace } from "../lib/workspace";
import {
  seal,
  unseal,
  consent,
  confirmAmazon,
  records,
  tokens,
} from "../lib/seller-api";

const key = Buffer.alloc(32, 1);
const c = {
  p: "amazon" as const,
  key,
  id: "fake",
  secret: "example",
  app: "app",
  redirect: "https://example.com/api/amazon/callback",
};
test("dashboard separates API connections from manual reporting", () => {
  const render = (role: string, initial = "flipkart") =>
    renderToStaticMarkup(
      createElement(MarketplaceSetup, {
        initial,
        w: { role, business: { id: "shop" } } as Workspace,
      }),
    );
  expect(render("owner", "")).toMatch(
    /<button[^>]*type="submit".*Connect a seller account<\/button>/,
  );
  expect(render("owner", "")).toContain('name="business" value="shop"');
  expect(render("owner")).toContain("Flipkart account details");
  expect(render("owner", "amazon")).toContain("Amazon account details");
  expect(render("owner", "")).toContain('name="connect" value="meesho"');
  const request = render("owner", "meesho");
  expect(request).toContain("Meesho Supplier panel login");
  expect(request).toContain("Email registered on Meesho");
  expect(request).toContain("Meesho password");
  expect(request).toContain(
    'href="https://supplier.meesho.com/panel/v3/new/login"',
  );
  expect(request).not.toContain("<input");
  expect(request).not.toContain("Store name");
  expect(render("owner", "ajio")).toContain('action="/dashboard/support"');
  expect(request).not.toContain('type="password"');
  expect(render("owner")).toContain("Seller Central");
  expect(render("owner")).toContain("Seller Hub");
  expect(render("owner")).not.toContain("Upload report");
  expect(render("accountant")).not.toContain("Checking connection");
});
test("credentials cannot move between businesses or providers", () => {
  const v = seal(key, "account:amazon:a", "refresh");
  expect(unseal(key, "account:amazon:a", v)).toBe("refresh");
  expect(() => unseal(key, "account:amazon:b", v)).toThrow();
  expect(() => unseal(key, "account:flipkart:a", v)).toThrow();
});
test("provider redirects and Amazon confirmation stay on trusted hosts", () => {
  expect(consent(c, "state").host).toBe("sellercentral.amazon.in");
  const f = consent({ ...c, p: "flipkart" }, "state");
  expect(f.host).toBe("api.flipkart.net");
  expect(f.searchParams.get("scope")).toBe("Seller_Api");
  const q = new URLSearchParams({
    amazon_state: "amazon",
    amazon_callback_uri:
      "https://sellercentral.amazon.in/apps/authorize/confirm/app",
  });
  expect(confirmAmazon(c, q, "new").searchParams.get("state")).toBe("new");
  q.set(
    "amazon_callback_uri",
    "https://example.net/apps/authorize/confirm/app",
  );
  expect(() => confirmAmazon(c, q, "new")).toThrow();
});
test("exchange, refresh and live activity only return requested fields", async () => {
  const orig = globalThis.fetch;
  try {
    globalThis.fetch = async (input, init) => {
      const url = new URL(String(input));
      if (url.host === "api.amazon.com") {
        expect(String(init?.body)).toContain("grant_type=authorization_code");
        return Response.json({
          access_token: "a",
          refresh_token: "r",
          expires_in: 3600,
        });
      }
      if (url.pathname.endsWith("/token")) {
        expect(url.searchParams.get("grant_type")).toBe("refresh_token");
        return Response.json({ access_token: "b", expires_in: 60 });
      }
      if (url.host === "sellingpartnerapi-eu.amazon.com")
        return Response.json({
          orders: [
            {
              orderId: "1",
              fulfillment: { fulfillmentStatus: "SHIPPED" },
              buyer: "private",
            },
          ],
        });
      return Response.json({
        shipments: [{ shipmentId: "2", orderItems: [{ status: "PACKED" }] }],
      });
    };
    expect((await tokens(c, "code", "state")).refresh_token).toBe("r");
    expect((await tokens({ ...c, p: "flipkart" }, "r")).access_token).toBe("b");
    expect(await records("amazon", "a")).toEqual([
      { id: "1", status: "SHIPPED" },
    ]);
    expect(await records("flipkart", "b")).toEqual([
      { id: "2", status: "PACKED" },
    ]);
  } finally {
    globalThis.fetch = orig;
  }
});
