import assert from "node:assert/strict";
import { books, cents, normalize, round, rupees } from "../lib/books.ts";
const row = (kind, data, marketplace = "Amazon") => ({
  kind,
  marketplace,
  details: normalize(kind, { date: "2026-04-01", ...data }),
});
const order = (values = {}) =>
  row("Order", {
    reference: "0001",
    sku: "A",
    amount: "120",
    tax: "20",
    commission: "10",
    shipping: "5",
    cost: "40",
    packaging: "3",
    status: "Delivered",
    ...values,
  });
const pay = (amount, ref = "p", data = {}) =>
  row("Payment", { order: "0001", reference: ref, amount, utr: "U", ...data });
const sale = (values, ...others) =>
  books([order(values), ...others], "2026-04-30").orders[0];
let n = 0;
function eq(v, w) {
  assert.deepEqual(v, w);
  n++;
}
eq(sale({}, pay("105")).state, "Matched");
eq(sale({}).state, "Missing payment");
eq(sale({}, pay("20")).gap, 8500n);
eq(sale({}, pay("20")).state, "Partially paid");
const refund = (condition) =>
  row("Refund", {
    date: "2026-05-01",
    reference: "r",
    order: "0001",
    amount: "120",
    tax: "20",
    condition,
  });
eq(
  sale({ status: "Return", reverse: "8" }, refund("Resellable")).profit,
  -2600n,
);
eq(sale({ status: "RTO", reverse: "8" }, refund("Lost")).profit, -6600n);
eq(
  sale({ status: "Cancelled", commission: "0", shipping: "0", packaging: "0" })
    .profit,
  0n,
);
eq(sale({ status: "Exchange" }).profit, 4200n);
assert.throws(() => sale({}, pay("1"), pay("1")), /Duplicate/);
eq(
  sale({}, pay("50"), pay("55", "z", { date: "2026-05-10" })).state,
  "Matched",
);
eq(sale({}, pay("100", "a", { commission: "15" })).issues, [
  "Incorrect commission",
]);
eq(sale({}, pay("98", "a", { shipping: "12" })).issues, ["Excess shipping"]);
eq(sale({ cost: "" }).profit, null);
eq(sale({}, refund("Damaged")).net, 0n);
eq(sale({ ads: "3" }).profit, 3900n);
eq(sale({}, refund("Damaged")).product, 4000n);
eq(sale({}, refund("Lost")).product, 4000n);
eq(sale({}, refund("Resellable")).product, 0n);
eq(sale({ reimbursement: "10" }).profit, 5200n);
eq(sale({}, pay("-15")).gap, 12000n);
eq(sale({}).net, 10000n);
eq(sale({ discount: "10" }).net, 9000n);
eq(sale({ funded: "10" }).net, 10000n);
eq(
  books([pay("105"), row("Bank", { reference: "B", utr: "U", amount: "50" })])
    .deposits[0].matched,
  false,
);
eq(
  [
    ...books([
      row("Stock", {
        sku: "A",
        reference: "s",
        warehouse: "W",
        quantity: "-2",
        category: "Adjustment",
      }),
    ]).stock.values(),
  ],
  [-2n],
);
const product = (reference, date, cost) =>
  row("Product", { name: "Shirt", sku: "A", reference, date, cost });
eq(
  sale(
    { cost: "" },
    product("a", "2026-01-01", "32"),
    product("b", "2026-04-02", "40"),
  ).product,
  3200n,
);
eq(sale({ commission: "" }).expected, null);
eq(
  sale(
    { commission: "" },
    row("Rate", { reference: "A", sku: "A", percent: "5.55" }),
  ).commission,
  555n,
);
eq(sale({}, pay("106")).state, "Overpaid");
eq(sale({ tds: "1", tcs: "2" }).profit, 4200n);
eq(sale({ tds: "1", tcs: "2" }).expected, 10200n);
eq(round(101n, 2n), 51n);
eq(rupees(cents("₹1,24,850.05")), "₹1,24,850.05");
eq(books([order(), pay("105", "a", { sku: "B" })]).unmatched.length, 1);
eq(sale({}, pay("105")).entry.details.reference, "0001");
assert.throws(() => cents("1.222"));
assert.throws(() => order({ date: "31/02/2026" }));
eq(sale({ tax: "", cgst: "10", sgst: "10" }).net, 10000n);
eq(sale({ labour: "5", label: "2", collection: "1" }).profit, 3400n);
eq(sale({ labour: "5", label: "2", collection: "1" }).expected, 10400n);
assert.throws(() => order({ tax: "10", igst: "20" }));

assert.throws(() => order({ labour: "invalid" }));
const purchase = (reference, action, quantity, cost) =>
  row("Purchase", {
    reference,
    action,
    quantity,
    cost,
    sku: "A",
    warehouse: "Main",
    supplier: "S",
    tax: "5",
  });
const purchases = [
  purchase("po", "Purchase order", "20", "80"),
  purchase("inv", "Invoice", "10", "20"),
  purchase("ret", "Purchase return", "2", "20"),
  row("Supplier payment", { reference: "p", amount: "60", supplier: "S" }),
];
const result = books(purchases);
const linkedPurchases = purchases
  .slice(0, 3)
  .map((x) => ({ ...x, details: { ...x.details, purchaseOrder: "po" } }));
eq(books(linkedPurchases).receipts[0].open, 12n);
eq(books(linkedPurchases).receipts[0].status, "Partial");
eq(books(linkedPurchases.slice(1)).receipts[0].status, "Unknown order");
const extra = (units) => ({
  ...linkedPurchases[1],
  details: {
    ...linkedPurchases[1].details,
    reference: "extra",
    quantity: units,
  },
});
eq(books([...linkedPurchases, extra("12")]).receipts[0].status, "Complete");
eq(
  books([...linkedPurchases, extra("13")]).receipts[0].status,
  "Over-received",
);
eq(result.invoices.size, 3);
const billed = purchases.map((x) => ({
  ...x,
  details: { ...x.details, invoice: "I1" },
}));
eq([...books(billed).invoices.values()], [10000n]);
eq(
  books([
    ...billed,
    row("Supplier payment", {
      reference: "p2",
      supplier: "S2",
      invoice: "I1",
      amount: "10",
    }),
  ]).invoices.size,
  2,
);
eq([...result.stock.values()], [8n]);
eq([...result.suppliers.values()], [10000n]);
eq(
  result.journal.filter((j) => j.reference === "ret").map((j) => j.debit),
  ["Payables", "Payables"],
);
eq(sale({ cost: "" }, ...purchases).product, 2000n);
eq(
  [
    ...books([
      row("Product", {
        reference: "a",
        name: "Boots",
        category: "Transfer",
        cost: "5",
        sku: "A",
        quantity: "10",
      }),
    ]).stock.values(),
  ],
  [10n],
);
const wire = (utr, market) =>
  row("Bank", { reference: utr, amount: "50", settlement: "S", utr }, market);
const linked = pay("50", "linked", { utr: "", settlement: "S" });
eq(books([linked, wire("A")]).deposits[0].matched, true);
eq(books([wire("A"), wire("B"), linked]).deposits.length, 3);
eq(books([wire("A", "Flipkart"), linked]).deposits.length, 2);
eq(
  books([wire("A"), linked, pay("20", "bonus", { utr: "A" })]).deposits[0].gap,
  2000n,
);
console.log(
  n,
  "asserted expectations plus invalid dates, precision and duplicate rejections",
);
if (process.argv.includes("--benchmark"))
  for (const size of [1000, 10000, 50000, 100000]) {
    const start = performance.now();
    const input = Array.from({ length: size }, (_, i) =>
      order({ reference: String(i) }),
    );
    const out = books(input);
    assert.equal(out.orders.length, size);
    assert.equal(
      out.orders.reduce((s, x) => s + x.profit, 0n),
      4200n * BigInt(size),
    );
    console.log(
      size,
      Math.round(performance.now() - start),
      "ms",
      Math.round(process.memoryUsage().rss / 1048576),
      "MiB process RSS",
    );
  }
