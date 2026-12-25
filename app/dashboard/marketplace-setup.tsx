"use client";
import { useCallback, useState, useEffect, useRef } from "react";
import { Button } from "../../components/ui/button";
import {
  Store,
  Link2,
  Check,
  Plus,
  ArrowRight,
  EyeOff,
  ExternalLink,
} from "lucide-react";
import type { Workspace } from "../../lib/workspace";
type Result = {
  status:
    "checking" | "setup" | "ready" | "connected" | "retry" | "unavailable";
  rows?: { id: string; status: string }[];
};
type Seller = { id: string; label: string };
function Connection({
  name,
  business,
  seller,
  removed,
}: {
  name: string;
  business: string;
  seller: Seller;
  removed: () => void;
}) {
  const [data, set] = useState<Result>({ status: "checking" });
  const [busy, wait] = useState(false);
  const pending = useRef(false);
  const base = "/api/" + name.toLowerCase() + "/";
  const run = useCallback(
    async (action: string) => {
      if (pending.current) return;
      pending.current = true;
      wait(true);
      try {
        const r = await fetch(
          base +
            action +
            "?business=" +
            encodeURIComponent(business) +
            "&id=" +
            seller.id,
          { method: "POST", redirect: "error", cache: "no-store" },
        );
        if (!r.ok) throw Error();
        const result = await r.json();
        if (action === "disconnect" && result.status === "ready") removed();
        else set(result);
      } catch {
        set({ status: "unavailable" });
      } finally {
        wait(false);
        pending.current = false;
      }
    },
    [base, business, seller.id, removed],
  );
  useEffect(() => {
    void run("refresh");
    const timer = setInterval(() => {
      if (!document.hidden) void run("refresh");
    }, 300000);
    return () => clearInterval(timer);
  }, [run]);
  const linked = data.status === "connected" || data.status === "retry";
  return (
    <div className="rounded-xl p-4 border border-slate-400/30">
      <div className="flex items-center gap-2">
        <Store size={18} />
        <strong>
          {name} India ? {seller.label}
        </strong>
      </div>
      <p className="my-3 text-sm" role="status">
        {
          {
            checking: "Checking connection…",
            setup:
              "Not configured. The OgSeller administrator must enable API access.",
            ready:
              "Authorize your seller account to view " +
              (name === "Amazon" ? "orders." : "shipments."),
            connected: "Connected · Updates every 5 minutes while visible",
            retry:
              "Account linked. Data unavailable. Check API permissions or reconnect.",
            unavailable: "Connection unavailable. Check setup or retry.",
          }[data.status]
        }
      </p>
      {(linked || data.status === "unavailable") && (
        <button
          disabled={busy}
          className="mr-4 underline"
          onClick={() => run("refresh")}
        >
          {busy ? "Refreshing…" : "Refresh"}
        </button>
      )}
      {linked && (
        <button
          disabled={busy}
          className="underline"
          onClick={() => {
            if (
              confirm(
                "Remove " +
                  seller.label +
                  " from " +
                  name +
                  " from this business? Revoke the app in your seller account separately.",
              )
            )
              void run("disconnect");
          }}
        >
          Disconnect
        </button>
      )}
      {data.rows && (
        <div className="mt-4 max-h-64 overflow-auto">
          <strong>
            {name === "Amazon"
              ? "Orders · last 7 days"
              : "Pre-dispatch shipments"}{" "}
            · first page
          </strong>
          {!data.rows.length && <p>No records returned.</p>}
          {data.rows.map((row) => (
            <div
              className="flex flex-wrap justify-between gap-2 py-2 text-sm"
              key={row.id}
            >
              <span>{row.id}</span>
              <span>{row.status}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
type Listing = { status: string; accounts?: Seller[] };
const options = [
  ["Meesho", "Supplier panel", "#590942"],
  ["Flipkart", "Seller Hub", "#ffe500"],
  ["Amazon", "Seller Central", "#233342"],
  ["AJIO", "Seller portal", "#285569"],
  ["Myntra", "Partner portal", "#bb305a"],
];
function Platform({
  name,
  business,
  company,
  selected,
}: {
  name: string;
  business: string;
  company: string;
  selected: boolean;
}) {
  const base = "/api/" + name.toLowerCase() + "/";
  const query = "?business=" + encodeURIComponent(business);
  const [list, set] = useState<Listing>({ status: "checking" });
  const reload = useCallback(async () => {
    try {
      const res = await fetch(base + "list" + query, {
        method: "POST",
        redirect: "error",
        cache: "no-store",
      });
      if (!res.ok) throw Error();
      set(await res.json());
    } catch {
      set({ status: "unavailable" });
    }
  }, [base, query]);
  useEffect(() => {
    void reload();
  }, [reload]);
  return (
    <>
      {selected && (
        <div className="mt-6 border-t border-slate-400/25 pt-5">
          <h4 className="text-lg font-semibold">{name} account details</h4>
          <p className="mt-1 text-sm">
            Read-only access to{" "}
            {name === "Amazon"
              ? "Amazon India orders from the last 7 days"
              : "Flipkart India pre-dispatch shipments"}
            .
          </p>
          <form className="mt-4" method="post" action={base + "start" + query}>
            <AccountFields
              company={company}
              disabled={list.status !== "ready"}
            />
            {list.status === "ready" && (
              <p className="mb-4 text-sm">
                Sign in on{" "}
                {name === "Amazon"
                  ? "Amazon Seller Central"
                  : "Flipkart Seller Hub"}{" "}
                and approve access. Your password stays with {name}.
              </p>
            )}
            {list.status === "ready" ? (
              <Button
                type="submit"
                style={{ background: "#1b2530", color: "white" }}
                className="w-full py-4"
              >
                Connect {name}
                <ArrowRight size={18} />
              </Button>
            ) : (
              <div
                role="status"
                className="rounded-xl p-4 text-sm"
                style={{ background: "var(--bg)" }}
              >
                {list.status === "checking"
                  ? "Checking connection?"
                  : list.status === "setup"
                    ? name +
                      " access is awaiting activation by OgSeller. You can connect after activation."
                    : "Unable to check " + name + " connections."}
                {list.status === "unavailable" && (
                  <button
                    type="button"
                    onClick={reload}
                    className="ml-3 underline"
                  >
                    Retry
                  </button>
                )}
                {list.status !== "checking" && (
                  <a
                    className="block mt-2 underline"
                    href={"/dashboard/support" + query + "&channel=" + name}
                  >
                    Contact support about {name}
                  </a>
                )}
              </div>
            )}
          </form>
        </div>
      )}
      {list.accounts?.map((seller) => (
        <div className="mt-4" key={seller.id}>
          <Connection
            business={business}
            name={name}
            seller={seller}
            removed={reload}
          />
        </div>
      ))}
    </>
  );
}
function MeeshoLogin() {
  return (
    <div className="mt-8">
      <h4 className="font-semibold">Meesho Supplier panel login</h4>
      <p className="mt-1 text-sm" style={{ color: "var(--muted)" }}>
        Preview only. Sign in on Meesho in a new tab. This does not link your
        store to OgSeller.
      </p>
      <div className="my-7 grid gap-5 sm:grid-cols-2">
        {["Email", "Password"].map((field) => (
          <div
            key={field}
            className="relative flex items-center justify-between rounded-xl border px-4 py-5"
            style={{ borderColor: "var(--line)", color: "var(--muted)" }}
          >
            <span
              className="absolute -top-2.5 left-3 px-1 text-sm font-medium"
              style={{ background: "var(--card)" }}
            >
              {field}
            </span>
            {field === "Email" ? (
              "Email registered on Meesho"
            ) : (
              <>
                Meesho password <EyeOff aria-hidden="true" />
              </>
            )}
          </div>
        ))}
      </div>
      <a
        className="flex w-full items-center justify-center gap-2 rounded-xl py-4 font-semibold"
        style={{ background: "#1b2530", color: "white" }}
        href="https://supplier.meesho.com/panel/v3/new/login"
        target="_blank"
        rel="noopener noreferrer"
      >
        Sign in on Meesho <ExternalLink aria-hidden="true" />
      </a>
    </div>
  );
}
function AccountFields({
  company,
  disabled = false,
}: {
  company: string;
  disabled?: boolean;
}) {
  return (
    <div className="grid gap-5 sm:grid-cols-2 my-5">
      {["Store name", "Business"].map((title, i) => (
        <label key={title} className="relative block">
          <span
            className="absolute -top-2.5 left-3 px-1 text-sm font-medium"
            style={{ background: "var(--card)", color: "var(--muted)" }}
          >
            {title}
          </span>
          <input
            className="w-full rounded-xl border border-slate-400/40 px-4 py-4"
            name={i ? undefined : "label"}
            readOnly={!!i}
            value={i ? company : undefined}
            required={!i}
            maxLength={50}
            pattern=".*\S.*"
            disabled={!i && disabled}
            placeholder={i ? undefined : "Enter your store name"}
          />
        </label>
      ))}
    </div>
  );
}
export default function MarketplaceSetup({
  w,
  initial = "",
}: {
  w: Workspace;
  initial?: string;
}) {
  const [selected, choose] = useState(
    options.find(([n]) => n.toLowerCase() === initial)?.[0] || "Meesho",
  );
  const manage = ["owner", "manager"].includes(w.role);
  const b = encodeURIComponent(w.business.id);
  if (!manage)
    return <p>Connections are managed by the business owner or manager.</p>;
  return (
    <div
      className="panel mb-5"
      id="connections"
      style={{ padding: 0, overflow: "hidden" }}
    >
      <div className="flex items-center gap-4 p-6 border-b border-slate-400/20">
        <span
          className="rounded-xl p-3"
          style={{ background: "#e9f4ff", color: "#175fbe" }}
        >
          <Link2 />
        </span>
        <div>
          <h3 style={{ fontSize: 20, fontWeight: 650 }}>Where do you sell?</h3>
          <p>
            {initial
              ? "Add multiple seller accounts one at a time."
              : "View Amazon orders and Flipkart shipments here. Activity is read-only and separate from accounting totals."}
          </p>
        </div>
      </div>
      <div className={initial ? "p-5 sm:p-9" : "p-6"}>
        {initial ? (
          <>
            <div className="mb-3 font-medium" style={{ color: "var(--muted)" }}>
              Platform
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              {options.slice(0, 2).map(([name, label, color]) => (
                <button
                  key={name}
                  onClick={() => choose(name)}
                  aria-pressed={selected === name}
                  className="flex items-center gap-3 text-left rounded-xl p-4"
                  style={{
                    border:
                      selected === name
                        ? "2px solid var(--ink)"
                        : "2px solid #94a3b844",
                    background: selected === name ? "var(--bg)" : "transparent",
                  }}
                >
                  <span
                    className="rounded-xl text-white grid place-items-center text-xl font-bold"
                    style={{
                      width: 48,
                      height: 48,
                      background: color,
                      color: name === "Meesho" ? "#ffa200" : "#1748c8",
                      fontSize: 32,
                      fontStyle: name === "Flipkart" ? "italic" : "normal",
                    }}
                  >
                    {name === "Meesho" ? "m" : "f"}
                  </span>
                  <span className="flex-1">
                    <strong>{name}</strong>
                    <span className="block text-sm opacity-75">{label}</span>
                  </span>
                  {name === selected && <Check size={18} />}
                </button>
              ))}
            </div>
            <div className="flex flex-wrap gap-3 mt-3 items-center">
              {options.slice(2).map(([name, label, color]) => (
                <button
                  key={name}
                  type="button"
                  title={label}
                  aria-pressed={selected === name}
                  className="inline-flex items-center gap-1.5 rounded-lg px-1 py-1"
                  style={{
                    background:
                      selected === name ? "var(--wash)" : "transparent",
                    color: selected === name ? "var(--blue)" : "var(--muted)",
                  }}
                  onClick={() => choose(name)}
                >
                  <span
                    className="grid place-items-center rounded-md text-white text-xs font-bold size-5"
                    style={{ background: color }}
                  >
                    {name[0]}
                  </span>
                  {name}
                </button>
              ))}
            </div>
            {selected === "Meesho" && <MeeshoLogin />}
            {["AJIO", "Myntra"].includes(selected) && (
              <form
                key={selected}
                method="get"
                action="/dashboard/support"
                className="mt-7"
              >
                <input type="hidden" name="business" value={w.business.id} />
                <input type="hidden" name="channel" value={selected} />
                <h4 className="font-semibold">
                  {selected} {options.find(([name]) => name === selected)?.[1]}{" "}
                  access
                </h4>
                <AccountFields company={w.business.name} />
                <p className="text-sm mb-5" style={{ color: "var(--muted)" }}>
                  Direct connection is unavailable for {selected}. Review your
                  request on the support page before sending. Never share a
                  password or OTP.
                </p>
                <Button
                  type="submit"
                  className="w-full py-4"
                  style={{ background: "#1b2530", color: "white" }}
                >
                  Contact support about {selected}
                  <ArrowRight />
                </Button>
              </form>
            )}
          </>
        ) : (
          <form method="get" action="/dashboard">
            <input type="hidden" name="connect" value="meesho" />
            <input type="hidden" name="business" value={w.business.id} />
            <Button type="submit" className="px-5 py-3 w-full sm:w-auto">
              <Plus size={19} aria-hidden="true" />
              Connect a seller account
            </Button>
          </form>
        )}
        {["Amazon", "Flipkart"].map((name) => (
          <Platform
            key={name + b}
            name={name}
            selected={!!initial && selected === name}
            business={w.business.id}
            company={w.business.name}
          />
        ))}
      </div>
    </div>
  );
}
