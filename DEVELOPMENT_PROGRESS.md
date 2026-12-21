# OgSeller development checkpoint
[~] Phase 9 review. Local changes span app, lib, tests, worker, deploy, supabase, dependencies and documentation. See git diff --stat 0de846d HEAD for file details.
[T] Phase 0 OgSeller branding, SVG, metadata and public demo.
[I] Phase 2 Auth, account settings and business onboarding. Local PKCE and anonymous route tests passed.
[B] Supabase publishable key missing. Hosted migrations, Google completion, SMTP and authenticated screens unverified.
[T] Phase 3 Python parsing and database batch import, rollback and duplicate checks tested independently.
[B] Native channel formats and label verification require genuine anonymized samples.
[T] Phases 4 and 5 synthetic calculations, reconciliation, returns and provisional journal. Engine-only benchmark on 1k/10k/50k/100k orders took 45/225/1088/1990 ms in the initial synthetic run. No end-to-end scale claim.
[I] Phase 6 stock movements, suppliers, purchases and historical costs. Full purchasing workflow pending.
[T] Phase 7 database policies, suspension, assignment, private evidence isolation and repeat payment rejection in embedded Postgres. Admin and checkout UI need authenticated review.
[B] Cashfree sandbox credentials and webhook delivery. No live payments enabled.
[T] Phase 8 all 40 utilities exercised with synthetic inputs. Verify actual exported content and invoice and label layouts separately.
[T] Phase 9 lint, type checking, production build, four Python tests, financial expectations, local SQL and 25 Playwright tests in latest run.
[I] Docker, Nginx, health check and backup preparation. Docker and restore drill unverified.
[ ] Next: check hosted migration history against 001 through 007, then test signup, imports, rollback and permissions with two controlled accounts in staging. Continue automatic recovery of interrupted jobs, full ledger reversals, fee and tax verification, advanced inventory, plan limits, recurring payments, refund status, security review and recovery testing.
## Continuation from 0de846d
[T] Database migration 202612210006_jobs.sql applied only to disposable PostgreSQL. Tests cover successful retry after duplicate reversal, failed retries, cancellation, payload denial, idempotent posting and denied cross-business access.
[I] app/dashboard/jobs.tsx, operations.tsx, imports.tsx and lib/report-actions.ts queue confirmed rows and offer recovery. app/api/export/route.ts streams formula-escaped CSV. Live verification pending.
[T] lib/books.ts and tests/finance.mjs now separate purchase orders, stock receipts and returns. 42 expected results plus rejection tests.
[ ] Next independent work: add a background recovery scheduler with least privilege, and snapshot large exports. Then complete advanced purchasing, bank allocation and accounting corrections.
No production deployment or hosted database changes.

## Recovery, reconciliation and purchasing
[T] Phase 3 migration 007 passed disposable PostgreSQL checks for queued work and export membership across rollback. No hosted changes. Recovery requires a visible authenticated dashboard. Failed jobs still need manual review.
[T] Phases 4 to 6 passed 54 financial expectations plus rejection cases. Missing payment UTRs use unique marketplace settlement mappings. Ambiguous settlements remain separate. Supplier invoices group by marketplace, supplier and explicit invoice. Unallocated lines remain separate. Purchase commitments are excluded from input tax and returns reduce it.
[I] Phase 8 CSV exports freeze batch IDs and counts and abort incomplete reads. Test actual downloads under concurrent reversal with staging accounts.
[B] Phase 2 and 7 hosted authentication, SMTP and Cashfree sandbox checks still require configuration. Native parser and label checks need anonymized source reports.
[ ] Next independent work includes unattended recovery, ledger correction entries, subscription limits and restore drills. Check hosted migration history before staging tests.

[T] Phase 6 purchaseOrder links partial receipts by marketplace, supplier, warehouse, SKU and original line reference. Returns reopen quantities. Unknown orders and excess deliveries are flagged.
[T] Phase 9 lint, TypeScript, finance and production build passed after receipt integration. Parser and database suites passed. 25 Playwright checks passed on public, demo and protected routes. Authenticated purchasing screens still need staging verification. Local health returned 200.

## OgSeller identity and Phase 8 and 9 verification
[T] Permanent brand OgSeller, slug ogseller, E-commerce Accounting SaaS. Your Sales. Your Profits. Your Control.
[T] Shared bag and analytics icon, light and dark SVGs, SEO metadata, loading and error screens, email template copies, invoice print views and report exports updated. No previous brand references found in project source.
[T] Lint, type checking, production build, parser, disposable database and 54 finance expectations passed. All 26 browser checks passed. The four identity and tools checks passed again with invoice print styling, PDF creator and Excel sheet name and cell verification.
[B] Hosted Google consent branding, email delivery, authenticated seller and admin views and real marketplace output require staging access and anonymized samples. No database, migration, API or OAuth configuration changes in this checkpoint.

## Google authentication investigation
[T] Local configuration now contains the expected URL, a working publishable key, Google enabled and localhost origin. This supersedes earlier missing-key notes. The original dev process received no HTTP response during a controlled exchange. After restart with outbound access, the same synthetic invalid-code test returned the expected Supabase flow_state_not_found. The original user's exchange had no detailed logging.
[T] Lint, TypeScript, build, disposable SQL and 15 OAuth and account checks passed. Browser tests cover duplicate form submissions, cancellations and protected routes. Real SSR exchange logic, registration decisions, cookie restoration, sign-out and replay were tested using a simulated Auth and PostgREST service.
[B] Hosted zero-row probe returned 42703 for profiles.suspended. Anonymous access_enabled check returned PGRST202. Verify hosted migration history including 005 before signing in. Optional migration 008 and Before User Created hook remain local. No live account login verified or remote migrations run.

## Signup-first access
The real Google callback reached the access check and logged PGRST202. The hosted original workspace lacks businesses.brand, profiles.suspended and seller_entries. Added local original-schema support with verified Auth checks, existing RLS and the original workspace RPC. Google login for incomplete accounts returns to registration without issuing dashboard cookies. Email login for incomplete accounts signs out and offers registration continuation.
[T] Original schema workspace creation and isolation, upgraded schema tests, lint, TypeScript, build and 15 browser/auth checks passed. Auth responses in the success-path tests are simulated.
[B] Confirm a real Google signup, completed onboarding and repeat login. Hosted migration and signup hook activation remain pending.
