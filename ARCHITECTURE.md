# Phase 2 architecture
The public routes / and /demo share the original dashboard. The authenticated route uses app/dashboard/workspace.tsx without importing demo fixtures. lib/server.ts verifies the account on protected reads and writes. proxy.ts refreshes cookies. Next server actions use the caller session and PostgreSQL enforces access independently.

## Demo
Next App Router serves the homepage and dashboard. app/dashboard.tsx shares the dashboard between routes. app/data.ts generates deterministic browser-side fixtures and aggregations using whole rupees. app/analytics.tsx provides grouped charts. app/shared.tsx contains brand and theme controls. components/ui/button.tsx follows the shadcn composition pattern using Radix and CVA.

Demo assumptions include one unit per order, synthetic costs, and expenses independent of payouts. Profit is revenue less costs and expenses. Expected cash is revenue less expenses. Pending is expected less received. These illustrative values do not model marketplace contracts or tax rules.

Reference review covered public feature, sample report and tool listings at https://ecommatrics.com/. No marketplace file schema has been verified.

The homepage embeds the public demo route. Confirmed sheets use a transaction per batch. Authenticated views read scoped data from /api/books and compute BigInt amounts with lib/books.ts. See MARKETPLACE_IMPORTS.md for processing bounds.
