import "server-only";

import { and, eq, gte, inArray, lt } from "drizzle-orm";
import { db } from "@/db";
import { activityLogs, clients, creditNotes, invoices, payments, workspaceSettings } from "@/db/schema";
import { utcDateString } from "@/lib/utc-date";
import {
  calculateBalanceDueCents,
  getAgingBucket,
  type ArAgingBucket,
} from "@/lib/ar-calculations";

export type ArCurrencySummary = {
  currency: string;
  outstandingCents: bigint;
  overdueCents: bigint;
  collectedThisMonthCents: bigint;
  aging: Record<ArAgingBucket, bigint>;
};

export type ArInvoiceRow = {
  invoiceId: string;
  invoiceNumber: string;
  clientName: string;
  status: string;
  issueDate: string;
  dueDate: string;
  currency: string;
  totalCents: bigint;
  paidCents: bigint;
  creditsCents: bigint;
  balanceDueCents: bigint;
  daysPastDue: number;
  agingBucket: ArAgingBucket;
  isDemo: boolean;
};

export type ArDashboardData = {
  asOfDate: string;
  currencies: ArCurrencySummary[];
  invoices: ArInvoiceRow[];
  averageDaysToPay: number | null;
};

const activeInvoiceStatuses = ["SENT", "PARTIAL", "OVERDUE"] as const;
const dayMilliseconds = 24 * 60 * 60 * 1000;

function daysBetween(later: string, earlier: string): number {
  return Math.round(
    (Date.parse(`${later}T00:00:00.000Z`) - Date.parse(`${earlier}T00:00:00.000Z`)) /
      dayMilliseconds,
  );
}

function emptyAging(): Record<ArAgingBucket, bigint> {
  return {
    Current: BigInt(0),
    "1–30 days": BigInt(0),
    "31–60 days": BigInt(0),
    "61+ days": BigInt(0),
  };
}

function ensureCurrency(
  currencies: Map<string, ArCurrencySummary>,
  currency: string,
): ArCurrencySummary {
  let summary = currencies.get(currency);

  if (!summary) {
    summary = {
      currency,
      outstandingCents: BigInt(0),
      overdueCents: BigInt(0),
      collectedThisMonthCents: BigInt(0),
      aging: emptyAging(),
    };
    currencies.set(currency, summary);
  }

  return summary;
}

export async function getArDashboardData(now = new Date()): Promise<ArDashboardData> {
  const asOfDate = utcDateString(now);
  const monthStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
  const nextMonthStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 1));
  const [activeRows, settings] = await Promise.all([
    db
      .select({
        invoiceId: invoices.id,
        invoiceNumber: invoices.invoiceNumber,
        clientName: clients.name,
        status: invoices.status,
        issueDate: invoices.issueDate,
        dueDate: invoices.dueDate,
        currency: invoices.currency,
        totalCents: invoices.totalCents,
        paidCents: invoices.amountPaidCents,
        isDemo: invoices.isDemo,
      })
      .from(invoices)
      .innerJoin(clients, eq(clients.id, invoices.clientId))
      .where(inArray(invoices.status, activeInvoiceStatuses)),
    db
      .select({ defaultCurrency: workspaceSettings.defaultCurrency })
      .from(workspaceSettings)
      .where(eq(workspaceSettings.id, 1))
      .limit(1),
  ]);

  const invoiceIds = activeRows.map((row) => row.invoiceId);
  const creditRows = invoiceIds.length
    ? await db
        .select({ invoiceId: creditNotes.invoiceId, amountCents: creditNotes.amountCents })
        .from(creditNotes)
        .where(inArray(creditNotes.invoiceId, invoiceIds))
    : [];
  const creditsByInvoice = new Map<string, bigint>();

  for (const credit of creditRows) {
    creditsByInvoice.set(
      credit.invoiceId,
      (creditsByInvoice.get(credit.invoiceId) ?? BigInt(0)) + BigInt(credit.amountCents),
    );
  }

  const currencies = new Map<string, ArCurrencySummary>();
  const reportInvoices: ArInvoiceRow[] = [];

  for (const row of activeRows) {
    const creditsCents = creditsByInvoice.get(row.invoiceId) ?? BigInt(0);
    const balanceDueCents = calculateBalanceDueCents(
      row.totalCents,
      row.paidCents,
      creditsCents,
    );

    if (balanceDueCents === BigInt(0)) {
      continue;
    }

    const daysPastDue = Math.max(0, daysBetween(asOfDate, row.dueDate));
    const agingBucket = getAgingBucket(daysPastDue);
    const summary = ensureCurrency(currencies, row.currency);
    summary.outstandingCents += balanceDueCents;
    summary.aging[agingBucket] += balanceDueCents;

    if (daysPastDue > 0) {
      summary.overdueCents += balanceDueCents;
    }

    reportInvoices.push({
      ...row,
      totalCents: BigInt(row.totalCents),
      paidCents: BigInt(row.paidCents),
      creditsCents,
      balanceDueCents,
      daysPastDue,
      agingBucket,
    });
  }

  const paymentRows = await db
    .select({ currency: invoices.currency, amountCents: payments.amountCents })
    .from(payments)
    .innerJoin(invoices, eq(invoices.id, payments.invoiceId))
    .where(and(gte(payments.paidAt, monthStart), lt(payments.paidAt, nextMonthStart)));

  for (const payment of paymentRows) {
    ensureCurrency(currencies, payment.currency).collectedThisMonthCents += BigInt(
      payment.amountCents,
    );
  }

  const refundRows = await db
    .select({
      currency: invoices.currency,
      metadata: activityLogs.metadataJson,
    })
    .from(activityLogs)
    .innerJoin(invoices, eq(invoices.id, activityLogs.invoiceId))
    .where(
      and(
        eq(activityLogs.eventType, "PAYMENT_REFUNDED"),
        gte(activityLogs.createdAt, monthStart),
        lt(activityLogs.createdAt, nextMonthStart),
      ),
    );

  for (const refund of refundRows) {
    const refundCents = refund.metadata.refundedCents;
    if (typeof refundCents === "number" && Number.isSafeInteger(refundCents) && refundCents > 0) {
      ensureCurrency(currencies, refund.currency).collectedThisMonthCents -= BigInt(refundCents);
    }
  }

  const paidInvoiceRows = await db
    .select({
      invoiceId: invoices.id,
      issueDate: invoices.issueDate,
      paidAt: payments.paidAt,
    })
    .from(invoices)
    .innerJoin(payments, eq(payments.invoiceId, invoices.id))
    .where(eq(invoices.status, "PAID"));
  const lastPaymentByInvoice = new Map<string, { issueDate: string; paidAt: Date }>();

  for (const row of paidInvoiceRows) {
    const previous = lastPaymentByInvoice.get(row.invoiceId);
    if (!previous || row.paidAt > previous.paidAt) {
      lastPaymentByInvoice.set(row.invoiceId, {
        issueDate: row.issueDate,
        paidAt: row.paidAt,
      });
    }
  }

  let totalDaysToPay = 0;
  for (const { issueDate, paidAt } of lastPaymentByInvoice.values()) {
    totalDaysToPay += Math.max(0, daysBetween(utcDateString(paidAt), issueDate));
  }

  if (currencies.size === 0) {
    ensureCurrency(currencies, settings[0]?.defaultCurrency ?? "USD");
  }

  const averageDaysToPay =
    lastPaymentByInvoice.size > 0 ? totalDaysToPay / lastPaymentByInvoice.size : null;

  return {
    asOfDate,
    currencies: [...currencies.values()].sort((left, right) =>
      left.currency.localeCompare(right.currency),
    ),
    invoices: reportInvoices.sort((left, right) => left.dueDate.localeCompare(right.dueDate)),
    averageDaysToPay,
  };
}
