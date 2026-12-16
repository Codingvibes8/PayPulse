import "server-only";

import { asc, desc, eq } from "drizzle-orm";
import { db } from "@/db";
import {
  activityLogs,
  clients,
  creditNotes,
  invoiceItems,
  invoices,
  payments,
  workspaceSettings,
} from "@/db/schema";

export async function getInvoiceDetails(invoiceId: string) {
  const [joined] = await db
    .select({
      invoice: invoices,
      client: clients,
      workspace: workspaceSettings,
    })
    .from(invoices)
    .innerJoin(clients, eq(invoices.clientId, clients.id))
    .leftJoin(workspaceSettings, eq(workspaceSettings.id, 1))
    .where(eq(invoices.id, invoiceId))
    .limit(1);

  if (!joined) {
    return null;
  }

  const [items, credits, activity, paymentRows] = await Promise.all([
    db
      .select()
      .from(invoiceItems)
      .where(eq(invoiceItems.invoiceId, invoiceId))
      .orderBy(asc(invoiceItems.position)),
    db
      .select()
      .from(creditNotes)
      .where(eq(creditNotes.invoiceId, invoiceId))
      .orderBy(desc(creditNotes.createdAt)),
    db
      .select()
      .from(activityLogs)
      .where(eq(activityLogs.invoiceId, invoiceId))
      .orderBy(desc(activityLogs.createdAt)),
    db
      .select()
      .from(payments)
      .where(eq(payments.invoiceId, invoiceId))
      .orderBy(desc(payments.paidAt)),
  ]);

  const creditTotalCents = credits.reduce((total, credit) => total + credit.amountCents, 0);

  return {
    ...joined,
    items,
    credits,
    activity,
    payments: paymentRows,
    creditTotalCents,
    balanceDueCents: Math.max(
      0,
      joined.invoice.totalCents - joined.invoice.amountPaidCents - creditTotalCents,
    ),
    creditableCents: Math.max(0, joined.invoice.totalCents - creditTotalCents),
  };
}

export async function getPublicInvoiceDetails(publicToken: string) {
  const [joined] = await db
    .select({
      invoice: invoices,
      client: clients,
      workspace: workspaceSettings,
    })
    .from(invoices)
    .innerJoin(clients, eq(invoices.clientId, clients.id))
    .leftJoin(workspaceSettings, eq(workspaceSettings.id, 1))
    .where(eq(invoices.publicToken, publicToken))
    .limit(1);

  if (!joined || joined.invoice.status === "DRAFT" || joined.invoice.status === "VOID") {
    return null;
  }

  const [items, credits, paymentRows] = await Promise.all([
    db
      .select()
      .from(invoiceItems)
      .where(eq(invoiceItems.invoiceId, joined.invoice.id))
      .orderBy(asc(invoiceItems.position)),
    db
      .select()
      .from(creditNotes)
      .where(eq(creditNotes.invoiceId, joined.invoice.id))
      .orderBy(desc(creditNotes.createdAt)),
    db
      .select()
      .from(payments)
      .where(eq(payments.invoiceId, joined.invoice.id))
      .orderBy(desc(payments.paidAt)),
  ]);
  const creditTotalCents = credits.reduce((total, credit) => total + credit.amountCents, 0);

  return {
    ...joined,
    items,
    credits,
    payments: paymentRows,
    creditTotalCents,
    balanceDueCents: Math.max(
      0,
      joined.invoice.totalCents - joined.invoice.amountPaidCents - creditTotalCents,
    ),
  };
}
