// All money stays in integer paise until display. Each call is scoped to one business.
export const schema = {
  Order:
    "sku! amount! status! quantity item suborder discount funded tax cgst sgst igst hsn manufacturing labour label fixed collection storage cost packaging commission shipping reverse ads penalty reimbursement tds tcs expected due",
  Payment:
    "amount! order item suborder sku settlement utr commission shipping reverse penalty reimbursement",
  Bank: "amount! utr! settlement",
  Refund: "order! amount! condition! tax cgst sgst igst reverse item sku",
  Rate: "sku! percent! shipping reverse",
  Expense: "amount! category! sku tax cgst sgst igst",
  Product:
    "sku! name! cost! quantity minimum brand category master style productId barcode hsn colour size fabric supplier price mrp percent packaging warehouse image",
  Stock: "sku! quantity! warehouse! category! destination cost",
  Claim: "order! category! amount! status! due evidence notes recovered",
  Supplier: "name! mobile email address",
  Purchase:
    "sku! quantity! cost! supplier! warehouse! action invoice tax cgst sgst igst hsn purchaseOrder",
  "Supplier payment": "supplier! amount! invoice",
};
export type Kind = keyof typeof schema;
export const kinds = Object.keys(schema) as Kind[];
export type Data = Record<string, string>;
export type Entry = {
  marketplace: string;
  kind: Kind;
  details: Data;
  batch_id?: string;
  line?: number;
};
export function columns(k: Kind) {
  return ("reference! date! " + schema[k]).split(" ");
}
export const choices: Record<string, string[]> = {
  "Purchase.action": ["Invoice", "Purchase order", "Purchase return"],
  "Order.status": [
    "Delivered",
    "Cancelled",
    "Return",
    "RTO",
    "Exchange",
    "Pending",
  ],
  "Refund.condition": [
    "Resellable",
    "Damaged",
    "Lost",
    "Wrong",
    "Missing",
    "In transit",
    "Partial",
  ],
  "Claim.status": [
    "Open",
    "Under Review",
    "Submitted",
    "Approved",
    "Rejected",
    "Recovered",
    "Closed",
  ],
  "Stock.category": [
    "Adjustment",
    "Dispatched",
    "Returned",
    "Damaged",
    "Lost",
    "Transfer",
    "Reserved",
    "Released",
  ],
};
export function cents(s = "0") {
  const v = s.trim().replace(/^₹\s*/, "");
  if (!/^-?(?:\d{1,15}|\d{1,3}(?:,\d{2,3})*,\d{3})(?:\.\d{1,2})?$/.test(v))
    throw Error("Invalid amount");
  const [a, b = ""] = v.replaceAll(",", "").replace("-", "").split(".");
  return (
    (v.startsWith("-") ? -1n : 1n) *
    (BigInt(a) * 100n + BigInt(b.padEnd(2, "0")))
  );
}
export function rupees(n: bigint | null) {
  if (n === null) return "Needs review";
  const a = n < 0n ? -n : n;
  return (
    (n < 0n ? "-" : "") +
    "₹" +
    (a / 100n).toLocaleString("en-IN") +
    "." +
    String(a % 100n).padStart(2, "0")
  );
}
export function round(n: bigint, d: bigint) {
  if (d <= 0n) throw Error("Positive divisor required");
  return (n < 0n ? -1n : 1n) * (((n < 0n ? -n : n) + d / 2n) / d);
}
export function iso(s: string) {
  const v = s.replace(/^(\d\d)[/-](\d\d)[/-](\d{4})$/, "$3-$2-$1");
  if (
    !/^\d{4}-\d\d-\d\d$/.test(v) ||
    !Number.isFinite(Date.parse(v)) ||
    new Date(v).toISOString().slice(0, 10) !== v
  )
    throw Error("Expected YYYY-MM-DD or DD/MM/YYYY");
  return v;
}
const money =
  "amount discount funded tax cgst sgst igst manufacturing labour label fixed collection storage cost packaging commission shipping reverse ads penalty reimbursement tds tcs expected percent price mrp recovered".split(
    " ",
  );
export function normalize(kind: Kind, raw: Data) {
  if (!kinds.includes(kind)) throw Error("Invalid category");
  const d: Data = {};
  for (const label of columns(kind)) {
    const k = label.replace("!", ""),
      v = raw[k]?.trim();
    if (!v) {
      if (label.endsWith("!")) throw Error("Missing " + k);
      continue;
    }
    if (v.length > 500 || Array.from(v).some((c) => c.charCodeAt(0) < 9))
      throw Error("Invalid " + k);
    if (k === "reference" && v.length > 150) throw Error("Reference too long");
    if (
      [
        "order",
        "reference",
        "sku",
        "item",
        "utr",
        "settlement",
        "purchaseOrder",
        "suborder",
      ].includes(k) &&
      /^[+-]?[\d.]+e[+-]?\d+$/i.test(v)
    )
      throw Error("Export " + k + " as text");
    if (money.includes(k)) {
      let n: bigint;
      try {
        n = cents(v);
      } catch {
        throw Error("Invalid " + k);
      }
      if (
        n < 0n &&
        k !== "expected" &&
        !(k === "amount" && ["Bank", "Payment"].includes(kind))
      )
        throw Error("Negative " + k);
      if (k === "percent" && n > 10000n) throw Error("Rate exceeds 100%");
    }
    if (
      ["quantity", "minimum"].includes(k) &&
      (!/^-?\d{1,8}$/.test(v) ||
        BigInt(v) <
          (kind === "Stock" ? -99999999n : kind === "Product" ? 0n : 1n))
    )
      throw Error("Invalid " + k);
    const list = choices[kind + "." + k];
    if (list && !list.includes(v))
      throw Error(k + " must be " + list.join(", "));
    d[k] = ["date", "due"].includes(k) ? iso(v) : v;
  }
  if (
    kind === "Stock" &&
    d.category === "Transfer" &&
    (!d.destination || d.destination === d.warehouse)
  )
    throw Error("Choose a different destination");
  if (
    kind === "Stock" &&
    d.category !== "Adjustment" &&
    BigInt(d.quantity) <= 0n
  )
    throw Error("Enter positive units");
  if (
    kind === "Payment" &&
    !d.order &&
    !d.item &&
    !d.suborder &&
    !d.utr &&
    !d.settlement
  )
    throw Error("Missing matching reference");
  if (d.cgst || d.sgst || d.igst) {
    const sum = cents(d.cgst) + cents(d.sgst) + cents(d.igst);
    if (d.tax !== undefined && cents(d.tax) !== sum)
      throw Error("Tax components must equal total tax");
    if (d.tax === undefined)
      d.tax = String(sum / 100n) + "." + String(sum % 100n).padStart(2, "0");
  }
  if (kind === "Refund" && cents(d.tax) > cents(d.amount))
    throw Error("Tax exceeds refund");
  if (kind === "Order" && cents(d.discount) + cents(d.tax) > cents(d.amount))
    throw Error("Tax and discounts exceed gross");
  return d;
}
export function checked(rows: Entry[]) {
  const keys = new Set<string>();
  for (const r of rows) {
    const key = JSON.stringify([r.marketplace, r.kind, r.details.reference]);
    if (keys.has(key))
      throw Error("Duplicate " + r.kind + " reference " + r.details.reference);
    keys.add(key);
  }
}
const key = (...a: string[]) => JSON.stringify(a);
const add = (m: Map<string, bigint>, k: string, v: bigint) =>
  m.set(k, (m.get(k) || 0n) + v);
export function books(
  input: Entry[],
  today = new Date().toLocaleDateString("sv-SE", { timeZone: "Asia/Kolkata" }),
) {
  checked(input);
  const rows = input
    .slice()
    .sort((a, b) => a.details.date.localeCompare(b.details.date));
  const costs = new Map<string, Data>(),
    stock = new Map<string, bigint>(),
    suppliers = new Map<string, bigint>();
  const sales = rows.filter((r) => r.kind === "Order"),
    links = new Map<string, Entry | null>(),
    matched = new Map<Entry, Entry[]>(),
    unmatched: Entry[] = [];
  const historical = new Map<Entry, { cost?: Data; rate?: Data }>(),
    bank = new Map<string, bigint>(),
    payout = new Map<string, bigint>();
  const receipts = new Map<
    string,
    {
      marketplace: string;
      supplier: string;
      warehouse: string;
      sku: string;
      reference: string;
      ordered: bigint;
      received: bigint;
      returned: bigint;
    }
  >();
  const invoices = new Map<string, bigint>();
  function payable(m: string, d: Data, value: bigint) {
    add(suppliers, key(m, d.supplier), value);
    add(
      invoices,
      JSON.stringify([
        m,
        d.supplier,
        d.invoice || null,
        d.invoice ? null : d.reference,
      ]),
      value,
    );
  }
  const transfers = new Map<string, string | null>();
  for (const { kind, details: d, marketplace: m } of rows) {
    if ((kind === "Bank" || kind === "Payment") && d.utr && d.settlement) {
      const id = key(m, d.settlement);
      transfers.set(
        id,
        transfers.has(id) && transfers.get(id) !== d.utr ? null : d.utr,
      );
    }
  }
  const journal: {
    date: string;
    reference: string;
    market: string;
    debit: string;
    credit: string;
    value: bigint;
  }[] = [];
  function post(r: Entry, debit: string, credit: string, v: bigint) {
    if (v < 0n) {
      [debit, credit] = [credit, debit];
      v = -v;
    }
    if (v)
      journal.push({
        date: r.details.date,
        reference: r.details.reference,
        market: r.marketplace,
        debit,
        credit,
        value: v,
      });
  }
  for (const r of rows) {
    const { kind: k, marketplace: m, details: d } = r,
      sku = key(m, d.sku),
      wh = key(m, d.sku, d.warehouse || "Main");
    if (k === "Order") {
      for (const [type, id] of [
        ["order", d.reference],
        ["item", d.item],
        ["suborder", d.suborder],
      ])
        if (id) {
          const alias = key(m, type, id);
          links.set(alias, links.has(alias) ? null : r);
        }
    }

    if (k === "Purchase") {
      const commitment = d.action === "Purchase order";
      const reference = commitment ? d.reference : d.purchaseOrder;
      if (reference) {
        const id = key(m, d.supplier, d.warehouse, d.sku, reference);
        const line = receipts.get(id) ?? {
          marketplace: m,
          supplier: d.supplier,
          warehouse: d.warehouse,
          sku: d.sku,
          reference,
          ordered: 0n,
          received: 0n,
          returned: 0n,
        };
        if (commitment) line.ordered += BigInt(d.quantity);
        else if (d.action === "Purchase return")
          line.returned += BigInt(d.quantity);
        else line.received += BigInt(d.quantity);
        receipts.set(id, line);
      }
      if (commitment) continue;
    }
    const purchaseReturn = k === "Purchase" && d.action === "Purchase return";
    if (
      k === "Product" ||
      (k === "Purchase" && !purchaseReturn) ||
      (k === "Stock" && d.cost)
    )
      costs.set(sku, { ...costs.get(sku), ...d });
    if (k === "Product" || k === "Stock" || k === "Purchase") {
      const units = BigInt(d.quantity || 0);
      add(
        stock,
        wh,
        purchaseReturn ||
          (k === "Stock" &&
            ["Dispatched", "Lost", "Damaged", "Transfer", "Reserved"].includes(
              d.category,
            ))
          ? -units
          : units,
      );
      if (k === "Stock" && d.category === "Transfer")
        add(stock, key(m, d.sku, d.destination), units);
      if (k === "Purchase") {
        const sign = purchaseReturn ? -1n : 1n;
        const v = cents(d.cost) * units * sign;
        post(r, "Inventory", "Payables", v);
        post(r, "Input tax", "Payables", sign * cents(d.tax));
        payable(m, d, v + sign * cents(d.tax));
      }
    }
    if (k === "Supplier payment") {
      post(r, "Payables", "Bank", cents(d.amount));
      payable(m, d, -cents(d.amount));
    }
    if (k === "Expense") {
      post(r, "Expense", "Bank", cents(d.amount));
      post(r, "Input tax", "Bank", cents(d.tax));
    }
    if (k === "Bank") {
      add(bank, key(m, d.utr), cents(d.amount));
      post(r, "Bank", "Payout clearing", cents(d.amount));
    }
    if (k === "Payment") {
      const utr = d.utr || transfers.get(key(m, d.settlement));
      if (utr) add(payout, key(m, utr), cents(d.amount));
      else if (d.settlement)
        add(payout, key(m, "Settlement", d.settlement), cents(d.amount));
      post(r, "Payout clearing", "Receivable", cents(d.amount));
    }
  }
  // Resolve effective dates including same-day changes, irrespective of import order.
  const history = new Map<string, Data[]>();
  for (const r of rows) {
    if (
      !["Product", "Purchase", "Stock", "Rate"].includes(r.kind) ||
      (r.kind === "Purchase" &&
        r.details.action &&
        r.details.action !== "Invoice") ||
      (!r.details.cost && r.kind !== "Rate")
    )
      continue;
    const i = key(
      r.marketplace,
      r.details.sku,
      r.kind === "Rate" ? "rate" : "cost",
    );
    const h = history.get(i) || [];
    h.push({ ...h.at(-1), ...r.details });
    history.set(i, h);
  }
  for (const r of sales) {
    const at = (t: string) =>
      history
        .get(key(r.marketplace, r.details.sku, t))
        ?.findLast((x) => x.date <= r.details.date);
    historical.set(r, { cost: at("cost"), rate: at("rate") });
  }
  for (const r of rows) {
    if (!["Payment", "Refund"].includes(r.kind)) continue;
    const d = r.details;
    const candidates = ["order", "item", "suborder"]
      .filter((n) => d[n])
      .map((n) => links.get(key(r.marketplace, n, d[n])));
    const order = candidates[0];
    if (
      !order ||
      candidates.some((c) => c !== order) ||
      (d.sku && d.sku !== order.details.sku)
    ) {
      unmatched.push(r);
      continue;
    }
    const arr = matched.get(order) || [];
    arr.push(r);
    matched.set(order, arr);
  }
  const orders = sales.map((r) => {
    const d = r.details,
      rel = matched.get(r) || [],
      payments = rel.filter((x) => x.kind === "Payment"),
      returns = rel.filter((x) => x.kind === "Refund");
    const total = (a: Entry[], k: string) =>
      a.reduce((v, x) => v + cents(x.details[k]), 0n);
    const received = total(payments, "amount"),
      { cost, rate } = historical.get(r)!;
    const cancelled = d.status === "Cancelled",
      pending = d.status === "Pending",
      reverse = ["Return", "RTO"].includes(d.status);
    const gross = cancelled || pending ? 0n : cents(d.amount),
      discount = gross ? cents(d.discount) : 0n,
      tax = gross ? cents(d.tax) : 0n;
    const refund = returns.length
      ? total(returns, "amount")
      : reverse
        ? gross - discount
        : 0n;
    const taxBack = returns.length ? total(returns, "tax") : reverse ? tax : 0n;
    const taxable = gross - discount - tax,
      net = taxable - refund + taxBack;
    const retained = returns.some((x) => x.details.condition === "Resellable");
    const unit = d.cost ?? cost?.cost,
      unknown =
        (reverse && !returns.length) ||
        returns.some((x) =>
          ["Wrong", "Missing", "In transit"].includes(x.details.condition),
        );
    const product =
      cancelled || pending || retained
        ? 0n
        : !unit || unknown
          ? null
          : cents(unit) * BigInt(d.quantity || 1);
    const packaging = cents(
      d.packaging ?? (cancelled ? undefined : cost?.packaging),
    );
    const commission =
      d.commission !== undefined
        ? cents(d.commission)
        : rate && !reverse
          ? round(taxable * cents(rate.percent), 10000n)
          : cancelled
            ? 0n
            : null;
    const shipping = d.shipping ?? (cancelled ? undefined : rate?.shipping),
      back = d.reverse ?? rate?.reverse;
    const localCosts =
      cents(d.manufacturing) + cents(d.labour) + cents(d.label);
    const verified =
      d.expected !== undefined ||
      (commission !== null &&
        (shipping !== undefined || cancelled) &&
        (!reverse ||
          back !== undefined ||
          returns.some((x) => x.details.reverse)));
    const reverseFees = returns.some((x) => x.details.reverse)
      ? total(returns, "reverse")
      : reverse || returns.length
        ? cents(back)
        : 0n;
    const charges =
      (commission ?? 0n) +
      cents(shipping) +
      reverseFees +
      cents(d.penalty) +
      cents(d.ads) +
      cents(d.fixed) +
      cents(d.collection) +
      cents(d.storage);
    const withholding = cents(d.tds) + cents(d.tcs),
      recovery = cents(d.reimbursement);
    const expected =
      d.expected !== undefined
        ? cents(d.expected)
        : verified
          ? gross - discount - refund - charges + recovery - withholding
          : null;
    const gap = expected === null ? null : expected - received;
    const issues: string[] = [];
    if (
      commission !== null &&
      payments.some((x) => x.details.commission) &&
      total(payments, "commission") !== commission
    )
      issues.push("Incorrect commission");
    if (shipping && total(payments, "shipping") > cents(shipping))
      issues.push("Excess shipping");
    if (back && total(payments, "reverse") > reverseFees)
      issues.push("Excess return fee");
    if (total(payments, "penalty") > cents(d.penalty))
      issues.push("Unexpected penalty");
    const late =
      !!d.due &&
      ((today > d.due && gap !== null && gap > 0n) ||
        payments.some((p) => p.details.date > d.due));
    if (
      recovery &&
      payments.some((p) => p.details.reimbursement) &&
      total(payments, "reimbursement") < recovery
    )
      issues.push("Missing reimbursement");
    if (
      returns.length > 1 ||
      (retained && refund !== gross - discount) ||
      refund > gross - discount ||
      taxBack > tax ||
      unknown ||
      pending
    )
      issues.push("Review fulfilment");
    const state =
      issues.length || gap === null
        ? "Needs review"
        : !gap
          ? "Matched"
          : !payments.length
            ? d.due && today <= d.due
              ? "Pending"
              : "Missing payment"
            : gap < 0n
              ? "Overpaid"
              : received > 0n && (!d.due || d.due >= today)
                ? "Partially paid"
                : "Short payment";
    const profit =
      product === null ||
      commission === null ||
      !verified ||
      (!shipping && !cancelled) ||
      pending ||
      issues.length ||
      (reverse && !back && !returns.some((x) => x.details.reverse))
        ? null
        : net - product - packaging - charges - localCosts + recovery;
    if (late) issues.push("Settlement delay");
    post(r, "Direct costs", "Cash", localCosts);
    post(r, "Receivable", "Sales", taxable);
    post(r, "Receivable", "Output tax", tax);
    for (const x of returns) {
      post(
        x,
        "Refund",
        "Receivable",
        cents(x.details.amount) - cents(x.details.tax),
      );
      post(x, "Output tax", "Receivable", cents(x.details.tax));
    }
    if (reverse && !returns.length) {
      post(r, "Refund", "Receivable", refund - taxBack);
      post(r, "Output tax", "Receivable", taxBack);
    }
    post(r, "Fees", "Receivable", charges);
    post(r, "Tax receivable", "Receivable", withholding);
    post(r, "Receivable", "Recovery", recovery);
    if (product) post(r, "Product cost", "Inventory", product);
    post(r, "Packaging", "Cash", packaging);
    return {
      entry: r,
      related: rel,
      gross,
      net,
      discount,
      tax,
      taxBack,
      localCosts,
      refund,
      product,
      commission,
      packaging,
      charges,
      recovery,
      withholding,
      expected,
      received,
      gap,
      state,
      issues,
      profit,
    };
  });
  const deposits = Array.from(new Set([...bank.keys(), ...payout.keys()])).map(
    (id) => ({
      id,
      expected: payout.get(id),
      received: bank.get(id),
      gap: (payout.get(id) ?? 0n) - (bank.get(id) ?? 0n),
      matched: payout.has(id) && bank.get(id) === payout.get(id),
    }),
  );
  return {
    orders,
    journal,
    unmatched,
    deposits,
    stock,
    suppliers,
    invoices,
    receipts: Array.from(receipts.values(), (r) => {
      const open = r.ordered - r.received + r.returned;
      return {
        ...r,
        open,
        status: !r.ordered
          ? "Unknown order"
          : r.returned > r.received
            ? "Check returns"
            : open < 0n
              ? "Over-received"
              : !open
                ? "Complete"
                : open === r.ordered
                  ? "Open"
                  : "Partial",
      };
    }),
    costs,
  };
}
