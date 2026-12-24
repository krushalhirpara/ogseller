import "server-only";
import { packFor } from "./recharge";
import { createClient } from "@supabase/supabase-js";
import { createHmac, timingSafeEqual } from "node:crypto";
import { url } from "./config";

const key = process.env.RAZORPAY_KEY_ID || "",
  secret = process.env.RAZORPAY_KEY_SECRET || "",
  dbKey = process.env.SUPABASE_SECRET_KEY || "";
export const razorEnabled = !!(
  key.startsWith("rzp_live_") &&
  secret &&
  dbKey.startsWith("sb_secret_")
);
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
    redirect: "error",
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
export const rechargeEnabled =
  razorEnabled && !!process.env.RAZORPAY_WEBHOOK_SECRET;
export async function createOrder(business_id: string, packId: string) {
  const pack = packFor(packId);
  if (!pack || !rechargeEnabled) throw Error("Invalid recharge");
  const amount = pack.total * 100;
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
    .from("credit_recharges")
    .insert({
      id: order.id,
      business_id,
      base: pack.base,
      credits: pack.credits,
      rupees: pack.total,
    });
  if (error) throw Error("Order unavailable");
  return {
    key,
    amount,
    order_id: order.id as string,
    currency: "INR",
    description:
      pack.credits.toLocaleString("en-IN") + " order credits including GST",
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
  const current = await db
    .from("credit_recharges")
    .select("*")
    .eq("id", id)
    .maybeSingle();
  if (current.error && current.error.code !== "PGRST205")
    throw Error("Lookup failed");
  const { data, error } = current.data
    ? current
    : await db.from("razorpay_orders").select("*").eq("id", id).maybeSingle();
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
  const result = await db.rpc(
    current.data ? "confirm_recharge" : "confirm_razorpay",
    {
      payment: id,
      paid_inr: data.rupees,
    },
  );
  if (result.error) throw Error("Activation failed");
  return result.data === true;
}
