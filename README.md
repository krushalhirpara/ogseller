# SellerHisab
Phase 2 review build for Indian marketplace sellers. The public demo is synthetic. Real accounts require [Supabase setup](SUPABASE.md).

Use Node 26 and npm. Run `npm ci`, then `npm run dev -- --hostname 127.0.0.1`. Visit http://localhost:3000, /demo, /register or /login. For production compilation run `npm run build` followed by `npm start` on a free port.

Open Analytics in /demo for twelve metrics and a chart selector. Click a metric and an order number for details. The demo clock is fixed at 30 June 2026. The real /dashboard uses separate components, business records and empty financial states.

See TASKS.md for boundaries and TESTING.md for checks.
