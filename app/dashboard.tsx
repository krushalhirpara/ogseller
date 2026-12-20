"use client";
import { useState, useEffect, useRef } from "react";
import {
  AreaChart,
  Area,
  CartesianGrid,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
} from "recharts";
import { motion } from "framer-motion";
import {
  Search,
  LayoutDashboard,
  ChartColumn,
  Store,
  Package,
  Wallet,
  Boxes,
  FileText,
  Settings,
  Bell,
  CalendarDays,
  IndianRupee,
  TrendingUp,
  ShoppingBag,
  Clock,
  ArrowUpRight,
  ArrowDownRight,
  X,
  PanelLeft,
  ChevronRight,
} from "lucide-react";
import { Analytics } from "./analytics";
import { Logo, Theme } from "./shared";
import {
  records,
  markets,
  metrics,
  money,
  date,
  subset,
  sum,
  value,
  type Order,
} from "./data";
const groups = [
  ["Overview", "Dashboard", "Analytics"],
  ["Marketplaces", ...markets],
  [
    "Operations",
    "All Orders",
    "Returns",
    "RTO",
    "Exchanges",
    "Inventory",
    "Upload Reports",
    "Import History",
  ],
  [
    "Finance",
    "Settlements",
    "Reconciliation",
    "Payment Mismatches",
    "Pending Payments",
    "Expenses",
    "Advertising",
    "Profit and Loss",
    "GST Summary",
  ],
  [
    "Products",
    "Product List",
    "SKU Management",
    "Product Cost",
    "Stock Management",
  ],
  [
    "Reports",
    "Sales Reports",
    "Profit Reports",
    "Return Reports",
    "Settlement Reports",
    "Export Center",
  ],
  [
    "Account",
    "Business Settings",
    "Team Members",
    "Subscription",
    "Support",
    "Exit demo",
  ],
];
const colors = ["#2563eb", "#10b981", "#8456ed", "#f59e0b"];
const filters: Record<string, number> = {
  Returns: 6,
  RTO: 7,
  "Payment Mismatches": 11,
  "Pending Payments": 3,
  "Return Reports": 6,
};
const periods = [
  "Today",
  "Yesterday",
  "Last 7 days",
  "Last 30 days",
  "This month",
  "Previous month",
  "Financial year",
  "Custom",
];
function Chart({ rows }: { rows: Order[] }) {
  const days = Array.from(new Set(rows.map((r) => r.date))).reverse();
  const monthly = days.length > 62;
  const data = Array.from(
    new Set(days.map((d) => (monthly ? d.slice(0, 7) : d))),
  ).map((day) => {
    const items = rows.filter((r) => r.date.startsWith(day));
    return {
      day: monthly
        ? day
        : new Date(day).toLocaleDateString("en-IN", {
            day: "numeric",
            month: "short",
            timeZone: "UTC",
          }),
      Revenue: sum(items, "revenue"),
      Profit: sum(items, "profit"),
    };
  });
  const mix = markets.map((name) => ({
    name,
    total: sum(
      rows.filter((r) => r.market === name),
      "revenue",
    ),
  }));
  const [hidden, set] = useState("");
  return (
    <div className="charts">
      <div className="panel">
        <div className="between">
          <strong>Revenue vs Profit</strong>
          <div className="flex gap-3">
            {["Revenue", "Profit"].map((n, i) => (
              <button
                key={n}
                aria-pressed={hidden !== n}
                style={{ opacity: hidden === n ? 0.45 : 1 }}
                onClick={() => set(hidden === n ? "" : n)}
              >
                <i style={{ background: colors[i] }} />
                {n}
              </button>
            ))}
          </div>
        </div>
        <div className="plot">
          <ResponsiveContainer
            width="100%"
            height="100%"
            initialDimension={{ width: 500, height: 230 }}
          >
            <AreaChart data={data} margin={{ right: 10, top: 10 }}>
              <defs>
                <linearGradient id="fillBlue" x1="0" y1="0" x2="0" y2="1">
                  <stop stopColor="#2563eb" stopOpacity=".22" />
                  <stop offset="1" stopColor="#2563eb" stopOpacity="0" />
                </linearGradient>
              </defs>
              <CartesianGrid
                vertical={false}
                strokeDasharray="4 4"
                stroke="var(--line)"
              />
              <XAxis
                dataKey="day"
                minTickGap={24}
                axisLine={false}
                tickLine={false}
              />
              <YAxis
                width={53}
                tickFormatter={(n) => "₹" + (n >= 1000 ? n / 1000 + "k" : n)}
                axisLine={false}
                tickLine={false}
              />
              <Tooltip
                contentStyle={{ background: "var(--card)", borderRadius: 12 }}
                formatter={(v) => money(Number(v))}
              />
              {["Revenue", "Profit"].map((n, i) => (
                <Area
                  key={n}
                  hide={hidden === n}
                  type="monotone"
                  dataKey={n}
                  stroke={colors[i]}
                  strokeWidth={2.5}
                  fill={i ? "transparent" : "url(#fillBlue)"}
                  dot={days.length === 1}
                  isAnimationActive={false}
                />
              ))}
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </div>
      <div className="panel">
        <strong>Revenue by marketplace</strong>
        <div className="mix">
          <PieChart width={155} height={155}>
            <Pie
              data={mix}
              dataKey="total"
              innerRadius={48}
              outerRadius={70}
              paddingAngle={2}
              isAnimationActive={false}
            >
              {mix.map((m, i) => (
                <Cell key={m.name} fill={colors[i]} />
              ))}
            </Pie>
            <Tooltip formatter={(v) => money(Number(v))} />
          </PieChart>
          <div>
            {mix.map((m, i) => (
              <p key={i}>
                <i style={{ background: colors[i] }} />
                {m.name}{" "}
                <b>
                  {Math.round((100 * m.total) / (sum(rows, "revenue") || 1))}%
                </b>
              </p>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
export default function Dashboard({ preview = false }: { preview?: boolean }) {
  const [page, go] = useState("Dashboard"),
    [market, setMarket] = useState("All marketplaces"),
    [business, setBusiness] = useState("Urban Threads"),
    [period, setPeriod] = useState(3),
    [sku, setSku] = useState("All SKUs"),
    [q, search] = useState(""),
    [start, from] = useState(date(29)),
    [end, to] = useState(date(0)),
    [menu, toggle] = useState(false),
    [limit, more] = useState(15),
    [order, select] = useState<Order>();
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const m = new URLSearchParams(location.search).get("market");
    if (m && markets.includes(m)) setMarket(m);
  }, []);
  function navigate(n: string) {
    if (n === "Exit demo") {
      location.assign("/");
      return;
    }
    if (markets.includes(n)) {
      setMarket(n);
      n = "Dashboard";
    }
    document.querySelector(".work")?.scrollTo(0, 0);
    if (!preview) window.scrollTo(0, 0);
    go(n);
    search("");
    more(15);
    if (window.innerWidth <= 900) toggle(false);
  }
  const a = [0, 1, 6, 29, 29, 60, 90][period],
    b = period === 1 ? 1 : period === 5 ? 30 : 0;
  const first = period === 7 ? start : date(a),
    last = period === 7 ? end : date(b);
  const span = (Date.parse(last) - Date.parse(first)) / 86400000 + 1;
  const pool = records.filter(
    (r) =>
      r.business === business &&
      (market === "All marketplaces" || market === r.market) &&
      (sku === "All SKUs" || r.sku === sku),
  );
  const rows = pool.filter((r) => r.date >= first && r.date <= last);
  const prev = pool.filter(
    (r) =>
      r.date < first &&
      Date.parse(first) - Date.parse(r.date) <= span * 86400000,
  );
  const overview = ["Dashboard", "Analytics"].includes(page) && !q;
  const idx = metrics.findIndex((m) => m[0] === page);
  const list = subset(rows, idx < 0 ? (filters[page] ?? 2) : idx).filter(
    (r) =>
      (page !== "Exchanges" || r.status === "Exchange") &&
      [r.sku, r.id, r.market, r.status]
        .join(" ")
        .toLowerCase()
        .includes(q.toLowerCase()),
  );
  const planned = [
    "Inventory",
    "Upload Reports",
    "Import History",
    "Advertising",
    "GST Summary",
    ...groups[4].slice(1),
    "Export Center",
    ...groups[6].slice(1),
  ].includes(page);
  return (
    <div
      className={
        "shell " + (preview ? "sample " : "") + (menu ? "toggled" : "")
      }
    >
      <aside>
        <div className="between">
          <Logo />
          <button
            className="mobile"
            aria-label="Close menu"
            onClick={() => toggle(false)}
          >
            <X />
          </button>
        </div>
        {groups.map(([group, ...items], i) => (
          <div key={group}>
            <small>{group}</small>
            {items.map((n) => {
              const Icon =
                n === "Dashboard"
                  ? LayoutDashboard
                  : [
                      ChartColumn,
                      Store,
                      Package,
                      Wallet,
                      Boxes,
                      FileText,
                      Settings,
                    ][i];
              return (
                <button
                  key={n}
                  className={page === n ? "active" : ""}
                  onClick={() => navigate(n)}
                >
                  <Icon />
                  {n}
                </button>
              );
            })}
          </div>
        ))}
      </aside>
      <div className="work">
        <div className="bar between">
          <div className="flex items-center gap-3">
            <button aria-label="Toggle sidebar" onClick={() => toggle(!menu)}>
              <PanelLeft />
            </button>
            <select
              aria-label="Business"
              value={business}
              onChange={(e) => setBusiness(e.target.value)}
            >
              <option>Urban Threads</option>
              <option>Indigo Co</option>
            </select>
            <label>
              <Search />
              <input
                placeholder="Search orders, SKUs…"
                value={q}
                onChange={(e) => {
                  search(e.target.value);
                  go("All Orders");
                }}
              />
            </label>
          </div>
          <div className="flex items-center gap-4">
            <em>Demo mode</em>
            {!preview && <Theme />}
            <button
              aria-label="Payment alerts"
              onClick={() => navigate("Payment Mismatches")}
            >
              <Bell />
            </button>
            <button
              className="avatar"
              onClick={() => navigate("Business Settings")}
            >
              {business === "Urban Threads" ? "UT" : "IC"}
            </button>
          </div>
        </div>
        <motion.div
          className="content"
          key={page}
          initial={{ opacity: 0.7 }}
          animate={{ opacity: 1 }}
        >
          <div className="between heading">
            <h2>{page}</h2>
            <div className="flex gap-2 flex-wrap">
              {!preview && (
                <select
                  aria-label="SKU"
                  value={sku}
                  onChange={(e) => setSku(e.target.value)}
                >
                  {["All SKUs", "KURTA", "TEE", "DENIM"].map((x) => (
                    <option key={x}>{x}</option>
                  ))}
                </select>
              )}
              <label>
                <Store />
                <select
                  aria-label="Marketplace"
                  value={market}
                  onChange={(e) => setMarket(e.target.value)}
                >
                  {["All marketplaces", ...markets].map((x) => (
                    <option key={x}>{x}</option>
                  ))}
                </select>
              </label>
              <label>
                <CalendarDays />
                <select
                  aria-label="Period"
                  value={period}
                  onChange={(e) => setPeriod(+e.target.value)}
                >
                  {periods.map((x, i) => (
                    <option key={x} value={i}>
                      {x}
                    </option>
                  ))}
                </select>
              </label>
            </div>
          </div>
          {period === 7 && (
            <div className="flex flex-wrap gap-2">
              <input
                type="date"
                min={date(364)}
                max={end}
                value={start}
                onChange={(e) => from(e.target.value)}
              />
              <input
                type="date"
                min={start}
                max={date(0)}
                value={end}
                onChange={(e) => to(e.target.value)}
              />
            </div>
          )}
          {!preview && (
            <p className="mb-4">
              Synthetic records · {first} – {last} · Demo date 30 Jun 2026
            </p>
          )}
          {planned ? (
            <div className="panel">
              {page} is planned for a later phase.{" "}
              <a href="/demo">Return to dashboard</a>
            </div>
          ) : !list.length ? (
            <div className="panel">
              No matching demo orders. Try another filter.
            </div>
          ) : (
            <>
              {overview && (
                <>
                  <div className="metrics">
                    {metrics
                      .slice(0, page === "Dashboard" ? 4 : 12)
                      .map(([n, tip], i) => {
                        const Icon = [
                          IndianRupee,
                          TrendingUp,
                          ShoppingBag,
                          Clock,
                        ][i % 4];
                        const v = value(rows, i),
                          p = value(prev, i),
                          up = v >= p,
                          Arrow = up ? ArrowUpRight : ArrowDownRight;
                        return (
                          <button
                            key={n}
                            className="panel"
                            title={tip}
                            onClick={() => navigate(n)}
                          >
                            <div>
                              <span style={{ color: colors[i % 4] }}>
                                <Icon />
                              </span>
                              {n}
                            </div>
                            <strong>
                              {i === 8
                                ? v.toFixed(1) + "%"
                                : [2, 4, 5, 6, 7, 11].includes(i)
                                  ? v.toLocaleString("en-IN")
                                  : money(v)}
                            </strong>
                            <div>
                              <b
                                className={
                                  up === [3, 5, 6, 7, 8, 9, 11].includes(i)
                                    ? "negative"
                                    : ""
                                }
                              >
                                <Arrow />
                                {p
                                  ? Math.abs(((v - p) * 100) / p).toFixed(1) +
                                    "%"
                                  : "—"}
                              </b>{" "}
                              vs previous period
                            </div>
                          </button>
                        );
                      })}
                  </div>
                  <Chart rows={rows} />
                  {page === "Analytics" && <Analytics rows={rows} />}
                </>
              )}
              <div className="panel">
                <div className="between">
                  <strong>
                    {overview ? "Recent orders" : list.length + " orders"}
                  </strong>
                  {overview && (
                    <button onClick={() => navigate("All Orders")}>
                      View all <ChevronRight />
                    </button>
                  )}
                </div>
                <div className="scroll">
                  <table>
                    <thead>
                      <tr>
                        {[
                          "Order",
                          "Date",
                          "Marketplace",
                          "SKU",
                          "Status",
                          "Revenue",
                          "Profit",
                          "Pending",
                        ].map((x) => (
                          <th key={x}>{x}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {list.slice(0, overview ? 5 : limit).map((r) => (
                        <tr key={r.id}>
                          <td>
                            <button
                              onClick={() => {
                                select(r);
                                dialog.current?.showModal();
                              }}
                            >
                              {r.id}
                            </button>
                          </td>
                          <td>{r.date}</td>
                          <td>{r.market}</td>
                          <td>{r.sku}</td>
                          <td>{r.status}</td>
                          {[r.revenue, r.profit, r.pending].map((v, i) => (
                            <td key={i}>{money(v)}</td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                {!overview && limit < list.length && (
                  <button onClick={() => more(limit + 25)}>Show more</button>
                )}
              </div>
            </>
          )}
        </motion.div>
      </div>
      <dialog ref={dialog} className="panel">
        <form method="dialog">
          <button aria-label="Close" className="float-right">
            <X />
          </button>
        </form>
        <strong>Demo · {order?.id}</strong>
        {order &&
          (
            [
              "revenue",
              "cost",
              "expenses",
              "profit",
              "expected",
              "received",
              "pending",
            ] as const
          ).map((k) => (
            <p className="between capitalize mt-3" key={k}>
              {k}
              <b>{money(order[k])}</b>
            </p>
          ))}
      </dialog>
    </div>
  );
}
