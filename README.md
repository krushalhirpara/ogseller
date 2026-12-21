# OgSeller
Your Sales. Your Profits. Your Control.

E-commerce Accounting SaaS (project slug `ogseller`). Use the shared Logo component in the app. Standalone artwork is available in [light](public/ogseller-light.svg) and [dark](public/ogseller-dark.svg) variants. Keep the scalable tab icon in sync with public/bag.svg.

Development build for Indian marketplace sellers. The public demo is synthetic. Real accounts require [Supabase setup](SUPABASE.md).

Use Node 26 and npm. Run `npm ci`, then `npm run dev -- --hostname 127.0.0.1`. Visit http://localhost:3000, /demo, /register or /login. For production compilation run `npm run build` followed by `npm start` on a free port.

Open Analytics in /demo for twelve metrics and a chart selector. Click a metric and an order number for details. The demo clock is fixed at 30 June 2026. The real /dashboard uses separate components, business records and imported financial records.

For imports, run `python -m pip install --target .venv -r worker/requirements.txt`. See DEVELOPMENT_PROGRESS.md and TASKS.md for boundaries and TESTING.md for checks.
