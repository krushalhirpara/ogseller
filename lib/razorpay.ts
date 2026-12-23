import "server-only";
import { createClient } from "@supabase/supabase-js";
import { createHmac, timingSafeEqual } from "node:crypto";
import { url } from "./config";

const key = process.env.RAZORPAY_KEY_ID || "",
  secret = process.env.RAZORPAY_KEY_SECRET || "",
  dbKey = process.env.SUPABASE_SECRET_KEY || "";
export const razorEnabled = !!(key.startsWith("rzp_live_") && secret && dbKey);
function admin() {
  if (!razorEnabled) throw Error("Billing disabled");
  return createClient(url, dbKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}
async function gateway(path: string, body?: object) {
  if (!razorEnabled) throw Error("Billing disabled");
  const response = await fetch("https://api.razorpay.com/v1/orders" + path, {
    method: body ? "POST" : "GET",
    cache: "no-store",
    signal: AbortSignal.timeout(12000),
    headers: {
      Authorization:
        "Basic " + Buffer.from(key + ":" + secret).toString("base64"),
      "Content-Type": "application/json",
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  if (!response.ok) throw Error("Gateway unavailable");
  return response.json();
}
export async function createOrder(
  business_id: string,
  plan: string,
  days: number,
  rupees: number,
) {
  const amount = rupees * 100;
  if (!Number.isSafeInteger(amount) || amount < 100)
    throw Error("Invalid price");
  const order = await gateway("", {
    amount,
    currency: "INR",
    receipt: crypto.randomUUID(),
  });
  if (
    !/^order_[a-zA-Z0-9]+$/.test(order.id) ||
    order.currency !== "INR" ||
    order.amount !== amount
  )
    throw Error("Invalid order");
  const { error } = await admin()
    .from("razorpay_orders")
    .insert({ id: order.id, business_id, plan, days, rupees });
  if (error) throw Error("Order unavailable");
  return {
    key,
    amount,
    order_id: order.id as string,
    currency: "INR",
    description: plan + " · " + days + " days",
  };
}
export function signed(raw: string, signature: string, webhook = false) {
  const signingKey = webhook ? process.env.RAZORPAY_WEBHOOK_SECRET : secret;
  if (!signingKey || !/^[a-f0-9]{64}$/.test(signature)) return false;
  return timingSafeEqual(
    createHmac("sha256", signingKey).update(raw).digest(),
    Buffer.from(signature, "hex"),
  );
}
export async function confirmOrder(id: string, business?: string) {
  if (!/^order_[a-zA-Z0-9]+$/.test(id)) return false;
  const db = admin();
  const { data, error } = await db
    .from("razorpay_orders")
    .select("*")
    .eq("id", id)
    .maybeSingle();
  if (error) throw Error("Lookup failed");
  if (!data || (business && data.business_id !== business)) return false;
  if (data.paid_at) return true;
  const o = await gateway("/" + id);
  if (
    o.id !== id ||
    o.status !== "paid" ||
    o.currency !== "INR" ||
    o.amount !== data.rupees * 100 ||
    o.amount_paid !== o.amount ||
    o.amount_due !== 0
  )
    return false;
  const result = await db.rpc("confirm_razorpay", {
    payment: id,
    paid_inr: data.rupees,
  });
  if (result.error) throw Error("Activation failed");
  return result.data === true;
}
