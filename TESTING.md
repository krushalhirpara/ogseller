# Synthetic UI tests
Start the local server on 127.0.0.1:3000. With Edge installed run npm test. Playwright exercises public authentication layouts, theme, anonymous access, pricing and demo workflows at 360, 390, 768, 1024, 1440 and 1920 pixels, plus a 320px demo check. Screenshots go in test-results.

Run npm run lint, npm run typecheck, npm run test:db and npm run build. The database suite uses PGlite with a minimal auth.users table and test identity function. It executes the actual migration and switches PostgreSQL roles. It does not exercise hosted authentication, email or PostgREST. See SUPABASE.md for those checks.

No real report, accounting, security, payment or tenant isolation validation is implied.

Run npm run test:parser and npm run test:finance. Benchmark with node tests/finance.mjs --benchmark. npm test uses localhost:3000 and Edge. Tests exercise synthetic files, public layouts and anonymous redirects. No hosted credential is required for local checks.
