import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";
import { z } from "zod";
import { siteOrigin } from "./site";

export type Provider = "amazon" | "flipkart";
export function config(p: Provider) {
  const amazon = p === "amazon";
  const id = amazon
    ? process.env.AMAZON_LWA_CLIENT_ID
    : process.env.FLIPKART_CLIENT_ID;
  const secret = amazon
    ? process.env.AMAZON_LWA_CLIENT_SECRET
    : process.env.FLIPKART_CLIENT_SECRET;
  const app = process.env.AMAZON_SP_API_APP_ID;
  const key = process.env.SELLER_TOKEN_KEY;
  if (
    !id ||
    !secret ||
    (amazon && !app) ||
    !key ||
    !/^[a-f0-9]{64}$/i.test(key)
  )
    return null;
  return {
    p,
    id,
    secret,
    app: app || "",
    key: Buffer.from(key, "hex"),
    redirect: siteOrigin() + "/api/" + p + "/callback",
  };
}
type Config = NonNullable<ReturnType<typeof config>>;
export function seal(key: Buffer, scope: string, value: string) {
  const iv = randomBytes(12),
    cipher = createCipheriv("aes-256-gcm", key, iv);
  cipher.setAAD(Buffer.from(scope));
  return Buffer.concat([
    iv,
    cipher.update(value, "utf8"),
    cipher.final(),
    cipher.getAuthTag(),
  ]).toString("base64url");
}
export function unseal(key: Buffer, scope: string, value: string) {
  const data = Buffer.from(value, "base64url"),
    cipher = createDecipheriv("aes-256-gcm", key, data.subarray(0, 12));
  cipher.setAAD(Buffer.from(scope));
  cipher.setAuthTag(data.subarray(-16));
  return Buffer.concat([
    cipher.update(data.subarray(12, -16)),
    cipher.final(),
  ]).toString();
}
const flip = "https://api.flipkart.net/oauth-service/oauth/";
export function consent(c: Config, state: string) {
  const u = new URL(
    c.p === "amazon"
      ? "https://sellercentral.amazon.in/apps/authorize/consent"
      : flip + "authorize",
  );
  u.searchParams.set("state", state);
  if (c.p === "amazon") {
    u.searchParams.set("application_id", c.app);
    if (process.env.AMAZON_DRAFT === "true")
      u.searchParams.set("version", "beta");
  } else {
    u.searchParams.set("client_id", c.id);
    u.searchParams.set("redirect_uri", c.redirect);
    u.searchParams.set("response_type", "code");
    u.searchParams.set("scope", "Seller_Api");
  }
  return u;
}
export function confirmAmazon(c: Config, q: URLSearchParams, state: string) {
  const u = new URL(q.get("amazon_callback_uri") || "");
  const a = q.get("amazon_state");
  if (
    !a ||
    ![
      "https://sellercentral.amazon.in",
      "https://amazon.in",
      "https://www.amazon.in",
    ].includes(u.origin) ||
    u.username ||
    u.password ||
    u.pathname !== "/apps/authorize/confirm/" + c.app
  )
    throw Error();
  u.search = new URLSearchParams({
    amazon_state: a,
    state,
    redirect_uri: c.redirect,
  }).toString();
  if (process.env.AMAZON_DRAFT === "true")
    u.searchParams.set("version", "beta");
  return u;
}
async function request(url: URL | string, init: RequestInit) {
  const r = await fetch(url, {
    ...init,
    cache: "no-store",
    redirect: "error",
    signal: AbortSignal.timeout(12000),
  });
  if (!r.ok) throw Error();
  return r.json();
}
export async function tokens(c: Config, value: string, state?: string) {
  const params = state
    ? new URLSearchParams({
        grant_type: "authorization_code",
        code: value,
        redirect_uri: c.redirect,
      })
    : new URLSearchParams({
        grant_type: "refresh_token",
        refresh_token: value,
      });
  let data;
  if (c.p === "amazon") {
    params.set("client_id", c.id);
    params.set("client_secret", c.secret);
    data = await request("https://api.amazon.com/auth/o2/token", {
      method: "POST",
      body: params,
    });
  } else {
    if (state) params.set("state", state);
    data = await request(flip + "token?" + params, {
      headers: {
        Authorization:
          "Basic " + Buffer.from(c.id + ":" + c.secret).toString("base64"),
      },
    });
  }
  return z
    .object({
      access_token: z.string().min(1),
      refresh_token: z.string().min(1).optional(),
      expires_in: z.coerce.number().positive().default(3600),
    })
    .parse(data);
}
export async function records(p: Provider, token: string) {
  if (p === "amazon") {
    const u = new URL(
      "https://sellingpartnerapi-eu.amazon.com/orders/2026-01-01/orders",
    );
    u.search = new URLSearchParams({
      marketplaceIds: "A21TJRUUN4KGV",
      createdAfter: new Date(Date.now() - 7 * 86400000).toISOString(),
      includedData: "FULFILLMENT",
      maxResultsPerPage: "50",
    }).toString();
    const data = await request(u, {
      headers: {
        "x-amz-access-token": token,
        "user-agent": "OgSeller/1.0 (Language=JavaScript)",
        "x-amz-date": new Date().toISOString().replace(/[-:]|\.\d{3}/g, ""),
      },
    });
    return z
      .array(
        z.object({
          orderId: z.string(),
          fulfillment: z
            .object({ fulfillmentStatus: z.string().optional() })
            .optional(),
        }),
      )
      .parse(data.orders)
      .map((o) => ({
        id: o.orderId,
        status: o.fulfillment?.fulfillmentStatus || "Unknown",
      }));
  }
  const data = await request(
    "https://api.flipkart.net/sellers/v3/shipments/filter",
    {
      method: "POST",
      headers: {
        Authorization: "Bearer " + token,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        filter: {
          type: "preDispatch",
          states: [
            "APPROVED",
            "PACKING_IN_PROGRESS",
            "PACKED",
            "FORM_FAILED",
            "READY_TO_DISPATCH",
          ],
        },
        pageSize: 20,
      }),
    },
  );
  return z
    .array(
      z.object({
        shipmentId: z.string(),
        status: z.string().optional(),
        orderItems: z
          .array(z.object({ status: z.string().optional() }))
          .optional(),
      }),
    )
    .parse(data.shipments)
    .map((s) => ({
      id: s.shipmentId,
      status: s.status || s.orderItems?.[0]?.status || "Unknown",
    }));
}
