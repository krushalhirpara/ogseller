# Data boundary
See [Supabase setup](SUPABASE.md). Synthetic rows in app/data.ts stay in the demo. The migration in supabase/migrations targets a clean Supabase project and creates eight RLS-protected tables. Business creation is transactional. Audit events record actor, business, operation and timestamps.

Viewers read shared business data. Accountants can also edit expense preferences. Managers additionally edit business details and sales channels. Owners manage non-owner members. Super admin is a separate profiles flag, provisioned only by a trusted database operator. User preferences, profiles and notifications remain personal. Owner transfers and account deletion workflows are deferred.

Before parser verification obtain anonymised originals per marketplace and report version for orders, returns, RTO, exchanges, forward and reverse payouts, fees, ads, reimbursements, tax withholding and adjustments. Preserve headers, sheet names, date formats, signs and consistent identifiers. Include matching orders and settlement statements spanning two months with known control totals. Supply a duplicate and partial payment example. No marketplace column names are inferred.

Additional migrations 002 through 005 add brand and report batches, sandbox subscriptions, tickets, private evidence, access restrictions and plan management. Preserve existing history. The policy suite uses disposable embedded PostgreSQL with minimal Auth and Storage schemas. No hosted migration was applied.

Migration 006 adds a private import_jobs payload, scoped metadata reads, unique pending file keys, and authenticated queue_report and process_report functions. Processing takes a row lock. A failed post rolls back the batch before recording the error. Completed or cancelled jobs discard payloads. Only managers, owners, or the submitting accountant with current membership can process a job.
