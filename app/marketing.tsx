"use client";
import { useState } from "react";
import { ChevronDown } from "lucide-react";
import { Logo } from "./shared";
import { PackPicker } from "./packs";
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
export function Pricing() {
  return (
    <section id="Pricing">
      <small>PREPAID PRICING</small>
      <h2>Pay per order</h2>
      <p>Recharge when you need more credits. No monthly fee or expiry.</p>
      <PackPicker />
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
