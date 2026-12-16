# Stitch Prompt — PayPulse B2B Invoice and Accounts Receivable Platform

Design a complete, production-quality web application for **PayPulse**, a professional B2B invoicing and accounts receivable platform for small businesses.

Create a cohesive, responsive interface that feels like a premium combination of Linear and Stripe: precise, high-contrast, information-dense, fast, trustworthy, and intentionally minimal. Use clean typography, subtle borders, compact spacing, restrained shadows, and purposeful status colors. Avoid gradients, excessive rounding, decorative graphics, marketing-page language, and generic SaaS templates.

## Design System

- **Platform:** Web application, desktop-first with fully responsive mobile layouts
- **Theme:** Light theme with optional dark invoice preview contrast
- **Brand font:** Inter or a similar modern sans-serif
- **Monospace font:** For invoice numbers, dates, and financial values
- **Canvas background:** Warm Neutral Gray (`#F8FAFC`)
- **Sidebar background:** Pure White (`#FFFFFF`)
- **Surface:** Pure White (`#FFFFFF`) for cards and panels
- **Surface secondary:** Light Cool Gray (`#F1F5F9`) for rows and inset areas
- **Border:** Soft Gray (`#E2E8F0`)
- **Text primary:** Near Black (`#111827`)
- **Text secondary:** Slate Gray (`#64748B`)
- **Primary accent:** Electric Indigo (`#4F46E5`) for primary actions and active states
- **Primary hover:** Deep Indigo (`#4338CA`)
- **Success:** Emerald Green (`#059669`)
- **Warning:** Amber (`#D97706`)
- **Danger:** Crimson Red (`#DC2626`)
- **Overdue:** Deep Red (`#B91C1C`)
- **Partial:** Amber Orange (`#F59E0B`)
- **Draft:** Medium Gray (`#64748B`)
- **Paid:** Emerald Green (`#059669`)
- **Sent:** Indigo (`#4F46E5`)
- **Buttons:** 8px radius, 40–44px height, concise labels, clear hover and disabled states
- **Cards:** 10–12px radius, 1px subtle border, almost no shadow
- **Inputs:** 8px radius, 1px border, strong primary-accent focus ring
- **Tables:** Compact rows, subtle dividers, sticky headers, right-aligned financial values
- **Status badges:** 12–16px radius, tinted backgrounds, small dot or icon
- **Iconography:** Thin, consistent line icons for navigation and actions
- **Layout:** 240px desktop sidebar, 20–24px content gutters, 16px default component spacing
- **Motion:** Subtle 150–200ms transitions; no playful or oversized animation
- **Mobile:** Sidebar collapses to bottom or top navigation, tables become cards or horizontally scrollable, and actions remain thumb-friendly

## Global Application Shell

Create a persistent authenticated app shell for all `/dashboard/*` screens.

1. **Sidebar**
   - PayPulse logo and small workspace name
   - Navigation: Overview, Invoices, Clients, Settings
   - Active navigation item using a tinted primary-accent background
   - Bottom section for account avatar, workspace name, and sign-out menu
   - `⌘K` hint next to a search/command button

2. **Top header**
   - Breadcrumb or page title
   - Global search or command palette trigger
   - Primary action appropriate to the page
   - Optional notification icon
   - Account menu

3. **Command palette**
   - Modal dialog opened with `⌘K`
   - Search input
   - Grouped results for Clients and Invoices
   - Show client name/email and invoice number/client/status
   - Keyboard navigation, highlighted result, and Escape behavior

## Screen 1 — Sign-In and Access Restricted

Design both authentication states.

**Sign-in**

- Centered Clerk-style sign-in card
- PayPulse wordmark
- Email field and Continue button
- Trusted, security-conscious copy
- Minimal neutral background

**Access restricted**

- Authenticated user outside the allowed email allowlist
- Clear lock icon
- Heading: “Access restricted”
- Explain that this workspace is available only to authorized administrators
- Sign-out action
- No dashboard data visible

## Screen 2 — Overview Dashboard

Create the primary executive dashboard at `/dashboard`.

**Page structure**

1. **Header**
   - “Overview”
   - Date context such as “Last updated just now”
   - Export CSV button
   - “Create invoice” primary button

2. **KPI row**
   - Total Outstanding AR
   - Overdue Balance
   - Collected This Month
   - Average Days to Pay
   - Large numeric values
   - Small positive or negative comparison context
   - Strong financial typography

3. **AR aging chart**
   - Current
   - 1–30 days
   - 31–60 days
   - 60+ days
   - Horizontal stacked or grouped bar chart
   - Explicit dollar values and clear legend
   - One selected aging segment with a detail tooltip
   - Neutral grid lines and restrained colors

4. **Recent invoices**
   - Invoice
   - Client
   - Status
   - Issued
   - Due
   - Amount
   - Status badges
   - Row hover and overflow menu
   - “View all invoices” link

5. **Recent activity**
   - Sent invoices
   - Received payments
   - Credit notes
   - Dunning emails
   - Actor avatar or system icon
   - Relative timestamps

## Screen 3 — Invoice List

Create a production invoice directory at `/dashboard/invoices`.

Include:

- Heading: “Invoices”
- Primary “Create invoice” button
- Search field
- Filters for status, client, and date range
- Data table with checkbox, invoice number, client, status, issue date, due date, total, amount paid, remaining balance, and overflow menu
- Status tabs or segmented control: All, Draft, Sent, Partial, Paid, Overdue, Void
- Empty state for filtered results
- Selection toolbar when invoices are selected
- Pagination
- Mobile card layout instead of dense table rows

## Screen 4 — Invoice Builder

Create a split-screen invoice editor at `/dashboard/invoices/new` and `/dashboard/invoices/[id]/edit`.

**Desktop layout**

- 58% left editing pane
- 42% right live invoice preview
- Sticky preview header
- The preview should look like a real invoice page, not a generic document card

**Left pane**

- Title: “New invoice” or “Edit invoice”
- Client selector with searchable dropdown
- Billing details preview
- Issue date
- Payment terms: Net 7, Net 15, Net 30
- Automatically calculated due date
- PO number
- Dynamic line-item table:
  - Description
  - Quantity
  - Unit price
  - Tax rate
  - Line total
  - Remove control
  - “Add line item” action
- Discount field
- Notes textarea
- Totals summary
- Save as Draft
- Finalize & Send
- Back or Cancel

**Right live preview**

- Company logo and address
- “INVOICE” label
- Invoice number
- Issue and due dates
- Bill-to client details
- Itemized table
- Subtotal
- Discount
- Tax
- Total
- Amount paid
- Remaining balance
- Notes and payment terms
- Clear visual indication that the document is a draft

**Behavioral states**

- Required-field validation
- Cents-based totals displayed as standard currency
- Locked or read-only state after finalization
- Confirmation dialog before Finalize & Send
- Unsaved or autosaved indicator

## Screen 5 — Invoice Detail

Create `/dashboard/invoices/[id]` with a read-only final invoice document and operational controls.

**Page structure**

1. **Header**
   - Invoice number
   - Status badge
   - Client name
   - Edit if draft
   - Send
   - Download PDF
   - Issue Credit Note
   - More menu
   - Void action in overflow menu

2. **Main document**
   - Professional invoice layout matching the builder preview
   - Bill-to and bill-from details
   - Line items
   - Totals
   - Amount paid
   - Remaining balance
   - Public payment link with copy action

3. **Activity timeline**
   - Created
   - Sent
   - Payment received
   - Credit note issued
   - Dunning sent
   - Voided
   - Timestamp, actor or system label, and metadata

4. **Payments**
   - Card or ACH payment records
   - Payment date
   - Amount
   - Method
   - Stripe reference

## Screen 6 — Credit Note Modal

Create a centered or right-side modal for issuing a post-send credit.

Include:

- Invoice context
- Maximum creditable amount
- Credit amount input
- Reason textarea
- Summary of the updated invoice balance
- Warning that the credit permanently adjusts the issued invoice
- Cancel and Issue Credit Note actions
- Success confirmation state

## Screen 7 — Void Invoice Confirmation

Create a confirmation dialog.

Include:

- Invoice number and client
- Required void reason
- Warning that payment records and activity history remain preserved
- Cancel and Void Invoice danger actions

## Screen 8 — Client Directory

Create `/dashboard/clients`.

Include:

- Heading: “Clients”
- Primary “Add client” button
- Search field
- Data table or responsive cards:
  - Client
  - Contact
  - Email
  - Payment terms
  - Outstanding balance
  - Last invoice
  - Overflow menu
- Right-side sliding Sheet for create and edit
- Form fields:
  - Company name
  - Contact name
  - Email
  - Billing address
  - Tax ID
  - Payment terms
  - Stripe customer sync status
- Save and cancel actions
- Empty state

## Screen 9 — Client Detail

Create a client detail view opened from the client directory.

Include:

- Client identity and contact details
- Outstanding balance
- Payment terms
- Recent invoices
- Create invoice for this client
- Edit client action
- Stripe customer status

## Screen 10 — Settings

Create `/dashboard/settings` for workspace configuration.

Use clearly grouped settings sections:

1. **Company details**
   - Company name
   - Logo upload with preview
   - Address
   - Tax ID
   - Default currency
   - Invoice prefix
   - Next invoice number

2. **Notifications**
   - Invoice sent
   - Payment received
   - Dunning reminder options
   - Resend email status

3. **Demo data**
   - Destructive/reset warning
   - “Reset and seed demo data” button
   - Confirmation dialog
   - Visible success summary

4. **Billing and Stripe**
   - Stripe connection status
   - Test or live mode indicator
   - Supported methods: Card and ACH
   - Never display secrets or API keys

## Screen 11 — Public Payment Portal

Create a polished, zero-login, mobile-responsive invoice payment page at `/pay/[token]`.

**Page structure**

- Branded company header with logo
- Invoice number
- Status badge
- Issue date and due date
- Bill-to details
- Itemized invoice table
- Subtotal, tax, discount, and total
- Amount paid
- Large Remaining Balance value
- Download PDF secondary action
- Pay Now primary action
- Card and ACH payment method tabs
- Stripe payment form area
- Secure payment copy and lock icon
- Supported payment method icons
- Mobile-first layout

Include states for:

- Unpaid
- Partially paid
- Paid confirmation
- Overdue warning
- Invalid or expired public link
- ACH processing
- Payment error
- Payment success receipt

## Screen 12 — Pay Now Checkout

Create an embedded Stripe-style payment flow.

Include:

- Payment method selector:
  - Credit or debit card
  - US bank account / ACH
- Card number, expiry, and CVC form
- Bank account name and account details for ACH
- Fixed remaining balance or editable payment amount
- Total due summary
- “Pay $X.XX” primary action
- Processing spinner
- Secure checkout copy
- Success and failure states

## Screen 13 — Mobile Responsive States

Show:

- Collapsible mobile sidebar or compact bottom navigation
- Mobile top header
- Full-width primary actions
- Stacked KPI cards
- Invoice cards instead of tables
- Large touch targets
- Bottom-sheet editing actions
- Horizontal or stacked line-item treatment for the invoice builder
- Excellent public-invoice readability on narrow screens

## Global UX Requirements

- Use realistic B2B sample data and believable invoice amounts
- Format currency with commas and two decimal places
- Never show raw cents or tax basis points
- Clearly differentiate Draft, Sent, Partial, Paid, Overdue, and Void states
- Keep destructive actions behind confirmation
- Prevent direct editing of finalized invoice financial fields
- Include loading, empty, error, success, and validation states
- Ensure WCAG AA contrast and accessible labels
- Make interactions feel calm and operational, not playful

## Output

Generate a cohesive multi-screen design-system and application prototype.

- Use 1440px desktop frames for dashboard screens
- Use 390px mobile frames for public and responsive states
- Reuse components consistently for navigation, tables, inputs, buttons, dialogs, sheets, badges, charts, and empty states
- Maintain the same sidebar, typography, spacing, color system, component radius, and button hierarchy across dashboard screens
- The public payment portal should use a focused standalone layout while inheriting the PayPulse brand and restrained visual style
