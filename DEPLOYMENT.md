# Local review only
For a configured container use `docker compose --env-file .env.local up --build` after following SUPABASE.md. Only public build arguments are included in the image. Rebuild after changing public variables.
Use npm ci and npm run dev or docker compose up --build. Compose binds only to local port 3000. Stop any existing server on that port first. Run docker compose down to stop. Container deployment has not been verified. Public VPS deployment, TLS, backups and backend services are deferred.

Use deploy/prepare.sh to validate and build without publishing. The optional proxy profile binds loopback 8080. Before public use configure the domain, HTTPS certificate, forwarded protocol and rate limits at the TLS gateway. Set SITE_URL and provider callbacks consistently. Test /api/health and authenticated workflows in staging. Roll back by selecting the last tested image and compatible schema. Never reset a shared database.

Use deploy/backup.sh with an encrypted external BACKUP_DIR and PGSERVICE. Separately export managed Auth identities and private storage objects using approved provider tools. Suggested retention is 14 daily and 8 weekly encrypted copies. Restore to isolated staging first, check object hashes, reconcile counts and run isolation checks before cutover. Neither restore nor container deployment has been exercised.
