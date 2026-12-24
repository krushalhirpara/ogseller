"use client";
import { PackPicker } from "../packs";
import { money, packFor } from "../../lib/recharge";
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

  initial,

  ids,
}: {
  business: string;

  initial: string;

  ids: string[];
}) {
  const [pack, pick] = useState(packFor(initial) || packFor("5000")!);
  const [message, set] = useState(""),
    [busy, work] = useState(false);
  return (
    <form
      className="fields"
      action={async (f) => {
        work(true);
        try {
          if (!window.Razorpay && !f.get("check")) throw Error();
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
          } else set(r.error || "Unable to start checkout");
        } catch {
          set("Checkout unavailable. Refresh and check the payment history.");
        } finally {
          work(false);
        }
      }}
    >
      <Script src="https://checkout.razorpay.com/v1/checkout.js" />
      <PackPicker selected={pack.id} pick={pick} />
      <input name="plan" type="hidden" value={pack.id} />
      <button
        disabled={busy}
        className="upload"
        style={{ justifyContent: "center" }}
      >
        {busy
          ? "Checking payment..."
          : "Pay " + money(pack.total) + " with Razorpay"}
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
