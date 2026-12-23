# Razorpay plan checkout

Apply supabase/migrations/202612230009_razorpay.sql after the earlier migrations. Set RAZORPAY_KEY_ID, RAZORPAY_KEY_SECRET and SUPABASE_SECRET_KEY in the server environment and restart. Use the matching Supabase project. Only live Razorpay IDs enable this checkout. Disable Cashfree sandbox on production. Never commit credentials.

Configure automatic capture and the order.paid webhook at /api/razorpay/webhook on the HTTPS site. Set RAZORPAY_WEBHOOK_SECRET to the separate webhook signing secret. Without the webhook, owners can verify pending orders in Dashboard ? Subscription if the browser closes during payment.

Payments are one-time. The server checks the order, INR amount and paid status before activation. Repeat confirmations do not extend the subscription twice. Switching plans starts a new term. Refunds are not synchronized.

# Cashfree sandbox
Disabled by default. Configure the server-only sandbox variables in .env.example only in a dedicated test environment using .env.local. Do not commit the values. The webhook route is /api/cashfree/webhook. Signature verification covers timestamp plus raw payload. An independent order lookup checks identifier, INR, price and paid state before atomic activation. A repeat cannot activate twice. Live checkout, recurring payments and refund synchronization are not enabled.
See [Cashfree orders](https://www.cashfree.com/docs/api-reference/payments/latest/orders/create-order) and [signature verification](https://www.cashfree.com/docs/payments/online/webhooks/signature-verification).
