"use client";
import { useState } from "react";
import {
  Menu,
  X,
  ArrowRight,
  CirclePlay,
  Layers,
  ChartNoAxesCombined,
  Wallet,
} from "lucide-react";
import { Logo, Theme } from "./shared";

import { Button } from "../components/ui/button";
import { Pricing, Footer, Navigation } from "./marketing";
function Demo() {
  return (
    <Button asChild className="px-5 h-11">
      <a href="/demo">
        Explore demo <ArrowRight />
      </a>
    </Button>
  );
}
export default function Home() {
  const [open, set] = useState(false);
  return (
    <>
      <header>
        <div className="wrap flex items-center justify-between">
          <Logo />
          <Navigation open={open} close={() => set(false)} />
          <div className="flex items-center gap-5">
            <Theme />
            <a href="/login">Login</a>
            <Button asChild className="px-4 h-11">
              <a href="/register">Get Started Free</a>
            </Button>
            <button
              className="mobile"
              aria-label="Navigation"
              onClick={() => set(!open)}
            >
              {open ? <X /> : <Menu />}
            </button>
          </div>
        </div>
      </header>
      <main>
        <div className="hero">
          <div className="tag">
            <span className="flag" />
            Built for Indian e-commerce sellers
          </div>
          <h1>
            Your Sales. Your Profits.
            <br />
            <span>Your Control.</span>
          </h1>
          <p>
            Reconcile marketplace payments, spot missing payouts and track real
            profit across Meesho, Myntra, Flipkart and Amazon India.
          </p>
          <div className="actions flex justify-center gap-3">
            <Button asChild>
              <a href="/register">
                Get Started Free <ArrowRight />
              </a>
            </Button>
            <Button variant="outline" asChild>
              <a href="/demo">
                <CirclePlay />
                Explore Demo
              </a>
            </Button>
          </div>
          <div className="wrap preview">
            <iframe
              title="Interactive OgSeller demo"
              src="/demo?preview=1"
              className="w-full h-[650px] border-none"
            />
          </div>
        </div>
        <section id="Marketplaces">
          <small>Marketplaces</small>
          <h2>Compare your sales channels</h2>
          <div className="tiles">
            {["Meesho", "Myntra", "Flipkart", "Amazon"].map((n, i) => (
              <a className="box" key={n} href={"/demo?market=" + n}>
                <b
                  style={{
                    color: ["#be349d", "#ed526c", "#2874ef", "#ef9513"][i],
                  }}
                >
                  {n}
                </b>{" "}
                <ArrowRight />
              </a>
            ))}
          </div>
        </section>
        <section id="How-it-works">
          <small>How it works</small>
          <h2>Follow a sale through to payment</h2>
          <div id="Features" className="tiles">
            {[Layers, Wallet, ChartNoAxesCombined].map((Icon, i) => (
              <article key={i} className="box">
                <Icon />
                <h3>
                  {
                    [
                      "1. Choose a marketplace",
                      "2. Check the payout",
                      "3. Compare profit",
                    ][i]
                  }
                </h3>
                {
                  [
                    "Filter the demo by sales channel and reporting period.",
                    "Open a demo order to compare expected and received amounts.",
                    "Compare revenue with earnings after product costs and expenses.",
                  ][i]
                }
              </article>
            ))}
          </div>
        </section>
        <Pricing />
        <section id="FAQ">
          <h2>Frequently asked questions</h2>
          {[
            [
              "Can I import my own reports?",
              "Use the import center in a configured workspace. Map your report columns and review every row before confirming. The preview uses synthetic data.",
            ],
            [
              "How can I inspect missing payments?",
              "Open the dashboard and choose Pending Payments or Payment Mismatches. Select an order for its breakdown.",
            ],
            [
              "Do I need an account?",
              "The demo is free to explore without signing in.",
            ],
            [
              "Where can I find free tools?",
              "Open Free Tools for calculators, label processing and PDF utilities.",
            ],
          ].map(([q, a]) => (
            <details key={q}>
              <summary>{q}</summary>
              {a}
            </details>
          ))}
          <div className="pt-10">
            <Demo />
          </div>
        </section>
      </main>
      <Footer />
    </>
  );
}
