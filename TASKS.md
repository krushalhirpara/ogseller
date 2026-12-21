# Review checklist
- [x] Phase 1 project, original responsive homepage, dashboard, theme, navigation, demo filters, charts and order detail
- [x] Browser checks and build
- [x] Phase 1 reviewed
- [ ] Additional UI polish including sparklines, toast notifications and dedicated public subpages
- [x] Phase 2 public routes, pricing selection, theme and responsive browser checks
- [x] Anonymous route protection and public demo interactions tested
- [x] Database migration, rollback, onboarding RPC and member isolation tested in embedded PostgreSQL
- [x] Lint, type checking and production build
- [ ] Apply migration in a real Supabase project and verify the Auth and PostgREST integration
- [ ] Verify email delivery, registration, login, Google OAuth, logout, password reset and cookie lifetime
- [ ] Verify authenticated onboarding, team management and six settings screens in browser after refresh
- [ ] Configure public contact, social links and review preview legal copy before launch

[T] Phase 0 inspected main 9dd714d and pending OAuth changes. No existing marketplace samples. Reuse Next SSR and Supabase migrations.
[~] Phase 2 branding, authentication, onboarding
[B] Hosted Supabase publishable key, SMTP and interactive account verification

See DEVELOPMENT_PROGRESS.md for the current Phase 3 through 9 checklist.

[T] Persisted imports, duplicate prevention, role isolation, retries and cancellation tested in disposable PostgreSQL.
[T] Purchase order, invoice and return movements tested on synthetic records.
[I] Streaming CSV export and queue UI require authenticated staging checks.

[T] Recovery and frozen export manifest tested in disposable PostgreSQL through migration 007.
[T] Settlement matching and supplier invoice allocation covered by synthetic tests.
[I] Verify authenticated recovery, invoice and tax screens and downloaded CSV with controlled accounts.
[T] Partial receipts and over-receipts tested. Next cover ledger corrections and unattended recovery. See DEVELOPMENT_PROGRESS.md for remaining work.

[T] OgSeller SVGs, themes, metadata, account and missing-page branding, invoice print views and synthetic workbook and PDF checks.
[B] Verify external Google consent, hosted email templates and signed-in workflows with staging accounts.

[T] Google flow-specific PKCE, callback cookie staging, access checks, login versus signup and duplicate submission handling.
[B] Resolve hosted access schema and configure the Google signup hook per SUPABASE.md. Verify live login, onboarding, refresh and logout with controlled accounts.

[T] Local original workspace compatibility and signup-first access checks passed using fixtures. Verify live Google signup and returning login after onboarding.
