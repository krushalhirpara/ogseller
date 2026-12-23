"use server";
import { siteOrigin } from "./site";
import { razorEnabled, createOrder, confirmOrder, signed } from "./razorpay";
import { account } from "./server";
import { enabled, verifyPayment, billingDb, gateway } from "./cashfree";
import { redirect } from "next/navigation";
import { z } from "zod";
export async function adminUpdate(f: FormData) {
  const { db } = await account(false);
  const { data } = await db.rpc("platform_admin");
  if (!data) redirect("/dashboard");
  const d = Object.fromEntries(f) as Record<string, string>;
  if (d.action === "users" || d.action === "subscriptions") {
    const { error } =
      d.action === "users"
        ? await db.rpc("manage_account", {
            target: d.target,
            blocked: d.blocked === "yes",
          })
        : await db.rpc("assign_plan", {
            b: d.business,
            tier: d.plan,
            duration: Number(d.days),
            is_trial: d.trial === "on",
          });
    redirect("/admin/" + d.action + "?result=" + (error ? "failed" : "saved"));
  }
  const result =
    d.action === "plans"
      ? await db
          .from("plans")
          .update({ rupees: d.rupees, imports: d.imports || null })
          .eq("name", d.name)
          .select()
          .single()
      : d.action === "coupons"
        ? await db
            .from("coupons")
            .insert({ code: d.code, expires: d.expires, discount: d.discount })
        : await db
            .from("tickets")
            .update({ reply: d.reply, status: d.status })
            .eq("id", d.id)
            .select()
            .single();
  redirect(
    "/admin/" +
      (["plans", "coupons"].includes(d.action) ? d.action : "support") +
      "?result=" +
      (result.error ? "failed" : "saved"),
  );
}
export async function ticket(b: string, f: FormData) {
  const { db } = await account(false);
  const { error } = await db.from("tickets").insert({
    business_id: b,
    category: f.get("category"),
    priority: f.get("priority"),
    message: f.get("message"),
  });
  redirect(
    "/dashboard/support?business=" +
      encodeURIComponent(b) +
      "&result=" +
      (error ? "failed" : "saved"),
  );
}
export async function checkout(b: string, f: FormData) {
  const { db, user } = await account(false);
  if ((!enabled && !razorEnabled) || !z.uuid().safeParse(b).success)
    return { error: "Checkout unavailable." };
  const { data: member } = await db
    .from("business_members")
    .select("role")
    .eq("user_id", user.id)
    .eq("business_id", b)
    .single();
  if (member?.role !== "owner")
    return { error: "Only owners can start payments." };
  try {
    if (f.get("check")) {
      const id = String(f.get("check"));
      if (razorEnabled) {
        if (
          f.has("payment") &&
          !signed(
            id + "|" + String(f.get("payment")),
            String(f.get("signature")),
          )
        )
          return { error: "Invalid payment signature." };
        return (await confirmOrder(id, b))
          ? { paid: true }
          : {
              error: "Payment not confirmed yet. Verify again before retrying.",
            };
      }
      const { data } = await db
        .from("sandbox_orders")
        .select("id")
        .eq("business_id", b)
        .eq("id", id)
        .single();
      return data && (await verifyPayment(id))
        ? { paid: true }
        : { error: "Payment is not yet confirmed." };
    }
    const { data: plan } = await db
      .from("plans")
      .select("*")
      .eq("name", f.get("plan"))
      .single();
    const { data: profile } = await db
      .from("profiles")
      .select("mobile")
      .eq("id", user.id)
      .single();
    if (!plan?.rupees || (!razorEnabled && !profile?.mobile))
      return {
        error: "Choose a paid plan and add your mobile number to Profile.",
      };
    const coupon = String(f.get("coupon") || "")
      .trim()
      .toUpperCase();
    let amount = plan.rupees;
    if (coupon) {
      const { data } = await db
        .from("coupons")
        .select("discount")
        .eq("code", coupon)
        .gte("expires", new Date().toISOString().slice(0, 10))
        .single();
      if (!data) return { error: "Invalid coupon" };
      amount = Number(
        (BigInt(amount) * BigInt(100 - data.discount) + 50n) / 100n,
      );
    }
    if (razorEnabled)
      return { razor: await createOrder(b, plan.name, plan.days, amount) };
    const id = crypto.randomUUID();
    const { error } = await billingDb().from("sandbox_orders").insert({
      id,
      business_id: b,
      plan: plan.name,
      rupees: amount,
      days: plan.days,
    });
    if (error) return { error: "Could not record order." };
    const order = await gateway("", {
      order_id: id,
      order_currency: "INR",
      order_amount: amount,
      customer_details: {
        customer_id: user.id,
        customer_phone: profile?.mobile,
      },
      order_meta: {
        return_url: siteOrigin() + "/dashboard/subscription?business=" + b,
      },
    });
    return { session: String(order.payment_session_id || "") };
  } catch {
    return {
      error: "Checkout unavailable. Check order history before retrying.",
    };
  }
}

export async function cancelPlan(b: string, f: FormData) {
  const { db } = await account(false);
  if (!f.has("confirm")) return;
  const { error } = await db.rpc("end_plan", { b });
  redirect(
    "/dashboard/subscription?business=" +
      encodeURIComponent(b) +
      "&result=" +
      (error ? "failed" : "saved"),
  );
}
