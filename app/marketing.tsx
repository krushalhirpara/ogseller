"use client";
import { useState, useEffect } from "react";
import { ChevronDown } from "lucide-react";
import { Logo } from "./shared";
import { Button } from "../components/ui/button";
import { channels } from "../lib/workspace";
const tools = [
  "Profit margin calculator",
  "GST calculator",
  "Label & PDF tools",
];
const email = process.env.NEXT_PUBLIC_CONTACT_EMAIL,
  social = process.env.NEXT_PUBLIC_SOCIAL_URL;
export function Navigation({
  open,
  close,
}: {
  open: boolean;
  close: () => void;
}) {
  const [menu, set] = useState("");
  return (
    <nav
      className={open ? "opened" : ""}
      onKeyDown={(e) => {
        if (e.key === "Escape") {
          set("");
          close();
        }
      }}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) set("");
      }}
      onClick={(e) => {
        if ((e.target as HTMLElement).closest("a")) {
          close();
          set("");
        }
      }}
    >
      <a href="/">Home</a>
      <a href="#Features">Features</a>
      {["Marketplaces", "Free Tools"].map((n, i) => (
        <div className="relative" key={n}>
          <button
            aria-expanded={menu === n}
            className="flex items-center gap-1"
            onClick={() => set(menu === n ? "" : n)}
          >
            {n}
            <ChevronDown size={14} />
          </button>
          {menu === n && (
            <div className="drop panel">
              {i ? (
                <>
                  <a href="/tools">All seller tools</a>
                  {tools.map((t) => (
                    <a key={t} href="/tools">
                      {t}
                    </a>
                  ))}
                </>
              ) : (
                channels.map((c) => (
                  <a key={c} href={"/demo?market=" + c}>
                    {c} demo
                  </a>
                ))
              )}
            </div>
          )}
        </div>
      ))}
      <a href="#Pricing">Pricing</a>
      <a href="#FAQ">FAQ</a>
      <a href="#contact">Contact</a>
      <a className="mobile" href="/register">
        Get Started Free
      </a>
    </nav>
  );
}
const monthly = [
  ["Free", "₹0", "Business profile", "Marketplace setup"],
  ["Starter", "₹199", "Everything in Free", "Order reports"],
  ["Growth", "₹499", "Everything in Starter", "Profit analytics"],
  ["Professional", "₹999", "Everything in Growth", "Multi-business reporting"],
];
export function Pricing() {
  const [prices, update] = useState<Record<string, number>>({});
  useEffect(() => {
    fetch("/api/pricing")
      .then((r) => r.json())
      .then((plans: { name: string; rupees: number }[]) =>
        update(Object.fromEntries(plans.map((p) => [p.name, p.rupees]))),
      )
      .catch(() => {});
  }, []);
  const [year, set] = useState(false);
  return (
    <section id="Pricing">
      <small>Pricing</small>
      <h2>Plans for every stage</h2>
      <p>
        Choose a plan to register. Business owners can pay with Razorpay from
        the Subscription page once checkout is enabled.
      </p>
      <div className="my-6 flex justify-center gap-4">
        {["Monthly", "Yearly"].map((n, i) => (
          <Button
            className="px-5 h-10"
            key={n}
            variant={year === !!i ? "primary" : "outline"}
            onClick={() => set(!!i)}
          >
            {n}
          </Button>
        ))}
      </div>
      <div className="tiles">
        {(year
          ? [
              monthly[0],
              ["Annual", "₹4,999", "Growth features", "Annual access"],
            ]
          : monthly
        ).map(([name, price, ...features]) => {
          const best = name === "Growth" || name === "Annual";
          return (
            <article key={name} className={"box plan " + (best ? "best" : "")}>
              <strong>{name}</strong>
              {best && <em>Recommended</em>}
              <h3>
                {prices[name] !== undefined
                  ? String.fromCharCode(8377) +
                    prices[name].toLocaleString("en-IN")
                  : price}
                {name === "Free" ? "" : year ? "/year" : "/month"}
              </h3>
              {features.map((t) => (
                <p key={t}>✓ {t}</p>
              ))}
              <Button
                variant={best ? "primary" : "outline"}
                asChild
                className="w-full h-11 mt-5"
              >
                <a href={"/register?plan=" + name}>Choose {name}</a>
              </Button>
              {name !== "Free" && (
                <a
                  className="block mt-3 text-center underline"
                  href={"/dashboard/subscription?plan=" + name}
                >
                  Already registered? Pay with Razorpay
                </a>
              )}
            </article>
          );
        })}
      </div>
    </section>
  );
}
export function Footer() {
  return (
    <footer id="contact" className="wrap">
      <div>
        <Logo />
        <p>Your Sales. Your Profits. Your Control.</p>
        {email ? (
          <a href={"mailto:" + email}>{email}</a>
        ) : (
          <p>Support email pending setup</p>
        )}
        {social?.startsWith("https://") && <a href={social}>Social profile</a>}
      </div>
      <div>
        <strong>Marketplaces</strong>
        {channels.map((c) => (
          <a key={c} href={"/demo?market=" + c}>
            {c}
          </a>
        ))}
      </div>
      <div>
        <strong>
          <a href="/tools">Free tools</a>
        </strong>
        {tools.map((t) => (
          <a key={t} href="/tools">
            {t}
          </a>
        ))}
      </div>
      <div>
        <strong>Resources</strong>
        <a href="/how-it-works">How it works</a>
        <a href="/demo">Sample report</a>
        <a href="/faq">FAQ</a>
        <a href="/about">About</a>
        <a href="/blog">Blog</a>
        <a href="/help">Help center</a>
      </div>
      <div>
        <strong>Legal</strong>
        <a href="/privacy">Privacy</a>
        <a href="/terms">Terms</a>
        <a href="/razorpay-privacy">Razorpay Privacy Policy</a>
        <a href="/razorpay-terms">Razorpay Terms of Service</a>
        <a href="/refunds">Refunds</a>
        <a href="/cookies">Cookies</a>
        <a href="/disclaimer">Disclaimer</a>
      </div>
    </footer>
  );
}
