import "server-only";

import { desc, eq, inArray } from "drizzle-orm";
import { db } from "@/db";
import { clients, creditNotes, invoices } from "@/db/schema";
import { calculateBalanceDueCents } from "@/lib/ar-calculations";
import { utcDateString } from "@/lib/utc-date";

export type InvoiceListRow = {
  id: string;
  invoiceNumber: string;
  clientId: string;
  clientName: string;
  clientEmail: string;
  status: string;
  issueDate: string;
  dueDate: string;
  currency: string;
  totalCents: number;
  amountPaidCents: number;
  creditCents: number;
  balanceDueCents: number;
  isDemo: boolean;
  payPath: string | null;
};

export type InvoiceListData = {
  rows: InvoiceListRow[];
  clients: Array<{ id: string; name: string }>;
  today: string;
};

export async function getInvoiceListData(): Promise<InvoiceListData> {
  const invoiceRows = await db
    .select({ invoice: invoices, client: clients })
    .from(invoices)
    .innerJoin(clients, eq(invoices.clientId, clients.id))
    .orderBy(desc(invoices.createdAt))
    .limit(500);

  const invoiceIds = invoiceRows.map(({ invoice }) => invoice.id);
  const credits = invoiceIds.length
    ? await db
        .select({ invoiceId: creditNotes.invoiceId, amountCents: creditNotes.amountCents })
        .from(creditNotes)
        .where(inArray(creditNotes.invoiceId, invoiceIds))
    : [];

  const creditTotals = new Map<string, number>();
  for (const credit of credits) {
    creditTotals.set(
      credit.invoiceId,
      (creditTotals.get(credit.invoiceId) ?? 0) + credit.amountCents,
    );
  }

  const rows: InvoiceListRow[] = invoiceRows.map(({ invoice, client }) => {
    const creditCents = creditTotals.get(invoice.id) ?? 0;
    const balanceDueCents =
      invoice.status === "VOID"
        ? 0
        : Number(
            calculateBalanceDueCents(
              invoice.totalCents,
              invoice.amountPaidCents,
              creditCents,
            ),
          );

    return {
      id: invoice.id,
      invoiceNumber: invoice.invoiceNumber,
      clientId: client.id,
      clientName: client.name,
      clientEmail: client.email,
      status: invoice.status,
      issueDate: invoice.issueDate,
      dueDate: invoice.dueDate,
      currency: invoice.currency,
      totalCents: invoice.totalCents,
      amountPaidCents: invoice.amountPaidCents,
      creditCents,
      balanceDueCents,
      isDemo: invoice.isDemo,
      payPath:
        invoice.publicToken && invoice.status !== "DRAFT"
          ? `/pay/${encodeURIComponent(invoice.publicToken)}`
          : null,
    };
  });

  const clientOptions = Array.from(
    new Map(rows.map((row) => [row.clientId, { id: row.clientId, name: row.clientName }])).values(),
  ).sort((left, right) => left.name.localeCompare(right.name));

  return {
    rows,
    clients: clientOptions,
    today: utcDateString(new Date()),
  };
}
