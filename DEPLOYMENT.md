# Local review only
For a configured container use `docker compose --env-file .env.local up --build` after following SUPABASE.md. Only public build arguments are included in the image. Rebuild after changing public variables.
Use npm ci and npm run dev or docker compose up --build. Compose binds only to local port 3000. Stop any existing server on that port first. Run docker compose down to stop. Container deployment has not been verified. Public VPS deployment, TLS, backups and backend services are deferred.
