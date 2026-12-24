export const channels = ["Meesho", "Myntra", "Amazon", "Flipkart", "AJIO"];
export const roles = ["manager", "accountant", "viewer"];
export const settings = [
  "profile",
  "business",
  "marketplaces",
  "security",
  "preferences",
  "team",
];
export const fields = {
  name: "Business name",
  brand: "Brand name",
  business_type: "Business type",
  owner_name: "Owner name",
  mobile: "Mobile number",
  email: "Email",
  gstin: "GSTIN (optional)",
  address: "Business address",
  state: "State",
  city: "City",
  pin: "PIN code",
};
export type Business = Record<keyof typeof fields, string> & { id: string };
export interface Workspace {
  legacy?: boolean;
  avatar?: string;
  id: string;
  email: string;
  full_name: string;
  mobile: string;
  role: string;
  business: Business;
  companies: Business[];
  markets: string[];
  packaging: string;
  expense_mode: string;
  team: { user_id: string; role: string }[];
  notes: { message: string; read_at: string | null }[];
}
