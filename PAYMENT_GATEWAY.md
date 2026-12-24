# Prepaid recharges

1. Test [migration 014](supabase/migrations/202612240014_credits.sql) on a copy of the OgSeller database before applying it once in Supabase. It uses the existing platform tables, seller entries and access policies. It does not require the old subscription checkout migration 009.
2. Configure server-only RAZORPAY_KEY_ID, RAZORPAY_KEY_SECRET, SUPABASE_SECRET_KEY (sb_secret_ for the same project) and RAZORPAY_WEBHOOK_SECRET in Vercel Production. Redeploy. Keep Cashfree disabled in production.
3. In Razorpay Live configure automatic capture and subscribe to order.paid at https://ogseller-6vdd.vercel.app/api/razorpay/webhook using the same dedicated webhook secret. Do not use the API key secret as the webhook secret.
4. Check /plan and Dashboard > Recharge as an owner. Compare the displayed total, including 18% GST, with the gateway amount. Use Verify for an interrupted payment before starting another checkout. Confirm that retrying the event leaves the balance unchanged. A live checkout takes real money.

Prices and credits are fixed in lib/recharge.ts and checked in SQL. One imported non-cancelled Order reference costs one credit after a business first recharges. Reversing a batch restores charged credits. Existing businesses keep prior import limits until their first recharge. Read-only API views incur no charges. Credits have no expiry. Refunds and tax invoices are not automated. Verify tax treatment and merchant limits before launch.

# Cashfree sandbox
Disabled by default. Configure the server-only sandbox variables in .env.example only in a dedicated test environment using .env.local. Do not commit the values. The webhook route is /api/cashfree/webhook. Signature verification covers timestamp plus raw payload. An independent order lookup checks identifier, INR, price and paid state before atomic activation. A repeat cannot activate twice. Live checkout, recurring payments and refund synchronization are not enabled.
See [Cashfree orders](https://www.cashfree.com/docs/api-reference/payments/latest/orders/create-order) and [signature verification](https://www.cashfree.com/docs/payments/online/webhooks/signature-verification).
