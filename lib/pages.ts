export const pages: Record<string, [string, string, string]> = {
  features: [
    "Seller accounting features",
    "Map columns from your order exports and compare the money due with the credits on your payout statement.",
    "Use the source references to trace a discrepancy, review fees and export a CSV for your accountant.",
  ],
  "how-it-works": [
    "How it works",
    "Set up your business and choose sales channels. Upload a sheet, match its columns and check validation errors.",
    "Import payments separately. OgSeller matches exact identifiers and keeps ambiguous payments for review.",
  ],
  marketplaces: [
    "Marketplace reconciliation",
    "Keep each marketplace’s references and cost history separate. Use the same business selector for all reports.",
    "Choose a channel below for the records to gather. Mapping is manual until genuine reports have been validated.",
  ],
  "meesho-reconciliation": [
    "Meesho reconciliation",
    "Keep sub-order references as text. Compare customer returns with the associated forward and reverse payments.",
    "Gather order, settlement, penalty and compensation files. Review deductions before submitting claims.",
  ],
  "myntra-reconciliation": [
    "Myntra reconciliation",
    "Keep style, SKU and order item identifiers separate. Match prepaid and postpaid transactions to the same sales period.",
    "Use separate source references for adjustments. MDirect formats require sample validation.",
  ],
  "amazon-reconciliation": [
    "Amazon India reconciliation",
    "Start with line-level orders and settlement credits. Keep settlement IDs for grouping and individual transaction IDs for duplicate checks.",
    "Review FBA charges, advertising and reimbursements separately. Never post the same fee as both a cost and an expense.",
  ],
  "flipkart-reconciliation": [
    "Flipkart reconciliation",
    "Use order item IDs to separate multiple SKUs in the same basket. Compare logistics and commission with the terms in your own rate card.",
    "Keep SPF evidence with the claim reference. Claims are never submitted automatically.",
  ],
  "sample-report": [
    "Sample report",
    "Explore synthetic order, revenue and payout data without an account.",
    "Use the demo marketplace selector to narrow the orders. Click a reference to see the underlying calculation.",
  ],
  pricing: [
    "Plans and pricing",
    "Compare plans on the homepage. Business owners can purchase a plan under Subscription when checkout is enabled.",
    "A batch is one confirmed sheet or manual entry. Reversed batches count toward monthly import quotas.",
  ],
  faq: [
    "Frequently asked questions",
    "Can I check a payout without importing my own files? Yes. Explore the synthetic records in the public demo.",
    "Why is profit marked for review? A missing cost, unresolved return or unverified fee prevents a final profit figure.",
  ],
  about: [
    "About OgSeller",
    "OgSeller helps Indian marketplace sellers and their accountants review orders, stock movements and payments in one workspace.",
    "Our approach keeps source references visible and separates accounting profit from cash collected.",
  ],
  contact: [
    "Contact OgSeller",
    "Use Support inside your business workspace for questions about imports and accounts.",
    "Never send passwords, sign-in codes or customer payment information.",
  ],
  help: [
    "Import guide",
    "Use one sheet per report type. Reference is a unique text ID for each row. Use YYYY-MM-DD dates and INR decimals. For orders, enter gross including tax before seller discounts, an explicit cost and confirmed commission and shipping, even when zero.",
    "Map order on payments to the order reference. Payment amount is signed net cash. For refunds enter positive amounts. Cost records are per unit. Use distinct references for every effective date.",
  ],
  blog: [
    "Why payouts and profit differ",
    "A payment can arrive weeks after an order. Its date answers a cash question, while the original sale date helps explain product profitability.",
    "Match the net payment to the expected payout. Subtract the product cost only when calculating profit. Repeating fees already in the net payment would understate earnings.",
  ],
  privacy: [
    "Privacy policy",
    "OgSeller processes account contacts, business details and mapped report data in Supabase. Business members share access to business records.",
    "The report parser reads files transiently. Confirmed rows remain stored for accounting history, including reversed batches. Contact support about access or deletion.",
  ],
  terms: [
    "Terms of use",
    "Use only business records you are authorised to manage. Review mapped values and calculated totals before making decisions.",
    "Do not upload malicious documents or attempt to access another business. The sandbox does not process live payments.",
  ],
  refunds: [
    "Refund policy",
    "Selecting a plan does not charge you. A purchase requires payment at checkout.",
    "A refund policy for live purchases must be approved before launch.",
  ],
  cookies: [
    "Cookie policy",
    "OgSeller uses session cookies to keep your account signed in and a temporary browser verifier during Google sign-in.",
    "Theme preferences use local storage. Clearing site data can end your session and interrupt sign-in.",
  ],
  disclaimer: [
    "Disclaimer",
    "Accounting and tax outputs are for review. Confirm results against source reports and current rules with a qualified professional.",
    "Generic mapping and label controls have not been validated for every marketplace format.",
  ],
};
