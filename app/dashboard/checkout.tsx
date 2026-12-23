"use client";
import Script from "next/script";
import { useState } from "react";
import { checkout } from "../../lib/platform";
declare global {
  interface Window {
    Razorpay?: new (options: {
      key: string;
      amount: number;
      currency: string;
      order_id: string;
      name: string;
      description: string;
      modal: { ondismiss: () => void };
      handler: (result: {
        razorpay_payment_id: string;
        razorpay_signature: string;
      }) => void;
    }) => { open: () => void };
    Cashfree?: (o: { mode: "sandbox" }) => {
      checkout: (o: {
        paymentSessionId: string;
        redirectTarget: string;
      }) => Promise<unknown>;
    };
  }
}
export default function Checkout({
  business,
  razor,
  initial,
  plans,
  ids,
}: {
  business: string;
  razor: boolean;
  initial: string;
  plans: string[];
  ids: string[];
}) {
  const [message, set] = useState(""),
    [busy, work] = useState(false);
  return (
    <form
      className="fields"
      action={async (f) => {
        work(true);
        try {
          if (!(razor ? window.Razorpay : window.Cashfree) && !f.get("check"))
            throw Error();
          const r = await checkout(business, f);
          if (r.paid) location.reload();
          else if (r.razor && window.Razorpay) {
            const order = r.razor;
            const result = await new Promise<FormData | null>((resolve) => {
              const Razor = window.Razorpay!;
              new Razor({
                ...order,
                name: "OgSeller",
                modal: { ondismiss: () => resolve(null) },
                handler: (response) => {
                  const check = new FormData();
                  check.set("check", order.order_id);
                  check.set("payment", response.razorpay_payment_id);
                  check.set("signature", response.razorpay_signature);
                  resolve(check);
                },
              }).open();
            });
            if (!result) {
              set("Checkout closed. Refresh payment history before retrying.");
              return;
            }
            const verified = await checkout(business, result);
            if (verified.paid) location.reload();
            else set(verified.error || "Refresh to verify your order.");
          } else if (r.session && window.Cashfree)
            await window.Cashfree({ mode: "sandbox" }).checkout({
              paymentSessionId: r.session,
              redirectTarget: "_self",
            });
          else set(r.error || "Unable to start checkout");
        } catch {
          set("Checkout unavailable. Refresh and check the payment history.");
        } finally {
          work(false);
        }
      }}
    >
      <Script
        src={
          razor
            ? "https://checkout.razorpay.com/v1/checkout.js"
            : "https://sdk.cashfree.com/js/v3/cashfree.js"
        }
      />
      <label>
        {razor ? "Choose plan" : "Sandbox plan"}
        <select
          name="plan"
          defaultValue={plans.includes(initial) ? initial : plans[0]}
        >
          {plans.map((p) => (
            <option key={p}>{p}</option>
          ))}
        </select>
      </label>
      <label>
        Coupon
        <input name="coupon" />
      </label>
      <button disabled={busy} className="notice">
        {razor ? "Pay with Razorpay" : "Start sandbox checkout"}
      </button>
      {ids.map((id) => (
        <button key={id} disabled={busy} name="check" value={id}>
          Verify {id}
        </button>
      ))}
      <p role="status">{message}</p>
    </form>
  );
}
