export const markets = ["Meesho", "Myntra", "Flipkart", "Amazon"];
export const money = (n: number) => "₹" + n.toLocaleString("en-IN") + ".00";
export const date = (d: number) =>
  new Date(Date.UTC(2026, 5, 30 - d)).toISOString().slice(0, 10);
export const records = Array.from({ length: 730 }, (_, d) =>
  Array.from({ length: 24 + ((d * 47) % 19) - (d % 5) }, (_, j) => {
    const n = d * 50 + j + 1;
    const status =
      ["Returned", "RTO", "Cancelled", "Exchange"][n % 17] || "Delivered";
    const sale = status === "Delivered" || status === "Exchange";
    const revenue = sale ? 550 + ((n * 131) % 1750) : 0;
    const cost = sale ? Math.floor((revenue * 53) / 100) : 0;
    const expenses =
      status === "Cancelled" ? 0 : 75 + Math.floor((revenue * 17) / 100);
    const expected = revenue - expenses;
    const received = sale
      ? n % 11 === 0
        ? 0
        : n % 13 === 0
          ? expected - 80
          : expected
      : expected;
    return {
      id: "SH-" + (100000 + n),
      date: date(d),
      market: markets[[0, 1, 2, 3, 0, 2, 3, 0, 2, 2][n % 10]],
      sku: ["KURTA", "TEE", "DENIM"][n % 3],
      business: n % 7 ? "Urban Threads" : "Indigo Co",
      status,
      revenue,
      cost,
      expenses,
      profit: expected - cost,
      expected,
      received,
      pending: expected - received,
    };
  }),
).flat();
export type Order = (typeof records)[number];
export const sum = (
  rows: Order[],
  key: "revenue" | "profit" | "expenses" | "received" | "pending" | "cost",
) => rows.reduce((v, r) => v + r[key], 0);
export const metrics = [
  ["Total Revenue", "Sales after reversals", "revenue"],
  ["Net Profit", "Sales less costs and expenses", "profit"],
  ["Total Orders", "All order records", ""],
  ["Pending Settlement", "Expected less received", "pending"],
  ["Delivered Orders", "Delivered only", "Delivered"],
  ["Cancelled Orders", "Cancelled only", "Cancelled"],
  ["Customer Returns", "Returned by customer", "Returned"],
  ["RTO Orders", "Returned to origin", "RTO"],
  ["Return Percentage", "Customer returns / orders", "Returned"],
  ["Total Expenses", "Operating charges", "expenses"],
  ["Received Payments", "Net settlement cash", "received"],
  ["Payment Discrepancies", "Short payments excluding unpaid", "short"],
] as const;
export function subset(rows: Order[], i: number) {
  const k = metrics[i]?.[2];
  return rows.filter(
    (r) =>
      !k ||
      k === "expenses" ||
      k === "received" ||
      k === "profit" ||
      (k === "revenue"
        ? r.revenue
        : k === "pending"
          ? r.pending
          : k === "short"
            ? r.pending && r.received
            : r.status === k),
  );
}
export function value(rows: Order[], i: number) {
  const k = metrics[i][2];
  if (
    k === "revenue" ||
    k === "profit" ||
    k === "expenses" ||
    k === "received" ||
    k === "pending"
  )
    return sum(rows, k);
  const count = subset(rows, i).length;
  return i === 8 ? (100 * count) / (rows.length || 1) : count;
}
