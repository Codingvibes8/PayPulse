import {
  bigint,
  boolean,
  check,
  date,
  index,
  integer,
  jsonb,
  numeric,
  pgEnum,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";

export const paymentTermsEnum = pgEnum("payment_terms", ["NET_7", "NET_15", "NET_30"]);
export const invoiceStatusEnum = pgEnum("invoice_status", [
  "DRAFT",
  "SENT",
  "PARTIAL",
  "PAID",
  "OVERDUE",
  "VOID",
]);
export const paymentMethodEnum = pgEnum("payment_method", ["CARD", "ACH", "MANUAL"]);
export const stripeSyncStatusEnum = pgEnum("stripe_sync_status", ["PENDING", "SYNCED"]);
export const activityEventTypeEnum = pgEnum("activity_event_type", [
  "CREATED",
  "SENT",
  "PAYMENT_RECEIVED",
  "PAYMENT_REFUNDED",
  "CREDIT_NOTE_ISSUED",
  "DUNNING_SENT",
  "VOIDED",
]);

export const workspaceSettings = pgTable(
  "workspace_settings",
  {
    id: integer("id").primaryKey().default(1),
    companyName: text("company_name").notNull(),
    logoUrl: text("logo_url"),
    address: text("address"),
    taxId: text("tax_id"),
    defaultCurrency: text("default_currency").notNull().default("USD"),
    invoicePrefix: text("invoice_prefix").notNull().default("INV"),
    nextInvoiceNumber: integer("next_invoice_number").notNull().default(1),
  },
  (table) => [check("workspace_settings_singleton_id", sql`${table.id} = 1`)],
);

export const clients = pgTable(
  "clients",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    name: text("name").notNull(),
    contactName: text("contact_name"),
    email: text("email").notNull(),
    billingAddress: text("billing_address"),
    taxId: text("tax_id"),
    stripeCustomerId: text("stripe_customer_id"),
    stripeSyncStatus: stripeSyncStatusEnum("stripe_sync_status").notNull().default("PENDING"),
    isDemo: boolean("is_demo").notNull().default(false),
    paymentTerms: paymentTermsEnum("payment_terms").notNull().default("NET_30"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex("clients_stripe_customer_id_unique").on(table.stripeCustomerId),
    index("clients_name_idx").on(table.name),
  ],
);

export const invoices = pgTable(
  "invoices",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    invoiceNumber: text("invoice_number").notNull(),
    clientId: uuid("client_id")
      .notNull()
      .references(() => clients.id, { onDelete: "restrict" }),
    status: invoiceStatusEnum("status").notNull().default("DRAFT"),
    issueDate: date("issue_date").notNull(),
    dueDate: date("due_date").notNull(),
    currency: text("currency").notNull().default("USD"),
    poNumber: text("po_number"),
    notes: text("notes"),
    subtotalCents: bigint("subtotal_cents", { mode: "number" }).notNull().default(0),
    taxCents: bigint("tax_cents", { mode: "number" }).notNull().default(0),
    discountCents: bigint("discount_cents", { mode: "number" }).notNull().default(0),
    totalCents: bigint("total_cents", { mode: "number" }).notNull().default(0),
    amountPaidCents: bigint("amount_paid_cents", { mode: "number" }).notNull().default(0),
    publicToken: text("public_token"),
    emailSentAt: timestamp("email_sent_at", { withTimezone: true }),
    stripePaymentIntentId: text("stripe_payment_intent_id"),
    stripePaymentIntentAttempt: integer("stripe_payment_intent_attempt").notNull().default(0),
    isDemo: boolean("is_demo").notNull().default(false),
    voidReason: text("void_reason"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex("invoices_invoice_number_unique").on(table.invoiceNumber),
    uniqueIndex("invoices_public_token_unique").on(table.publicToken),
    uniqueIndex("invoices_stripe_payment_intent_id_unique").on(table.stripePaymentIntentId),
    index("invoices_client_id_idx").on(table.clientId),
    index("invoices_status_due_date_idx").on(table.status, table.dueDate),
    check("invoices_subtotal_nonnegative", sql`${table.subtotalCents} >= 0`),
    check("invoices_tax_nonnegative", sql`${table.taxCents} >= 0`),
    check("invoices_discount_nonnegative", sql`${table.discountCents} >= 0`),
    check("invoices_total_nonnegative", sql`${table.totalCents} >= 0`),
    check("invoices_amount_paid_nonnegative", sql`${table.amountPaidCents} >= 0`),
    check("invoices_stripe_payment_intent_attempt_nonnegative", sql`${table.stripePaymentIntentAttempt} >= 0`),
  ],
);

export const invoiceItems = pgTable(
  "invoice_items",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    invoiceId: uuid("invoice_id")
      .notNull()
      .references(() => invoices.id, { onDelete: "cascade" }),
    position: integer("position").notNull().default(0),
    description: text("description").notNull(),
    quantity: numeric("quantity", { precision: 12, scale: 3, mode: "string" }).notNull(),
    unitPriceCents: bigint("unit_price_cents", { mode: "number" }).notNull(),
    taxRateBps: integer("tax_rate_bps").notNull().default(0),
  },
  (table) => [
    index("invoice_items_invoice_id_position_idx").on(table.invoiceId, table.position),
    check("invoice_items_position_nonnegative", sql`${table.position} >= 0`),
    check("invoice_items_quantity_positive", sql`${table.quantity} > 0`),
    check("invoice_items_unit_price_nonnegative", sql`${table.unitPriceCents} >= 0`),
    check("invoice_items_tax_rate_nonnegative", sql`${table.taxRateBps} >= 0`),
  ],
);

export const payments = pgTable(
  "payments",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    invoiceId: uuid("invoice_id")
      .notNull()
      .references(() => invoices.id, { onDelete: "restrict" }),
    stripePaymentIntentId: text("stripe_payment_intent_id"),
    amountCents: bigint("amount_cents", { mode: "number" }).notNull(),
    refundedCents: bigint("refunded_cents", { mode: "number" }).notNull().default(0),
    method: paymentMethodEnum("method").notNull(),
    paidAt: timestamp("paid_at", { withTimezone: true }).notNull().defaultNow(),
    receiptEmailSentAt: timestamp("receipt_email_sent_at", { withTimezone: true }),
  },
  (table) => [
    uniqueIndex("payments_stripe_payment_intent_id_unique").on(table.stripePaymentIntentId),
    index("payments_invoice_id_idx").on(table.invoiceId),
    check("payments_amount_positive", sql`${table.amountCents} > 0`),
    check("payments_refunded_nonnegative", sql`${table.refundedCents} >= 0`),
    check("payments_refunded_lte_amount", sql`${table.refundedCents} <= ${table.amountCents}`),
  ],
);

export const creditNotes = pgTable(
  "credit_notes",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    invoiceId: uuid("invoice_id")
      .notNull()
      .references(() => invoices.id, { onDelete: "restrict" }),
    amountCents: bigint("amount_cents", { mode: "number" }).notNull(),
    reason: text("reason").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("credit_notes_invoice_id_idx").on(table.invoiceId),
    check("credit_notes_amount_positive", sql`${table.amountCents} > 0`),
  ],
);

export const activityLogs = pgTable(
  "activity_logs",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    invoiceId: uuid("invoice_id")
      .notNull()
      .references(() => invoices.id, { onDelete: "restrict" }),
    actor: text("actor").notNull(),
    eventType: activityEventTypeEnum("event_type").notNull(),
    metadataJson: jsonb("metadata_json").$type<Record<string, unknown>>().notNull().default({}),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("activity_logs_invoice_id_created_at_idx").on(table.invoiceId, table.createdAt),
  ],
);

export const stripeEvents = pgTable("stripe_events", {
  eventId: text("event_id").primaryKey(),
  type: text("type").notNull(),
  processedAt: timestamp("processed_at", { withTimezone: true }).notNull().defaultNow(),
});

export type Client = typeof clients.$inferSelect;
export type NewClient = typeof clients.$inferInsert;
export type Invoice = typeof invoices.$inferSelect;
export type InvoiceItem = typeof invoiceItems.$inferSelect;
export type CreditNote = typeof creditNotes.$inferSelect;
export type ActivityLog = typeof activityLogs.$inferSelect;
export type WorkspaceSettings = typeof workspaceSettings.$inferSelect;
export type NewWorkspaceSettings = typeof workspaceSettings.$inferInsert;
