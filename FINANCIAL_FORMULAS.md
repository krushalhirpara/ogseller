# Accounting assumptions
INR is parsed into integer paise. Division rounds half away from zero. Gross is tax-inclusive before seller discounts. Marketplace-funded discounts are informational and assumed included in gross. Net revenue subtracts seller discounts, output tax and refunds, adding back refunded tax. Cancelled and pending sales do not contribute to gross.

Expected payment uses an explicit expected amount when supplied. Otherwise it starts from gross less discounts and refunds, subtracts marketplace charges, TDS and TCS and adds reimbursements. Actual payout sums signed net Payment amounts, without charging fees again. Outstanding is expected less received. Bank credits match by channel and UTR.

Order contribution is net revenue less product cost, packaging, manufacturing, labour, labels and marketplace charges plus reimbursements. Operating profit subtracts standalone expenses once. Do not duplicate embedded expenses. Product cost uses the order override or latest dated SKU cost multiplied by quantity. Resellable returns release cost. Missing cost or unresolved fees can prevent reporting profit. Rate overrides are user-supplied percentages of taxable sales, not verified marketplace tariffs.

Order analytics include later payments and refunds. The journal uses event dates and excludes reversed batches. Statements are provisional. Validate tax allocations, closing balances and marketplace rules with an accountant before use.

Purchasing events use positive quantities. Purchase orders reserve no stock and create no liability. Invoices increase warehouse units and supplier payables at unit cost plus recorded input tax. Purchase returns reverse units, liability and input tax without changing the historical cost used on subsequent sales. Supplier payments debit payables and credit the bank. Use independent references for each event. Quantities and prices must be reviewed against original invoices.
