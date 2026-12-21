# Routes
GET / serves the homepage. /demo accepts the market query Meesho, Myntra, Flipkart or Amazon. Public account routes include /register, /login, /verify-email, /forgot-password and /reset-password. /auth/callback handles optional Google PKCE codes.

Verified users can open /onboarding, /dashboard and /dashboard/settings/{profile,business,marketplaces,security,preferences,team}. The business query selects an accessible UUID. Next.js server actions in lib/auth.ts and lib/save.ts perform mutations.

Future FastAPI adapters can use the PostgREST RPCs create_workspace(info jsonb, channels text[], cost numeric, mode text) returning a UUID and set_markets(b uuid, channels text[]) returning void. Forward the authenticated user JWT and publishable key. Business input names are defined in lib/workspace.ts. Never use a privileged credential for tenant requests.

POST /api/parse accepts a bounded binary file with business and ext parameters. GET /api/books returns scoped active entries and history. POST /api/evidence and GET /api/evidence use ticket IDs. GET /api/health checks the web process only. POST /api/cashfree/webhook requires a signed sandbox event.

GET /api/export?business=<uuid> streams active canonical entries from every marketplace and date in 500-row keyset pages. Requires a current membership and ignores screen filters. The request freezes active batch IDs and counts before streaming. Subsequent imports are excluded and later reversals retain their original lines for this export. Discard interrupted downloads.
