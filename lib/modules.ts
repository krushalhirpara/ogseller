export const modules: Record<string, string> = {
  upload: "Upload reports",
  history: "Import history",
  orders: "All orders",
  reconciliation: "Reconciliation",
  bank: "Bank reconciliation",
  claims: "Claims",
  profit: "Profit and loss",
  expenses: "Expenses",
  tax: "GST & withholding",
  ledger: "Business ledger",
  inventory: "Inventory",
  products: "Products",
  purchases: "Purchases",
  suppliers: "Suppliers",
  reports: "Export center",
  subscription: "Subscription",
  support: "Support",
};
export type Batch = {
  id: string;
  source: string;
  marketplace: string;
  kind: string;
  created_at: string;
  rolled_back_at: string | null;
  mapping: Record<string, string>;
  row_count: number;
};
