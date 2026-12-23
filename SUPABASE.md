# OgSeller authentication

## Production

The application origin is https://ogseller-6vdd.vercel.app. The deployed login page tested before this patch directed Google users to a different host, ogseller.vercel.app. The browser must start and finish on the same origin for the HTTP-only PKCE cookies to reach the callback. Vercel production uses the canonical origin in lib/site.ts even if an old alias remains in SITE_URL. Correct the environment as well.

| Vercel Production variable | Value |
| --- | --- |
| NEXT_PUBLIC_SUPABASE_URL | https://jwdvsltgeadhrmdxiiig.supabase.co |
| NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY | The matching project publishable key from Supabase API Keys |
| SITE_URL | https://ogseller-6vdd.vercel.app |
| GOOGLE_LOGIN | true |
| AUTH_OTP_LENGTH | Match the provider's digit count. Blank accepts 6?10 digits |
| AUTH_RESEND_SECONDS | Match the minimum resend interval in seconds. Default 60 |

Set public values before building. Keep system environment variables including VERCEL_ENV enabled. Apply changes in a separately authorized deployment. Keep secrets and local environment files out of source control. The optional Google hook below needs additional settings.

Compare the hosted migration history with supabase/migrations. Test pending migrations in order on a staging copy first. The [access migration](supabase/migrations/202612230010_auth_access.sql) needs the workspace and import job schemas through 007. It checks email confirmation, bans and suspension inside the database. Migration 008 adds an optional Google signup hook. Migration 009 is separate Razorpay work. Never reapply an installed migration or expose seller_private through the Data API.

### Supabase and Google

1. Under Authentication enable signup, Email and Confirm email. Set Site URL to https://ogseller-6vdd.vercel.app and allow the exact redirect https://ogseller-6vdd.vercel.app/auth/callback.
2. Enable Google in Supabase. Store the Google web client ID and secret in that provider configuration. In Google Cloud authorize https://jwdvsltgeadhrmdxiiig.supabase.co/auth/v1/callback as the redirect URI. Use the application origin for any authorized JavaScript origin.
3. For local development set SITE_URL=http://localhost:3000 in .env.local, open that same host and use a development project with http://localhost:3000/auth/callback allowed. Keep production settings separate.
4. In Authentication email templates, paste [confirmation.html](supabase/templates/confirmation.html) into Confirm signup and [recovery.html](supabase/templates/recovery.html) into Reset password. Suggested subjects are ?Verify your OgSeller email? and ?Reset your OgSeller password?. Both use {{ .Token }}. The form expects digits. Supabase verifies signup with type email and reset with type recovery. Resends use signup or resetPasswordForEmail respectively.
5. Record the configured email OTP length, expiration and rate limits. A suggested starting point is eight digits, ten minutes and a 60-second resend interval if supported. Supabase enforces expiration and throttling. The browser countdown is a convenience. Never log codes, credentials, session cookies or full callback URLs.

### SMTP and delivery investigation

Enable custom SMTP in Supabase Authentication for production. Enter the provider's SMTP hostname, port and encryption mode (typically 587 with STARTTLS or 465 with TLS), SMTP username and SMTP password. Set the sender name to OgSeller and choose a verified sender mailbox. Publish the provider's SPF and DKIM records and check DMARC alignment. Store SMTP credentials only in Supabase. Check the provider's sandbox restrictions, quotas and suppression list, and review Supabase Auth rate limits. The built-in service restricts recipients and is unsuitable for general customer signups.

Use a designated test mailbox. Correlate the UTC time of a single fresh registration with the Auth signup log, the SMTP message ID, delivery or bounce event and mailbox receipt. Check spam and filters. Repeat after the cooldown for resend and separately for recovery. An accepted API request alone does not demonstrate inbox delivery. Duplicate registrations can return an obfuscated user without sending mail. The app keeps that response neutral. Verify the newest code, try a wrong and expired code, then test login and logout. Keep provider event data private.

See [custom SMTP](https://supabase.com/docs/guides/auth/auth-smtp), [email templates](https://supabase.com/docs/guides/auth/auth-email-templates), [signup](https://supabase.com/docs/reference/javascript/auth-signup) and [OTP verification](https://supabase.com/docs/reference/javascript/auth-verifyotp).

## Local tests

Run npm run lint, npm run typecheck, npm run test:db and npm run build. Run node tests/email-auth.mjs with port 3217 free and Edge installed for a local simulated email flow. With the app running on localhost:3000, run npx playwright test tests/access.spec.ts tests/oauth.spec.ts tests/oauth-flow.spec.ts. The local test fixtures cannot establish live inbox delivery or provider acceptance.

## Test with a configured project

- Register with an email you control, check consent and enter the signup code on /verify-email. Test an expired code and resend. Check that /dashboard takes a new user to /onboarding. Complete all four steps. Refresh and verify business, marketplaces, packaging and expenses.
- Change a setting, reload and verify the saved value. Create another business and switch between them. Check the profile menu, read notifications, logout and confirm /dashboard redirects. Sign in with and without Remember me. Verify the session cookie lifetime in browser storage. Test forgot password, recovery code and new password login.
- In a separate browser profile, register another user. Under onboarding choose Joining an existing team, prepare the profile and share the team ID with the owner. Before adding this user, check business isolation with independent accounts. Add them as viewer, change to accountant and manager, then remove. Verify writes and visibility at each step.
- Run the same checks at 360, 390, 768, 1024, 1440 and 1920 pixels. Do not use real seller reports.

Reference documentation: [Supabase SSR](https://supabase.com/docs/guides/auth/server-side/nextjs), [email templates](https://supabase.com/docs/guides/auth/auth-email-templates), [RLS](https://supabase.com/docs/guides/database/postgres/row-level-security).

## Strict Google registration

Use the same origin for the browser and SITE_URL. Start the server in an environment that can reach the project over HTTPS. An exchange status of zero indicates a transport failure. Review only the sanitized stage, status and error identifier. Never copy callback URLs or authentication cookies into support tickets.

Google login without an OgSeller profile returns to registration. Google signup creates a profile after verified identity checks. Existing incomplete profiles resume onboarding. Dashboard access requires completed membership or an authorized administrator. Supabase can provision an Auth identity before it sends the browser to the callback. To prevent creation without a prior signup request, review migration 008 in staging and configure the Supabase Before User Created hook to call public.check_google_signup. Coordinate enabling GOOGLE_SIGNUP_HOOK=true and the server-only SUPABASE_SECRET_KEY with hook activation. Never use a public variable for that secret. The registration form asks for the Google email in this mode. The server authorizes that address for ten minutes. The hook consumes the single-use authorization when creating the identity. This guard is per address, not per browser. It does not grant any workspace permissions. If there is already a hook, integrate its existing checks before enabling this one.

Production requires the access RPC and suspended field from migration 005. Compare hosted migration history against the SQL files before applying pending changes. Do not rerun existing migrations. Test with separate registered, unregistered and suspended accounts.

## Local workspace compatibility

On http://localhost:3000 only, a missing access_enabled RPC (404 PGRST202) triggers zero-row schema checks. The original workspace mode requires a readable base profiles schema and explicit missing-column errors for both profiles.suspended and businesses.brand. Supabase Auth bans and the server-managed app_metadata.suspended flag are enforced. Never use user_metadata for suspension. Newer databases continue to use access_enabled. Other failures deny access.

Original workspace mode uses create_workspace, requires a mobile number and completed membership before dashboard access and supports business settings. Sales data, subscriptions and recovery jobs require later migrations. The local compatibility path does not install database suspension policies. Review pending migrations before production.
