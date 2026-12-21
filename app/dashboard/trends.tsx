"use client";
import { useState } from "react";
import {
  AreaChart,
  Area,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
  CartesianGrid,
  Legend,
} from "recharts";
import { books, cents, round, rupees, type Entry } from "../../lib/books";
import { DataTable } from "../table";

type Order = ReturnType<typeof books>["orders"][number];
const views = [
  "Daily revenue vs profit",
  "Monthly sales",
  "Marketplace comparison",
  "Product profitability",
  "Order status",
  "Returns and RTO",
  "Expected vs received",
  "Expense categories",
  "Advertising spend",
  "Bank cash flow",
  "Style performance",
  "Size performance",
  "Colour performance",
];
function percent(n: bigint | null, d: bigint) {
  if (n === null || d <= 0n) return "Needs review";
  return rupees(round(n * 10000n, d)).replace("₹", "") + "%";
}
function summary(orders: Order[], expenses: Entry[]) {
  const sum = (field: "product" | "profit" | "expected" | "gap") =>
    orders.some((o) => o[field] === null)
      ? null
      : orders.reduce((s, o) => s + (o[field] ?? 0n), 0n);
  const cost = sum("product"),
    earned = sum("profit"),
    sales = orders.reduce((s, o) => s + o.net, 0n);
  const gross = orders.reduce((s, o) => s + o.gross, 0n);
  const out = expenses.reduce((s, x) => s + cents(x.details.amount), 0n);
  const advertising = orders.reduce(
    (s, o) => s + cents(o.entry.details.ads),
    0n,
  );
  const operating = earned === null ? null : earned - out;
  const count = (status: string) =>
    orders.filter((o) => o.entry.details.status === status).length;
  const volume = orders.filter((o) => o.gross > 0n);
  return {
    "Gross revenue": rupees(gross),
    "Net revenue": rupees(sales),
    "Net profit": rupees(operating),
    "Net loss": rupees(
      operating === null ? null : operating < 0n ? -operating : 0n,
    ),
    "Gross profit": rupees(cost === null ? null : sales - cost),
    Contribution: rupees(earned),
    "Gross margin": percent(cost === null ? null : sales - cost, sales),
    "Profit margin": percent(operating, sales),
    "Return on cost": percent(operating, cost ?? 0n),
    "Product cost": rupees(cost),
    "Operating expenses": rupees(out),
    "Advertising deductions": rupees(advertising),
    "Average order": rupees(
      volume.length ? round(gross, BigInt(volume.length)) : null,
    ),
    Orders: String(orders.length),
    Delivered: String(count("Delivered")),
    Cancelled: String(count("Cancelled")),
    Returns: String(count("Return")),
    RTO: String(count("RTO")),
    Exchange: String(count("Exchange")),
    "Return rate": percent(BigInt(count("Return")), BigInt(orders.length)),
    "RTO rate": percent(BigInt(count("RTO")), BigInt(orders.length)),
    "Expected payout": rupees(sum("expected")),
    Received: rupees(orders.reduce((s, o) => s + o.received, 0n)),
    "Net outstanding": rupees(sum("gap")),
    "Missing payments": String(
      orders.filter((o) => o.state === "Missing payment").length,
    ),
    "Review required": String(
      orders.filter((o) => o.profit === null || o.state === "Needs review")
        .length,
    ),
  };
}
export function Trends({
  orders,
  previous,
  rows,
  previousRows,
  selected,
}: {
  orders: Order[];
  previous: Order[];
  rows: Entry[];
  previousRows: Entry[];
  selected: Entry[];
}) {
  const [view, change] = useState(0),
    [expanded, expand] = useState(false),
    [metric, inspect] = useState("");
  const expenses = rows.filter((r) => r.kind === "Expense");
  const current = summary(orders, expenses),
    prior = summary(
      previous,
      previousRows.filter((r) => r.kind === "Expense"),
    );
  const stats = Object.entries(current);
  const variants = new Map<string, Entry>();
  for (const r of selected)
    if (r.kind === "Product")
      variants.set(JSON.stringify([r.marketplace, r.details.sku]), r);
  const values = new Map<string, { a: bigint; b: bigint | null }>();
  function point(k: string, a: bigint, b: bigint | null = null) {
    const p = values.get(k);
    values.set(k, {
      a: a + (p?.a || 0n),
      b: b === null || p?.b === null ? null : b + (p?.b || 0n),
    });
  }
  for (const o of orders) {
    const d = o.entry.details,
      m = o.entry.marketplace,
      product = variants.get(JSON.stringify([m, d.sku]))?.details;
    const label =
      [
        d.date,
        d.date.slice(0, 7),
        m,
        d.sku,
        d.status,
        d.date,
        d.date,
        "",
        d.date,
        "",
        product?.style,
        product?.size,
        product?.colour,
      ][view] || "Unmapped";
    if (view === 4) point(label, 1n);
    else if (view === 5)
      point(
        label,
        d.status === "Return" ? 1n : 0n,
        d.status === "RTO" ? 1n : 0n,
      );
    else if (view === 6) {
      if (o.expected !== null) point(label, o.expected, o.received);
    } else if (view === 8) point(label, cents(d.ads));
    else if (view !== 7 && view !== 9) point(label, o.net, o.profit);
  }
  if (view === 7)
    for (const x of expenses)
      point(x.details.category, cents(x.details.amount));
  if (view === 9)
    for (const x of rows) {
      if (x.kind === "Bank") point(x.details.date, cents(x.details.amount), 0n);
      if (["Expense", "Supplier payment"].includes(x.kind))
        point(x.details.date, 0n, cents(x.details.amount));
    }
  const series =
    view === 4
      ? ["Orders"]
      : view === 5
        ? ["Returns", "RTO"]
        : view === 6
          ? ["Expected", "Received"]
          : view === 7
            ? ["Expense"]
            : view === 8
              ? ["Ads"]
              : view === 9
                ? ["Bank credits", "Paid"]
                : ["Net revenue", "Contribution"];
  const data = Array.from(values, ([name, v]) => ({ name, ...v })).sort(
    (a, b) => a.name.localeCompare(b.name),
  );
  const asText = (n: bigint | null) =>
    [4, 5].includes(view) ? String(n) : rupees(n);
  const plot = data.map((x) => ({
    name: x.name,
    a: Number(x.a) / ([4, 5].includes(view) ? 1 : 100),
    b: x.b === null ? null : Number(x.b) / (view === 5 ? 1 : 100),
  }));
  const sources =
    metric === "Operating expenses"
      ? expenses
      : orders
          .filter((o) =>
            metric === "Missing payments"
              ? o.state === "Missing payment"
              : metric === "Returns"
                ? o.entry.details.status === "Return"
                : ["Delivered", "Cancelled", "RTO", "Exchange"].includes(metric)
                  ? o.entry.details.status === metric
                  : true,
          )
          .flatMap((o) => [o.entry, ...o.related]);
  return (
    <>
      <div className="metrics">
        {stats.slice(0, expanded ? undefined : 8).map(([label, value]) => (
          <button
            className="panel"
            key={label}
            onClick={() => inspect(metric === label ? "" : label)}
            title={"Review " + label + " and its underlying orders"}
          >
            {label}
            <strong>{value}</strong>
            {previous.length || previousRows.length ? (
              <span>Prior · {prior[label as keyof typeof prior]}</span>
            ) : null}
          </button>
        ))}
      </div>
      <button className="notice" onClick={() => expand(!expanded)}>
        {expanded ? "Show fewer metrics" : "Show all metrics"}
      </button>
      {metric && (
        <div className="panel">
          <h3>{metric} · source data</h3>
          <DataTable
            rows={sources.map((x) => ({
              ...x.details,
              market: x.marketplace,
              type: x.kind,
            }))}
          />
        </div>
      )}
      <div className="panel">
        <label>
          Analysis
          <select value={view} onChange={(e) => change(Number(e.target.value))}>
            {views.map((name, i) => (
              <option key={name} value={i}>
                {name}
              </option>
            ))}
          </select>
        </label>
        {view === 6 && <p>Orders without an expected payout are excluded.</p>}
        {data.length > 0 && (
          <div className="plot">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={plot}>
                <CartesianGrid vertical={false} strokeDasharray="4 4" />
                <XAxis dataKey="name" />
                <YAxis width={70} />
                <Tooltip />
                <Legend />
                <Area
                  dataKey="a"
                  name={series[0]}
                  stroke="#2563eb"
                  fill="#2563eb22"
                />
                {series[1] && (
                  <Area
                    dataKey="b"
                    name={series[1]}
                    stroke="#10b981"
                    fill="#10b98122"
                  />
                )}
              </AreaChart>
            </ResponsiveContainer>
          </div>
        )}
        <DataTable
          rows={data.map((x) => ({
            group: x.name,
            [series[0]]: asText(x.a),
            ...(series[1] ? { [series[1]]: asText(x.b) } : {}),
          }))}
        />
      </div>
    </>
  );
}
export function Presets({ set }: { set: (a: string, b: string) => void }) {
  function choose(n: number) {
    const today = new Date().toLocaleDateString("sv-SE", {
      timeZone: "Asia/Kolkata",
    });
    const [y, m, d] = today.split("-").map(Number);
    const date = (day: number, month = m, year = y) =>
      new Date(Date.UTC(year, month - 1, day)).toISOString().slice(0, 10);
    const first = [
      today,
      date(d - 1),
      date(d - 6),
      date(d - 29),
      date(1),
      date(1, m - 1),
      date(1, m - ((m - 1) % 3)),
      date(1, 4, m < 4 ? y - 1 : y),
    ][n];
    set(
      first || "",
      n < 0 ? "" : n === 1 ? date(d - 1) : n === 5 ? date(0) : today,
    );
  }
  return (
    <select
      value=""
      aria-label="Quick date range"
      onChange={(e) => choose(Number(e.target.value))}
    >
      <option value="" disabled>
        Quick dates
      </option>
      <option value="-1">All dates</option>
      {[
        "Today",
        "Yesterday",
        "Last 7 days",
        "Last 30 days",
        "This month",
        "Previous month",
        "Quarter",
        "Financial year",
      ].map((n, i) => (
        <option key={n} value={i}>
          {n}
        </option>
      ))}
    </select>
  );
}
