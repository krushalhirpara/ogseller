# Seller connections for OgSeller India

These connections support a read-only view for each business owner and manager. A reporting channel selection does not authorize an account.

## Configure the deployment

1. Apply [migration 012](supabase/migrations/202612240012_connections.sql) followed by [migration 013](supabase/migrations/202612240013_multi_accounts.sql) once on the target Supabase database after testing on a staging copy. It needs the existing businesses table. It creates a server-only credential store. No need to rerun older migrations.
2. In Vercel project settings, set SUPABASE_SECRET_KEY to a server secret from the same Supabase project as NEXT_PUBLIC_SUPABASE_URL. Set SELLER_TOKEN_KEY to a new random 32-byte key encoded as 64 hex characters. Generate it privately with the command below. Store it in a secret manager. Losing or replacing this key requires reconnecting existing accounts. Never expose either key to clients, logs, source control or chat.

```sh
node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"
```

3. Configure either or both providers. Use separate credentials and registered HTTPS origins for staging and production. The production URLs below use the canonical domain in lib/site.ts. Ensure infrastructure redacts OAuth query strings, especially outbound Flipkart token requests. Disable URL capture in tracing and analytics for these requests.
4. Redeploy after adding server variables. Open Dashboard as owner or manager, select the correct business, and start authorization from Connect Amazon or Connect Flipkart. Appstore-initiated installations without a dashboard session are unsupported. Each business can link multiple accounts. Use a distinct label for each store on the same platform. The label is user-provided. It does not establish the identity of the signed-in seller. Check the active marketplace account before granting access. If you tested the earlier single-account prototype, remove its links before upgrading and reconnect after applying 013. Review the business before approving. Disconnect removes the local credential. Revoke access separately in the seller portal.

## Amazon India

Register a public SP-API app for sellers. Obtain appropriate Orders API permissions and approval. Configure the [website authorization workflow](https://developer-docs.amazon/sp-api/docs/website-authorization-workflow).

- Login URI `https://ogseller-6vdd.vercel.app/api/amazon/login`
- Redirect URI `https://ogseller-6vdd.vercel.app/api/amazon/callback`
- Server variables AMAZON_SP_API_APP_ID, AMAZON_LWA_CLIENT_ID, AMAZON_LWA_CLIENT_SECRET
- Set AMAZON_DRAFT=true only for authorized draft tests. Remove it for published apps.

## Flipkart

Register a third-party application with Seller API access following the [authorization guide](https://seller.flipkart.com/api-docs/FMSAPI.html).

- Redirect URI `https://ogseller-6vdd.vercel.app/api/flipkart/callback`
- Server variables FLIPKART_CLIENT_ID and FLIPKART_CLIENT_SECRET

## Acceptance checks

Use approved test sellers. Check consent cancellation, successful connection, details after reload, refresh after token expiration, business switching and disconnect. Verify accountants and viewers cannot access the records. Compare the first page of Amazon India orders created in the previous seven days and Flipkart pre-dispatch shipments against the seller portals. The dashboard refreshes visible activity every five minutes. It does not run background jobs, write to accounting reports or change marketplace records. Meesho, Myntra and AJIO require additional integrations.
