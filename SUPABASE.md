# OgSeller setup

The configured project is https://jwdvsltgeadhrmdxiiig.supabase.co. Check migration history before running SQL. Skip step 1 if the workspace migration is already installed. Apply only pending migrations in supabase/migrations in filename order through 202612210007_recovery.sql in an isolated test project. The current app expects all seven. Use supabase/templates for the email bodies and configure custom SMTP for reliable delivery. Google login needs no additional migration.

1. In SQL Editor, run the complete contents of [202612200001_workspace.sql](supabase/migrations/202612200001_workspace.sql) once as the project database owner. The migration expects Supabase auth.users, auth.uid(), anon and authenticated. Keep seller_private outside the exposed schemas. Ensure the Data API exposes public.
2. In Authentication, enable Email and Confirm email. Set Site URL to http://localhost:3000. In the Confirm signup and Reset Password email templates, include the numeric code using the exact markup below. This UI expects email codes, not link callbacks.

   Confirm signup

   ```html
   <p>Enter this code at {{ .SiteURL }}/verify-email to confirm your OgSeller account.</p>
   <strong>{{ .Token }}</strong>
   ```

   Reset Password

   ```html
   <p>Enter this code at {{ .SiteURL }}/reset-password to set a new password.</p>
   <strong>{{ .Token }}</strong>
   ```

3. Edit .env.local beside package.json. Only copy .env.example if .env.local does not exist. Fill NEXT_PUBLIC_SUPABASE_URL with the project API URL and NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY with the sb_publishable_ key from Settings → API Keys. Leave SITE_URL=http://localhost:3000 without a trailing slash. Never put a service role key, OAuth secret or database password in these fields.
4. Optional Google login requires Google as an enabled Supabase provider. Configure Google's authorised redirect URI with the callback shown by Supabase, set the client ID and secret in the provider console, allow http://localhost:3000/auth/callback in Supabase Redirect URLs, and set GOOGLE_LOGIN=true in .env.local. Use localhost consistently for the OAuth cookie.
5. Restart npm run dev. For production, set the public values before npm run build. Use your HTTPS domain for SITE_URL and update both providers' allowed redirects. Configure SMTP and test delivery using a designated test mailbox. NEXT_PUBLIC_CONTACT_EMAIL and NEXT_PUBLIC_SOCIAL_URL are optional public footer fields.

## Google sign-in

In Google Cloud, authorize https://jwdvsltgeadhrmdxiiig.supabase.co/auth/v1/callback for the web client. In Supabase Authentication → Providers → Google, enable Google and enter the client ID and secret. In Authentication → URL Configuration use http://localhost:3000 as Site URL and allow http://localhost:3000/auth/callback. Keep the same browser origin throughout sign-in. The server creates the PKCE verifier and uses HTTP-only cookies. Google sessions persist until logout or session expiry. The callback reads email and photo from Auth and inserts a profile only if the user ID is new. No Google metadata grants permissions.

Run the development server and open /login or /register. Select a Google account. Verify new accounts land on /onboarding and returning accounts with a complete workspace reach /dashboard. Check profile photo, email and business name, then refresh, log out, revisit /dashboard and sign in again. Confirm the profile and membership are unchanged.

## Test with a configured project

- Register with an email you control, check consent and enter the signup code on /verify-email. Test an expired code and resend. Check that /dashboard takes a new user to /onboarding. Complete all four steps. Refresh and verify business, marketplaces, packaging and expenses.
- Change a setting, reload and verify the saved value. Create another business and switch between them. Check the profile menu, read notifications, logout and confirm /dashboard redirects. Sign in with and without Remember me. Verify the session cookie lifetime in browser storage. Test forgot password, recovery code and new password login.
- In a separate browser profile, register another user. Under onboarding choose Joining an existing team, prepare the profile and share the team ID with the owner. Before adding this user, check business isolation with independent accounts. Add them as viewer, change to accountant and manager, then remove. Verify writes and visibility at each step.
- Run the same checks at 360, 390, 768, 1024, 1440 and 1920 pixels. Do not use real seller reports.

Reference documentation: [Supabase SSR](https://supabase.com/docs/guides/auth/server-side/nextjs), [email templates](https://supabase.com/docs/guides/auth/auth-email-templates), [RLS](https://supabase.com/docs/guides/database/postgres/row-level-security).
