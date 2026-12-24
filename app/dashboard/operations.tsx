"use client";
import { useEffect, useState, useMemo } from "react";
import {
  books,
  normalize,
  rupees,
  cents,
  type Entry,
  type Data,
  type Kind,
} from "../../lib/books";
import { modules, type Batch } from "../../lib/modules";
import { reverse } from "../../lib/report-actions";
import { DataTable } from "../table";
import Jobs from "./jobs";
import MarketplaceSetup from "./marketplace-setup";
import Imports from "./imports";
import { Trends } from "./trends";
import type { Workspace } from "../../lib/workspace";
type Payload = { entries: Entry[]; batches: Batch[] };
export default function Operations({
  uploadMarket,
  tab,
  w,
  market,
  start,
  end,
}: {
  uploadMarket: string;
  tab: string;
  w: Workspace;
  market: string;
  start: string;
  end: string;
}) {
  const [state, load] = useState<Payload>(),
    [error, warn] = useState(""),
    [sku, select] = useState("");
  const b = w.business.id;
  const [revision, refresh] = useState(0);
  useEffect(() => {
    const listener = () => refresh((n) => n + 1);
    window.addEventListener("ogseller:import", listener);
    return () => window.removeEventListener("ogseller:import", listener);
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    fetch("/api/books?business=" + b, {
      signal: controller.signal,
      cache: "no-store",
    })
      .then(async (res) => {
        if (!res.ok) throw Error();
        const payload: Payload = await res.json();
        for (const r of payload.entries)
          r.details = normalize(r.kind, r.details);
        load(payload);
      })
      .catch(() => {
        if (!controller.signal.aborted)
          warn(
            "Records unavailable. Check database migration, permissions and record formats.",
          );
      });
    return () => controller.abort();
  }, [b, revision]);
  const selected = useMemo(
    () =>
      state?.entries.filter(
        (x) => market === "All marketplaces" || market === x.marketplace,
      ) || [],
    [state, market],
  );
  const result = useMemo(() => books(selected), [selected]);
  if (error)
    return (
      <p role="alert" className="notice">
        {error}
      </p>
    );
  if (!state)
    return (
      <div className="panel animate-pulse h-44">Loading workspace records…</div>
    );
  const batches = state.batches;
  const setup =
    tab === "dashboard" && w.role !== "viewer" ? (
      <MarketplaceSetup w={w} batches={batches} />
    ) : null;
  if (setup && !state.entries.length) return setup;
  const target: Record<string, Kind> = {
    claims: "Claim",
    products: "Product",
    inventory: "Stock",
    purchases: "Purchase",
    suppliers: "Supplier",
    expenses: "Expense",
    bank: "Bank",
    reconciliation: "Payment",
  };
  const add = target[tab] || "Order";
  const within = (date: string) =>
    (!start || date >= start) && (!end || date <= end);
  const visible = selected.filter(
    (x) => within(x.details.date) && (!sku || x.details.sku === sku),
  );
  const orders = result.orders.filter(
    (x) =>
      within(x.entry.details.date) && (!sku || x.entry.details.sku === sku),
  );
  const expenses = visible
    .filter((x) => x.kind === "Expense")
    .reduce((n, x) => n + cents(x.details.amount), 0n);
  const length = Date.parse(end) - Date.parse(start) + 86400000;
  const prior = (r: Entry) =>
    length > 0 &&
    r.details.date < start &&
    Date.parse(start) - Date.parse(r.details.date) <= length &&
    (!sku || r.details.sku === sku);
  function source(r: Entry): Data {
    return {
      ...r.details,
      market: r.marketplace,
      type: r.kind,
      batch: r.batch_id || "",
      line: String(r.line),
    };
  }
  const history = batches.filter(
    (x) =>
      (market === "All marketplaces" || x.marketplace === market) &&
      within(x.created_at.slice(0, 10)),
  );
  const table: Data[] = orders.map((o) => ({
    reference: o.entry.details.reference,
    market: o.entry.marketplace,
    date: o.entry.details.date,
    sku: o.entry.details.sku,
    status: o.entry.details.status,
    reconciliation: o.state,
    review: [
      ...o.issues,
      ...(o.product === null ? ["Missing cost or condition"] : []),
      ...(o.expected === null ? ["Unverified fees"] : []),
    ].join(", "),
    net: rupees(o.net),
    cost: rupees(o.product),
    charges: rupees(o.charges),
    expected: rupees(o.expected),
    received: rupees(o.received),
    difference: rupees(o.gap),
    profit: rupees(o.profit),
    source: o.related.map((x) => x.details.reference).join(", "),
  }));
  const journals = result.journal.filter((x) => within(x.date));
  const balances = new Map<string, bigint>();
  for (const j of journals) {
    balances.set(j.debit, (balances.get(j.debit) || 0n) + j.value);
    balances.set(j.credit, (balances.get(j.credit) || 0n) - j.value);
  }
  return (
    <div className="fields">
      {setup}
      {tab === "reports" && (
        <a className="notice" href={"/api/export?business=" + b}>
          Stream all active records as CSV (all dates and channels)
        </a>
      )}
      {tab === "upload" ? (
        <Imports
          business={b}
          markets={w.markets}
          batches={batches}
          preferred={uploadMarket}
          initial="Order"
        />
      ) : tab === "history" ? (
        <div className="panel">
          <h3>Import history</h3>
          <Jobs business={b} />
          <a href={"/dashboard/history?business=" + b}>
            Refresh completed batches
          </a>
          {!history.length && <p>No matching imports.</p>}
          {history.map((x) => (
            <div key={x.id} className="between flex-wrap py-3 gap-2">
              <div>
                <strong>{x.source}</strong>
                <p>
                  {x.marketplace} · {x.kind} · {x.row_count} rows ·{" "}
                  {x.created_at.slice(0, 10)}
                </p>
              </div>
              {x.rolled_back_at
                ? "Reversed"
                : ["owner", "manager"].includes(w.role) && (
                    <button
                      onClick={async () => {
                        if (
                          confirm(
                            "Reverse this entire batch? Linked records will be recalculated.",
                          )
                        ) {
                          const msg = await reverse(b, x.id);
                          if (msg) warn(msg);
                          else location.reload();
                        }
                      }}
                    >
                      Reverse batch
                    </button>
                  )}
            </div>
          ))}
        </div>
      ) : (
        <>
          {tab !== "dashboard" && w.role !== "viewer" && (
            <details className="panel w-full">
              <summary>Add {add.toLowerCase()} or import a report</summary>
              <Imports
                business={b}
                markets={w.markets}
                batches={batches}
                initial={add}
              />
            </details>
          )}
          {!state.entries.length ? (
            <div className="panel empty">
              <h3>No reports yet</h3>
              <p>Financial totals will appear after you import records.</p>
              <a href={"/dashboard/upload?business=" + b}>
                Open import center →
              </a>
            </div>
          ) : (
            <>
              {[
                "dashboard",
                "orders",
                "profit",
                "reconciliation",
                "reports",
                "tax",
              ].includes(tab) && (
                <label>
                  SKU
                  <select value={sku} onChange={(e) => select(e.target.value)}>
                    <option value="">All SKUs</option>
                    {Array.from(
                      new Set(
                        selected.map((x) => x.details.sku).filter(Boolean),
                      ),
                    ).map((s) => (
                      <option key={s}>{s}</option>
                    ))}
                  </select>
                </label>
              )}
              {["dashboard", "profit"].includes(tab) && (
                <>
                  <p>
                    Order-date view including later settlements. Totals depend
                    on imported costs and charges. Unmatched transactions are
                    excluded.
                  </p>
                  {orders.length || expenses ? (
                    <Trends
                      selected={selected}
                      rows={visible}
                      orders={orders}
                      previous={result.orders.filter((o) => prior(o.entry))}
                      previousRows={selected.filter(prior)}
                    />
                  ) : (
                    <p>No sales or expenses in this selection.</p>
                  )}
                </>
              )}
              {["orders", "dashboard", "profit", "reconciliation"].includes(
                tab,
              ) && (
                <div className="panel">
                  <h3>Order breakdown</h3>
                  <DataTable rows={table} />
                </div>
              )}
              {tab === "reconciliation" && (
                <div className="panel">
                  <h3>Unmatched or ambiguous transactions</h3>
                  <DataTable rows={result.unmatched.map(source)} />
                </div>
              )}
              {tab === "bank" && (
                <div className="panel">
                  <h3>UTR matching · all dates</h3>
                  <DataTable
                    rows={result.deposits.map((x) => ({
                      reference: x.id,
                      payout: rupees(x.expected ?? null),
                      bank: rupees(x.received ?? null),
                      difference: rupees(x.gap),
                      status: x.matched
                        ? "Matched"
                        : x.expected === undefined
                          ? "Unallocated deposit"
                          : x.received === undefined
                            ? "Missing deposit"
                            : x.gap > 0n
                              ? "Short deposit"
                              : "Excess deposit",
                    }))}
                  />
                </div>
              )}
              {tab === "ledger" && (
                <div className="panel">
                  <p className="notice">
                    Provisional. Missing cost and fee postings require review.
                    Reversed batches are excluded.
                  </p>
                  <h3>Period trial balance · debit positive</h3>
                  <DataTable
                    rows={Array.from(balances, ([account, n]) => ({
                      account,
                      balance: rupees(n),
                    }))}
                  />
                  <h3>Journal</h3>
                  <DataTable
                    rows={journals.map((j) => ({
                      ...j,
                      value: rupees(j.value),
                    }))}
                  />
                </div>
              )}
              {tab === "inventory" && (
                <div className="panel">
                  <h3>Available units · all movements through latest import</h3>
                  <p>
                    Record dispatch and returns explicitly. Orders alone do not
                    move stock.
                  </p>
                  <DataTable
                    rows={Array.from(result.stock, ([k, n]) => {
                      const [channel, item, warehouse] = JSON.parse(k),
                        d = result.costs.get(JSON.stringify([channel, item]));
                      return {
                        channel,
                        item,
                        warehouse,
                        available: String(n),
                        status:
                          n <= BigInt(d?.minimum || 0)
                            ? "Low stock"
                            : "Available",
                        valuation: rupees(d?.cost ? cents(d.cost) * n : null),
                      };
                    })}
                  />
                </div>
              )}
              {tab === "purchases" && (
                <div className="panel">
                  <p className="notice">
                    Purchase orders are commitments only. Record the invoice
                    when goods arrive. Enter positive units and tax for purchase
                    returns. Use a distinct reference for each event. Set
                    purchaseOrder on invoices and returns to the original order
                    line reference. Returns reopen units for replacement.
                  </p>
                  <h3>Purchase receipts across all dates</h3>
                  <DataTable
                    rows={result.receipts.map((r) => ({
                      ...r,
                      ordered: String(r.ordered),
                      received: String(r.received),
                      returned: String(r.returned),
                      open: String(r.open),
                    }))}
                  />
                </div>
              )}
              {tab === "suppliers" && (
                <div className="panel">
                  <h3>Invoice balances across all dates</h3>
                  <DataTable
                    rows={Array.from(result.invoices, ([id, value]) => {
                      const [marketplace, supplier, invoice, reference] =
                        JSON.parse(id);
                      return {
                        marketplace,
                        supplier,
                        invoice: invoice || "Unallocated",
                        reference: reference || "",
                        balance: rupees(value),
                        status: !invoice
                          ? "Review"
                          : value === 0n
                            ? "Settled"
                            : value > 0n
                              ? "Outstanding"
                              : "Credit",
                      };
                    })}
                  />
                  <h3>All-time outstanding</h3>
                  <DataTable
                    rows={Array.from(result.suppliers, ([supplier, v]) => ({
                      supplier,
                      balance: rupees(v),
                    }))}
                  />
                </div>
              )}
              {tab === "tax" && (
                <div className="panel">
                  <h3>Input tax by invoice</h3>
                  <DataTable
                    rows={visible
                      .filter(
                        (x) =>
                          x.kind === "Expense" ||
                          (x.kind === "Purchase" &&
                            x.details.action !== "Purchase order"),
                      )
                      .map((x) => ({
                        ...source(x),
                        netInputTax: rupees(
                          (x.kind === "Purchase" &&
                          x.details.action === "Purchase return"
                            ? -1n
                            : 1n) * cents(x.details.tax),
                        ),
                      }))}
                  />
                  <h3>Output tax for accountant review</h3>
                  <DataTable
                    rows={orders.map((o) => ({
                      order: o.entry.details.reference,
                      hsn: o.entry.details.hsn || "",
                      output: rupees(o.tax),
                      credit: rupees(o.taxBack),
                      netTax: rupees(o.tax - o.taxBack),
                      cgst: o.entry.details.cgst || "",
                      sgst: o.entry.details.sgst || "",
                      igst: o.entry.details.igst || "",
                      tds: o.entry.details.tds || "0",
                      tcs: o.entry.details.tcs || "0",
                    }))}
                  />
                </div>
              )}
              {(target[tab] || tab === "reports") && (
                <div className="panel">
                  <h3>{modules[tab]} · source records</h3>
                  <DataTable
                    rows={visible
                      .filter(
                        (x) =>
                          tab === "reports" ||
                          x.kind === target[tab] ||
                          (tab === "purchases" &&
                            x.kind === "Supplier payment"),
                      )
                      .map(source)}
                  />
                </div>
              )}
            </>
          )}
        </>
      )}
    </div>
  );
}
