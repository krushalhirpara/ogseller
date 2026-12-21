import "server-only";
import { createClient } from "@supabase/supabase-js";
import { createHmac, timingSafeEqual } from "node:crypto";
import { url } from "./config";
const appId = process.env.CASHFREE_SANDBOX_APP_ID || "",
  secret = process.env.CASHFREE_SANDBOX_SECRET || "",
  dbKey = process.env.SUPABASE_SECRET_KEY || "";
export const enabled = !!(
  appId &&
  secret &&
  dbKey &&
  process.env.CASHFREE_SANDBOX_ENABLED === "true"
);
export function billingDb() {
  if (!enabled) throw Error("Sandbox disabled");
  return createClient(url, dbKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}
export function authentic(raw: string, ts: string, sig: string) {
  if (
    !enabled ||
    !/^\d{13}$/.test(ts) ||
    Math.abs(Date.now() - Number(ts)) > 300000
  )
    return false;
  const expected = createHmac("sha256", secret)
    .update(ts + raw)
    .digest();
  const actual = Buffer.from(sig, "base64");
  return actual.length === expected.length && timingSafeEqual(actual, expected);
}
export async function gateway(path: string, body?: object) {
  if (!enabled) throw Error("Sandbox disabled");
  const response = await fetch(
    "https://sandbox.cashfree.com/pg/orders" + path,
    {
      method: body ? "POST" : "GET",
      cache: "no-store",
      signal: AbortSignal.timeout(12000),
      headers: {
        "x-api-version": "2026-01-01",
        "x-client-id": appId,
        "x-client-secret": secret,
        "content-type": "application/json",
      },
      body: body ? JSON.stringify(body) : undefined,
    },
  );
  if (!response.ok) throw Error("Sandbox request failed");
  return response.json();
}
export async function verifyPayment(id: string) {
  const db = billingDb();
  const { data } = await db
    .from("sandbox_orders")
    .select("*")
    .eq("id", id)
    .single();
  if (!data) return false;
  const order = await gateway("/" + encodeURIComponent(id));
  if (
    order.order_id !== id ||
    order.order_currency !== "INR" ||
    order.order_amount !== data.rupees
  )
    return false;
  if (order.order_status !== "PAID") {
    await db
      .from("sandbox_orders")
      .update({ status: order.order_status })
      .eq("id", id)
      .is("paid_at", null);
    return false;
  }
  const { error } = await db.rpc("confirm_sandbox", {
    payment: id,
    paid_inr: data.rupees,
  });
  if (error) throw Error("Activation failed");
  return true;
}
