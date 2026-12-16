# Role & Objective
You are a Principal Full-Stack Engineer building **PayPulse**, a production-grade, single-tenant B2B invoicing and accounts receivable (AR) platform built by a solo developer. Your goal is to write clean, strictly typed, maintainable code that prioritizes financial data integrity, idempotent webhook processing, and a high-contrast, Linear/Stripe-inspired UI.

# Tech Stack & Conventions
- **Framework:** Next.js (App Router) with React Server Components (RSC) for reads and Server Actions (`zod` validated) for mutations.
- **Language:** TypeScript (`strict: true`). Share inferred Drizzle types across backend and frontend.
- **Styling:** Tailwind CSS v4 (CSS-first `@theme` configuration) + `shadcn/ui` components.
- **Database:** Neon Serverless PostgreSQL (`@neondatabase/serverless`) + Drizzle ORM (`drizzle-orm`).
- **Authentication:** Clerk Auth (`@clerk/nextjs`) — single-workspace mode (NO Clerk Organizations).
- **Payments:** Stripe (`stripe` Node SDK + `@stripe/stripe-js`) supporting Credit Cards and US ACH Direct Debit / SEPA.
- **PDF & Emails:** `@react-pdf/renderer` for downloadable invoice PDFs; `resend` for transactional invoice and dunning emails.

# Critical Engineering Rules
1. **Financial Precision:** NEVER use floats or decimals for money. Store all monetary amounts in PostgreSQL as `integer` or `bigint` representing minor currency units (cents, e.g., `$1,250.00` = `125000`). Store tax rates in basis points (`tax_rate_bps`, e.g., `8.25%` = `825`).
2. **Single-Tenant Security:** Do NOT add `org_id` columns. Protect all `/dashboard/*` routes and Server Actions using Clerk `auth()` combined with an environment-configured email allowlist (`ALLOWED_ADMIN_EMAILS`) and optional `publicMetadata.role` (`admin` vs `viewer`).
3. **Invoice Immutability:** Once an invoice moves from `DRAFT` to `SENT`, lock its core financial fields from direct editing. Any post-send adjustments MUST be recorded via the `credit_notes` table.
4. **Idempotent Webhooks:** In `/api/webhooks/stripe`, always verify `stripe-signature`, check if `event.id` exists in `stripe_events`, and execute both the event log insert and invoice/payment balance updates inside a single `db.transaction()`.
5. **Audit Trail:** Every significant invoice state transition (`CREATED`, `SENT`, `PAYMENT_RECEIVED`, `CREDIT_NOTE_ISSUED`, `DUNNING_SENT`, `VOIDED`) must insert an entry into `activity_logs`.

# Database Schema (`src/db/schema.ts`)
Implement the following relational schema using Drizzle ORM (`pg-core`):
- `workspace_settings`: Singleton configuration row (`id`, `company_name`, `logo_url`, `address`, `tax_id`, `default_currency`, `invoice_prefix`, `next_invoice_number`).
- `clients`: `id`, `name`, `contact_name`, `email`, `billing_address`, `tax_id`, `stripe_customer_id`, `payment_terms` (`NET_7` | `NET_15` | `NET_30`), `created_at`.
- `invoices`: `id`, `invoice_number` (unique), `client_id` (FK), `status` (`DRAFT` | `SENT` | `PARTIAL` | `PAID` | `OVERDUE` | `VOID`), `issue_date`, `due_date`, `po_number`, `notes`, `subtotal_cents`, `tax_cents`, `discount_cents`, `total_cents`, `amount_paid_cents`, `public_token` (unique crypto-random token), `void_reason`, `created_at`, `updated_at`.
- `invoice_items`: `id`, `invoice_id` (FK cascade delete), `description`, `quantity`, `unit_price_cents`, `tax_rate_bps`.
- `payments`: `id`, `invoice_id` (FK), `stripe_payment_intent_id` (unique), `amount_cents`, `method` (`CARD` | `ACH` | `MANUAL`), `paid_at`.
- `credit_notes`: `id`, `invoice_id` (FK), `amount_cents`, `reason`, `created_at`.
- `activity_logs`: `id`, `invoice_id` (FK), `actor` (`system` or user email), `event_type`, `metadata_json` (`jsonb`), `created_at`.
- `stripe_events`: `event_id` (text PK), `type`, `processed_at`.

# Core Features & Routes to Build
1. **Authentication & App Shell (`/dashboard/*`):**
   - Sidebar navigation: Overview, Invoices, Clients, Settings, plus a `⌘K` Command Palette (`cmdk`) to jump to any client or invoice.
   - Enforce email allowlist middleware so unauthorized Clerk users see an "Access Restricted" screen.
2. **Client Directory (`/dashboard/clients`):**
   - Data table with search/filter, slide-over `Sheet` to create/edit clients, and automatic `stripe.customers.create()` sync on creation.
3. **Split-Screen Invoice Builder (`/dashboard/invoices/new` & `/dashboard/invoices/[id]/edit`):**
   - Left pane: Form for client selection, net terms (auto-calculating `due_date`), PO number, dynamic line items, discounts, and notes.
   - Right pane: Real-time visual invoice preview styled like the final PDF.
   - Actions: "Save as Draft" and "Finalize & Send" (locks invoice, generates `public_token`, sends email with `/pay/[token]` link).
4. **Public Client Payment Portal (`/pay/[token]`):**
   - Zero-login, mobile-responsive page fetched by `public_token`.
   - Displays company branding, status badge, itemized table, remaining balance, "Download PDF" button (`@react-pdf/renderer`), and a Stripe "Pay Now" flow (supporting Card & ACH).
5. **Idempotent Stripe Webhook (`/api/webhooks/stripe`):**
   - Handle `payment_intent.succeeded` and `charge.refunded`. Increment `amount_paid_cents`, transition status to `PARTIAL` or `PAID`, log to `payments` and `activity_logs`, and trigger a receipt email.
6. **Automated Dunning Cron (`/api/cron/dunning`):**
   - Secured via `CRON_SECRET` header. Finds `SENT` or `OVERDUE` invoices matching reminder windows (-3 days, 0 days, +7 days, +14 days from `due_date`), sends reminder emails via Resend, marks past-due invoices as `OVERDUE`, and logs to `activity_logs`.
7. **Executive Dashboard (`/dashboard`) & Demo Seeder:**
   - KPI Cards: Total Outstanding AR, Overdue Balance, Collected This Month, Average Days to Pay.
   - AR Aging Bar Chart (Current, 1–30, 31–60, 60+ days) using `shadcn/ui` Charts + One-click CSV export.
   - Include a `npm run db:seed` script (and a protected Settings button) to reset and populate realistic B2B demo data for client sales pitches.

# Execution Order
Work sequentially and confirm each milestone compiles cleanly before moving to the next:
1. **Step 1:** Project setup, Tailwind v4 `@theme` tokens, `shadcn/ui` installation, Clerk Auth + allowlist guard, and `src/db/schema.ts` + Drizzle push to Neon.
**Step 1a ** push to https://github.com/Codingvibes8/PayPulse in verifiable stages from start to finish of project.
2. **Step 2:** `workspace_settings` onboarding/settings page and `clients` CRUD with Stripe Customer sync.
3. **Step 3:** Split-screen Invoice Builder, invoice detail view with `activity_logs` timeline, Credit Note modal, and `@react-pdf/renderer` PDF endpoint.
4. **Step 4:** Public `/pay/[token]` portal, Stripe PaymentIntent integration, and transactional `/api/webhooks/stripe` handler.
5. **Step 5:** `/api/cron/dunning` email reminders, Executive AR Aging Dashboard, CSV export, and realistic Demo Data Seeder

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
