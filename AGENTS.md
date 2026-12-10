- Experience ticket payments use Stripe Connect direct charges on the restaurant's connected account (restaurant_payment_accounts) with application_fee_amount; payment is confirmed by verify-experience-payment from the success page because connected-account events don't reach the platform webhook.
- Keep the frontend and edge shared experience-fee modules identical and use their calculator for selected-ticket totals; this prevents displayed prices from diverging from checkout.

- Post-login destinations travel as ?redirect validated by getSafeRedirect (src/lib/redirect.ts); external auth returns (Google, email confirmation) always land on /login?redirect=… so the session hydrates on a public page before forwarding.
