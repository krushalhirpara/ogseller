"use client";
import Script from "next/script";
import { useState } from "react";
import { checkout } from "../../lib/platform";
declare global {
  interface Window {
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
  plans,
  ids,
}: {
  business: string;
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
          if (!window.Cashfree && !f.get("check")) throw Error();
          const r = await checkout(business, f);
          if (r.paid) location.reload();
          else if (r.session && window.Cashfree)
            await window.Cashfree({ mode: "sandbox" }).checkout({
              paymentSessionId: r.session,
              redirectTarget: "_self",
            });
          else set(r.error || "Unable to start checkout");
        } catch {
          set("Sandbox unavailable. Check the payment history.");
        } finally {
          work(false);
        }
      }}
    >
      <Script src="https://sdk.cashfree.com/js/v3/cashfree.js" />
      <label>
        Sandbox plan
        <select name="plan">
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
        Start sandbox checkout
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
