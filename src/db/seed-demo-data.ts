import { randomBytes, randomUUID } from "node:crypto";
import { and, eq, inArray } from "drizzle-orm";
import type { db } from "@/db";
import {
  activityLogs,
  clients,
  creditNotes,
  invoiceItems,
  invoices,
  payments,
  workspaceSettings,
} from "@/db/schema";
import { addUtcDays, utcDateString } from "@/lib/utc-date";
import {
  calculateInvoice,
  type InvoiceLineInput,
} from "@/lib/invoice-calculations";

type Database = typeof db;

const demoClients = [
  {
    id: "00000000-0000-4000-8000-000000000001",
    name: "Apex Manufacturing",
    contactName: "Morgan Chen",
    email: "billing@apexmanufacturing.example",
    billingAddress: "410 Foundry Avenue\nCleveland, OH 44114",
    taxId: "DEMO-TAX-1001",
    paymentTerms: "NET_30" as const,
  },
  {
    id: "00000000-0000-4000-8000-000000000002",
    name: "Northstar Analytics",
    contactName: "Jordan Rivera",
    email: "ap@northstaranalytics.example",
    billingAddress: "88 Market Street, Suite 900\nSan Francisco, CA 94105",
    taxId: "DEMO-TAX-1002",
    paymentTerms: "NET_15" as const,
  },
  {
    id: "00000000-0000-4000-8000-000000000003",
    name: "Brightline Health",
    contactName: "Taylor Brooks",
    email: "finance@brightlinehealth.example",
    billingAddress: "2500 Lakeside Drive\nChicago, IL 60601",
    taxId: "DEMO-TAX-1003",
    paymentTerms: "NET_30" as const,
  },
  {
    id: "00000000-0000-4000-8000-000000000004",
    name: "Cedar & Stone Design",
    contactName: "Alex Patel",
    email: "accounts@cedarstonedesign.example",
    billingAddress: "17 King Street West\nToronto, ON M5H 1A1",
    taxId: "DEMO-TAX-1004",
    paymentTerms: "NET_7" as const,
  },
] as const;

type DemoInvoiceFixture = {
  id: string;
  invoiceNumber: string;
  clientIndex: number;
  status: "SENT" | "PARTIAL" | "PAID" | "OVERDUE";
  dueInDays: number;
  items: InvoiceLineInput[];
  discount: string;
  paidCents: number;
  paidDaysAgo?: number;
  credit?: { id: string; amountCents: number; reason: string };
};

const demoInvoices: DemoInvoiceFixture[] = [
  {
    id: "10000000-0000-4000-8000-000000000001",
    invoiceNumber: "PAYPULSE-DEMO-001",
    clientIndex: 0,
    status: "SENT",
    dueInDays: 17,
    items: [{ description: "ERP implementation consulting", quantity: "40", unitPrice: "185.00", taxRate: "0" }],
    discount: "0",
    paidCents: 0,
  },
  {
    id: "10000000-0000-4000-8000-000000000002",
    invoiceNumber: "PAYPULSE-DEMO-002",
    clientIndex: 1,
    status: "SENT",
    dueInDays: 0,
    items: [{ description: "Annual analytics platform license", quantity: "12", unitPrice: "450.00", taxRate: "8.25" }],
    discount: "0",
    paidCents: 0,
  },
  {
    id: "10000000-0000-4000-8000-000000000003",
    invoiceNumber: "PAYPULSE-DEMO-003",
    clientIndex: 2,
    status: "OVERDUE",
    dueInDays: -12,
    items: [{ description: "Clinical workflow integration", quantity: "64", unitPrice: "150.00", taxRate: "0" }],
    discount: "0",
    paidCents: 240_000,
    paidDaysAgo: 4,
  },
  {
    id: "10000000-0000-4000-8000-000000000004",
    invoiceNumber: "PAYPULSE-DEMO-004",
    clientIndex: 3,
    status: "OVERDUE",
    dueInDays: -42,
    items: [{ description: "Brand system and design delivery", quantity: "3", unitPrice: "3200.00", taxRate: "0" }],
    discount: "0",
    paidCents: 0,
    credit: {
      id: "30000000-0000-4000-8000-000000000001",
      amountCents: 60_000,
      reason: "Courtesy adjustment for a delayed review cycle",
    },
  },
  {
    id: "10000000-0000-4000-8000-000000000005",
    invoiceNumber: "PAYPULSE-DEMO-005",
    clientIndex: 0,
    status: "OVERDUE",
    dueInDays: -78,
    items: [{ description: "Managed operations support", quantity: "50", unitPrice: "260.00", taxRate: "0" }],
    discount: "0",
    paidCents: 0,
  },
  {
    id: "10000000-0000-4000-8000-000000000006",
    invoiceNumber: "PAYPULSE-DEMO-006",
    clientIndex: 1,
    status: "PARTIAL",
    dueInDays: 25,
    items: [{ description: "Data migration and validation", quantity: "5", unitPrice: "2300.00", taxRate: "0" }],
    discount: "0",
    paidCents: 575_000,
    paidDaysAgo: 3,
  },
  {
    id: "10000000-0000-4000-8000-000000000007",
    invoiceNumber: "PAYPULSE-DEMO-007",
    clientIndex: 2,
    status: "PAID",
    dueInDays: -5,
    items: [{ description: "Security assessment and remediation plan", quantity: "10", unitPrice: "500.00", taxRate: "0" }],
    discount: "0",
    paidCents: 500_000,
    paidDaysAgo: 10,
  },
  {
    id: "10000000-0000-4000-8000-000000000008",
    invoiceNumber: "PAYPULSE-DEMO-008",
    clientIndex: 3,
    status: "SENT",
    dueInDays: 3,
    items: [{ description: "Quarterly design retainer", quantity: "80", unitPrice: "125.00", taxRate: "0" }],
    discount: "500.00",
    paidCents: 0,
  },
];

const demoInvoiceIds = demoInvoices.map((invoice) => invoice.id);
const demoClientIds = demoClients.map((client) => client.id);
const paymentFixtures = demoInvoices.flatMap((invoice) =>
  invoice.paidCents > 0
    ? [
        {
          id: `20000000-0000-4000-8000-${invoice.id.slice(-12)}`,
          invoiceId: invoice.id,
          amountCents: invoice.paidCents,
          paidDaysAgo: invoice.paidDaysAgo ?? 4,
        },
      ]
    : [],
);
const paymentIds = paymentFixtures.map((payment) => payment.id);

export async function seedDemoData(database: Database): Promise<void> {
  const today = utcDateString(new Date());

  await database.transaction(async (tx) => {
    const [workspace] = await tx
      .select({ defaultCurrency: workspaceSettings.defaultCurrency })
      .from(workspaceSettings)
      .limit(1);

    if (!workspace) {
      throw new Error("Complete workspace settings before seeding demo data.");
    }

    const invoiceNumberCollisions = await tx
      .select({ id: invoices.id, invoiceNumber: invoices.invoiceNumber })
      .from(invoices)
      .where(inArray(invoices.invoiceNumber, demoInvoices.map((invoice) => invoice.invoiceNumber)));

    if (
      invoiceNumberCollisions.some(
        (invoice) => !demoInvoiceIds.includes(invoice.id),
      )
    ) {
      throw new Error("A demo invoice number is already used by a non-demo invoice.");
    }

    const linkedLiveInvoice = await tx
      .select({ id: invoices.id })
      .from(invoices)
      .where(and(inArray(invoices.clientId, demoClientIds), eq(invoices.isDemo, false)))
      .limit(1);

    if (linkedLiveInvoice.length > 0) {
      throw new Error(
        "A demo client is linked to a regular invoice. Reassign that invoice before resetting demo data.",
      );
    }

    const existingDemoClients = await tx
      .select({ id: clients.id, isDemo: clients.isDemo })
      .from(clients)
      .where(inArray(clients.id, demoClientIds))
      .for("update");

    if (existingDemoClients.some((client) => !client.isDemo)) {
      throw new Error("A demo client ID is already in use by a regular client.");
    }

    const existingDemoInvoices = await tx
      .select({
        id: invoices.id,
        isDemo: invoices.isDemo,
        emailSentAt: invoices.emailSentAt,
        stripePaymentIntentId: invoices.stripePaymentIntentId,
      })
      .from(invoices)
      .where(inArray(invoices.id, demoInvoiceIds))
      .for("update");

    if (
      existingDemoInvoices.some(
        (invoice) =>
          !invoice.isDemo || invoice.emailSentAt !== null || invoice.stripePaymentIntentId !== null,
      )
    ) {
      throw new Error(
        "A demo invoice has been emailed or used for online payment. It was not reset to preserve its history.",
      );
    }

    const existingPayments = await tx
      .select({ id: payments.id, stripePaymentIntentId: payments.stripePaymentIntentId })
      .from(payments)
      .where(inArray(payments.invoiceId, demoInvoiceIds));

    if (
      existingPayments.some(
        (payment) => payment.stripePaymentIntentId !== null || !paymentIds.includes(payment.id),
      )
    ) {
      throw new Error(
        "A demo invoice has a non-seed payment record. It was not reset to preserve its history.",
      );
    }

    await tx.delete(activityLogs).where(inArray(activityLogs.invoiceId, demoInvoiceIds));
    await tx.delete(creditNotes).where(inArray(creditNotes.invoiceId, demoInvoiceIds));
    await tx.delete(payments).where(inArray(payments.invoiceId, demoInvoiceIds));
    await tx.delete(invoiceItems).where(inArray(invoiceItems.invoiceId, demoInvoiceIds));
    await tx.delete(invoices).where(inArray(invoices.id, demoInvoiceIds));

    for (const client of demoClients) {
      await tx
        .insert(clients)
        .values({ ...client, isDemo: true })
        .onConflictDoUpdate({
          target: clients.id,
          set: {
            name: client.name,
            contactName: client.contactName,
            email: client.email,
            billingAddress: client.billingAddress,
            taxId: client.taxId,
            paymentTerms: client.paymentTerms,
            isDemo: true,
          },
        });
    }

    const invoiceRows = demoInvoices.map((fixture) => {
      const calculation = calculateInvoice({
        items: fixture.items,
        discount: fixture.discount,
      });

      if (!calculation.success) {
        throw new Error(`Invalid demo invoice ${fixture.invoiceNumber}: ${calculation.message}`);
      }

      if (
        fixture.paidCents > calculation.totalCents ||
        (fixture.status === "PAID" && fixture.paidCents !== calculation.totalCents)
      ) {
        throw new Error(`Demo payment totals do not reconcile for ${fixture.invoiceNumber}.`);
      }

      const dueDate = addUtcDays(today, fixture.dueInDays);
      const issueDate = addUtcDays(dueDate, -30);

      return {
        fixture,
        calculation,
        dueDate,
        issueDate,
        publicToken: randomBytes(32).toString("base64url"),
      };
    });

    const invoiceInsertRows = invoiceRows.map(
      ({ fixture, calculation, dueDate, issueDate, publicToken }) => ({
        id: fixture.id,
        invoiceNumber: fixture.invoiceNumber,
        clientId: demoClients[fixture.clientIndex].id,
        status: fixture.status,
        issueDate,
        dueDate,
        currency: workspace.defaultCurrency,
        poNumber: `PO-${fixture.invoiceNumber.slice(-3)}`,
        notes: "Demonstration invoice data. No email has been sent.",
        subtotalCents: calculation.subtotalCents,
        taxCents: calculation.taxCents,
        discountCents: calculation.discountCents,
        totalCents: calculation.totalCents,
        amountPaidCents: fixture.paidCents,
        publicToken,
        emailSentAt: null,
        stripePaymentIntentId: null,
        stripePaymentIntentAttempt: 0,
        isDemo: true,
        voidReason: null,
      }),
    );

    await tx.insert(invoices).values(invoiceInsertRows);
    await tx.insert(invoiceItems).values(
      invoiceRows.flatMap(({ fixture, calculation }) =>
        calculation.items.map((item, position) => ({
          invoiceId: fixture.id,
          position,
          description: item.description,
          quantity: item.quantity,
          unitPriceCents: item.unitPriceCents,
          taxRateBps: item.taxRateBps,
        })),
      ),
    );

    if (paymentFixtures.length > 0) {
      await tx.insert(payments).values(
        paymentFixtures.map((payment) => ({
          id: payment.id,
          invoiceId: payment.invoiceId,
          stripePaymentIntentId: null,
          amountCents: payment.amountCents,
          method: "MANUAL" as const,
          paidAt: new Date(`${addUtcDays(today, -payment.paidDaysAgo)}T12:00:00.000Z`),
        })),
      );
    }

    const creditFixtureRows = demoInvoices.flatMap((fixture) =>
      fixture.credit
        ? [
            {
              id: fixture.credit.id,
              invoiceId: fixture.id,
              amountCents: fixture.credit.amountCents,
              reason: fixture.credit.reason,
            },
          ]
        : [],
    );

    if (creditFixtureRows.length > 0) {
      await tx.insert(creditNotes).values(creditFixtureRows);
    }

    const activityRows: Array<typeof activityLogs.$inferInsert> = invoiceRows.flatMap(
      ({ fixture, calculation, dueDate, issueDate }) => {
        const invoiceEvents: Array<typeof activityLogs.$inferInsert> = [
          {
            invoiceId: fixture.id,
            actor: "system",
            eventType: "CREATED" as const,
            metadataJson: {
              invoiceNumber: fixture.invoiceNumber,
              totalCents: calculation.totalCents,
              isDemo: true,
            },
          },
          {
            invoiceId: fixture.id,
            actor: "system",
            eventType: "SENT" as const,
            metadataJson: {
              invoiceNumber: fixture.invoiceNumber,
              issueDate,
              dueDate,
              isDemo: true,
            },
          },
        ];

        if (fixture.paidCents > 0) {
          invoiceEvents.push({
            invoiceId: fixture.id,
            actor: "system",
            eventType: "PAYMENT_RECEIVED" as const,
            metadataJson: {
              amountCents: fixture.paidCents,
              method: "MANUAL",
              isDemo: true,
            },
          });
        }

        if (fixture.credit) {
          invoiceEvents.push({
            invoiceId: fixture.id,
            actor: "system",
            eventType: "CREDIT_NOTE_ISSUED" as const,
            metadataJson: {
              amountCents: fixture.credit.amountCents,
              reason: fixture.credit.reason,
              isDemo: true,
            },
          });
        }

        return invoiceEvents.map((event) => ({ id: randomUUID(), ...event }));
      },
    );

    await tx.insert(activityLogs).values(activityRows);
  });
}
