"use client";
import { useState } from "react";
import { packs, money, packFor } from "../lib/recharge";
type Pack = (typeof packs)[number];
export function PackPicker({
  selected,
  pick,
  preview = false,
}: {
  selected?: string;
  pick?: (p: Pack) => void;
  preview?: boolean;
}) {
  const [choice, choose] = useState(packs[2]);
  const current = packFor(selected) || choice;
  return (
    <div className="mx-auto my-6 max-w-5xl text-left">
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        {packs.map((p) => {
          const active = p.id === current.id;
          return (
            <button
              key={p.id}
              type="button"
              aria-pressed={active}
              onClick={() => (pick || choose)(p)}
              style={{
                background: active ? "#173b85" : "var(--card)",
                color: active ? "white" : "var(--ink)",
                border: "1px solid #94a3b855",
                borderRadius: 16,
                padding: 18,
                textAlign: "left",
                width: "100%",
              }}
            >
              <span className="block text-xs font-semibold uppercase tracking-wide">
                {p.base === 5000
                  ? "Most popular"
                  : p.base === 100000
                    ? "Lowest rate"
                    : "Recharge"}
              </span>
              <strong className="block my-2 text-2xl">{money(p.base)}</strong>
              <span className="block text-sm">
                &#8377;{(p.paise / 100).toFixed(2)} / order
              </span>
              <span className="block mt-4 border-t border-slate-400/40 pt-3 font-semibold">
                {p.credits.toLocaleString("en-IN")} credits
              </span>
            </button>
          );
        })}
        <div
          className="rounded-2xl p-5 flex flex-col justify-center gap-2"
          style={{ background: "var(--bg)" }}
          aria-live="polite"
        >
          <span>Recharge {money(current.base)}</span>
          <span>18% GST + {money(current.gst)}</span>
          <strong className="text-xl">Total {money(current.total)}</strong>
        </div>
      </div>
      <div className="mt-4 text-sm">
        One credit per imported order reference. Cancelled orders and read-only
        seller activity are free. Reversing a charged batch returns its credits.
      </div>
      {!pick && !preview && (
        <div className="flex gap-5 items-center flex-wrap mt-5">
          <a
            style={{
              background: "#205aec",
              color: "white",
              padding: "12px 22px",
              borderRadius: 12,
            }}
            href={"/dashboard/subscription?plan=" + current.id}
          >
            Recharge {money(current.total)}
          </a>
          <a href="/register">Create account</a>
        </div>
      )}
    </div>
  );
}
