import { useState } from "react";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Order, sum, money } from "./data";

const views = [
  "Daily sales",
  "Monthly profit",
  "Order status",
  "Returns by SKU",
  "Product profitability",
  "Units sold",
  "Loss-making orders by SKU",
  "Settlement trends",
  "Expenses by marketplace",
];
export function Analytics({ rows }: { rows: Order[] }) {
  const [mode, set] = useState(0);
  const groups = new Map<string, Order[]>();
  for (const r of rows) {
    const key = [
      r.date.slice(5),
      r.date.slice(0, 7),
      r.status,
      r.sku,
      r.sku,
      r.sku,
      r.sku,
      r.date.slice(0, 7),
      r.market,
    ][mode];
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key)!.push(r);
  }
  const data = Array.from(groups, ([name, g]) => ({
    name,
    total: [
      sum(g, "revenue"),
      sum(g, "profit"),
      g.length,
      g.filter((r) => r.status === "Returned").length,
      sum(g, "profit"),
      g.filter((r) => r.revenue > 0).length,
      sum(
        g.filter((r) => r.profit < 0),
        "profit",
      ),
      sum(g, "received"),
      sum(g, "expenses"),
    ][mode],
  })).reverse();
  return (
    <section className="panel mb-5 w-full">
      <select
        aria-label="Analysis"
        value={mode}
        onChange={(e) => set(+e.target.value)}
      >
        {views.map((n, i) => (
          <option key={n} value={i}>
            {n}
          </option>
        ))}
      </select>
      <div className="plot">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data}>
            <XAxis dataKey="name" />
            <YAxis width={75} />
            <Tooltip
              formatter={(n) =>
                [2, 3, 5].includes(mode) ? String(n) : money(Number(n))
              }
              contentStyle={{ background: "var(--card)" }}
            />
            <Bar dataKey="total" fill="#2563eb" radius={5} maxBarSize={65} />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </section>
  );
}
