# PayPulse

PayPulse is a single-tenant invoicing and accounts-receivable platform for B2B teams, built with Next.js, Clerk, Neon Postgres, Drizzle ORM, and Tailwind CSS v4.

## Setup

1. Install dependencies with `npm install`.
2. Copy `.env.example` to `.env.local` and set Clerk keys, `ALLOWED_ADMIN_EMAILS` (comma-separated verified email addresses), a Neon `DATABASE_URL`, and a Stripe secret key.
3. Push the schema with `npm run db:push`.
4. Start the app with `npm run dev`.

The dashboard fails closed when the email allowlist is empty. Clerk sign-in is available at `/sign-in`; a signed-in account must use a verified primary email included in `ALLOWED_ADMIN_EMAILS`.

Client creation saves the PayPulse record first, then creates the Stripe customer with an idempotency key derived from the client ID. If Stripe is unavailable, the client remains visible with sync pending; editing and saving it retries the sync. Removing a client does not delete its Stripe customer, and clients with invoices cannot be deleted.

## Database commands

- `npm run db:generate` creates versioned SQL migrations in `drizzle/`.
- `npm run db:push` applies the Drizzle schema directly to the configured Neon database.
- `npm run db:studio` opens Drizzle Studio for the configured database.

Never commit `.env.local` or database credentials. `.env.example` contains placeholders only.

## Project structure

```text
app/
  access-restricted/    Allowlist denial page
  dashboard/            Protected dashboard route and layout
  sign-in/              Clerk sign-in page
  sign-up/              Clerk sign-up page
src/
  db/                   Neon connection and Drizzle schema
  lib/                  Access-control and UI helpers
drizzle.config.ts       Drizzle Kit configuration
proxy.ts                Clerk middleware and dashboard allowlist
```

## Validation

Run `npm run lint`, `npx tsc --noEmit`, and `npm run build` before publishing a milestone. The project uses Next.js's Webpack compiler to avoid requiring optional native Turbopack bindings.
