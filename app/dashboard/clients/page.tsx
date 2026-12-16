import { and, asc, desc, eq, ilike, inArray, or } from "drizzle-orm";
import { db } from "@/db";
import {
  clients,
  creditNotes,
  invoices,
  paymentTermsEnum,
  workspaceSettings,
} from "@/db/schema";
import { formatCurrency, isSupportedCurrency } from "@/lib/invoice-calculations";
import {
  ClientDirectory,
  type DirectoryClient,
  type DirectoryInvoice,
} from "./client-directory";

type ClientsPageProps = {
  searchParams: Promise<{
    q?: string | string[];
    terms?: string | string[];
    client?: string | string[];
  }>;
};

const OPEN_INVOICE_STATUSES = new Set(["SENT", "PARTIAL", "OVERDUE"]);

function displayDate(value: string | Date): string {
  const date = value instanceof Date ? value : new Date(`${value}T00:00:00.000Z`);
  if (Number.isNaN(date.valueOf())) {
    return "—";
  }
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "2-digit",
    year: "numeric",
    timeZone: "UTC",
  }).format(date);
}

export default async function ClientsPage({ searchParams }: ClientsPageProps) {
  const params = await searchParams;
  const rawQuery = Array.isArray(params.q) ? params.q[0] : params.q;
  const rawPaymentTerm = Array.isArray(params.terms) ? params.terms[0] : params.terms;
  const rawClientId = Array.isArray(params.client) ? params.client[0] : params.client;
  const query = (rawQuery ?? "").trim().slice(0, 100);
  const paymentTerm = paymentTermsEnum.enumValues.find((term) => term === rawPaymentTerm);
  const requestedClientId = rawClientId?.trim() || undefined;
  const searchPattern = `%${query.replace(/[\\%_]/g, "\\$&")}%`;

  const [results, settingsRows] = await Promise.all([
    db
      .select()
      .from(clients)
      .where(
        and(
          query
            ? or(
                ilike(clients.name, searchPattern),
                ilike(clients.email, searchPattern),
                ilike(clients.contactName, searchPattern),
              )
            : undefined,
          paymentTerm ? eq(clients.paymentTerms, paymentTerm) : undefined,
        ),
      )
      .orderBy(asc(clients.name)),
    db.select().from(workspaceSettings).limit(1),
  ]);

  const defaultCurrency =
    settingsRows[0] && isSupportedCurrency(settingsRows[0].defaultCurrency)
      ? settingsRows[0].defaultCurrency
      : "USD";

  const clientIds = results.map((client) => client.id);
  const invoiceRows =
    clientIds.length > 0
      ? await db
          .select({
            id: invoices.id,
            clientId: invoices.clientId,
            invoiceNumber: invoices.invoiceNumber,
            status: invoices.status,
            issueDate: invoices.issueDate,
            dueDate: invoices.dueDate,
            currency: invoices.currency,
            totalCents: invoices.totalCents,
            amountPaidCents: invoices.amountPaidCents,
          })
          .from(invoices)
          .where(inArray(invoices.clientId, clientIds))
          .orderBy(desc(invoices.issueDate), desc(invoices.createdAt))
      : [];

  const invoiceIds = invoiceRows.map((invoice) => invoice.id);
  const creditRows =
    invoiceIds.length > 0
      ? await db
          .select({
            invoiceId: creditNotes.invoiceId,
            amountCents: creditNotes.amountCents,
          })
          .from(creditNotes)
          .where(inArray(creditNotes.invoiceId, invoiceIds))
      : [];

  const creditByInvoice = new Map<string, number>();
  for (const credit of creditRows) {
    creditByInvoice.set(
      credit.invoiceId,
      (creditByInvoice.get(credit.invoiceId) ?? 0) + Number(credit.amountCents),
    );
  }

  const invoicesByClient = new Map<string, typeof invoiceRows>();
  for (const invoice of invoiceRows) {
    const list = invoicesByClient.get(invoice.clientId) ?? [];
    list.push(invoice);
    invoicesByClient.set(invoice.clientId, list);
  }

  const directoryClients: DirectoryClient[] = results.map((client) => {
    const clientInvoices = invoicesByClient.get(client.id) ?? [];
    const outstandingByCurrency = new Map<string, number>();
    const recentInvoices: DirectoryInvoice[] = [];
    let hasOverdue = false;

    for (const invoice of clientInvoices) {
      const credits = creditByInvoice.get(invoice.id) ?? 0;
      const balanceCents = Math.max(
        0,
        Number(invoice.totalCents) - Number(invoice.amountPaidCents) - credits,
      );
      const isOpen = OPEN_INVOICE_STATUSES.has(invoice.status);
      const isOverdue = isOpen && invoice.status === "OVERDUE" && balanceCents > 0;
      const currency = isSupportedCurrency(invoice.currency)
        ? invoice.currency
        : defaultCurrency;

      if (isOpen && balanceCents > 0) {
        outstandingByCurrency.set(
          currency,
          (outstandingByCurrency.get(currency) ?? 0) + balanceCents,
        );
        if (isOverdue) {
          hasOverdue = true;
        }
      }

      if (recentInvoices.length < 3) {
        const amountCents = isOpen ? balanceCents : Number(invoice.totalCents);
        let dueLabel = `Due ${displayDate(invoice.dueDate)}`;
        let tone: DirectoryInvoice["tone"] = "default";

        if (isOverdue) {
          dueLabel = `Overdue · ${displayDate(invoice.dueDate)}`;
          tone = "overdue";
        } else if (invoice.status === "PAID") {
          dueLabel = `Paid · ${displayDate(invoice.dueDate)}`;
          tone = "muted";
        } else if (invoice.status === "DRAFT") {
          dueLabel = `Draft · ${displayDate(invoice.dueDate)}`;
          tone = "muted";
        } else if (invoice.status === "VOID") {
          dueLabel = `Void · ${displayDate(invoice.dueDate)}`;
          tone = "muted";
        } else if (invoice.status === "PARTIAL") {
          dueLabel = `Partial · due ${displayDate(invoice.dueDate)}`;
        }

        recentInvoices.push({
          id: invoice.id,
          invoiceNumber: invoice.invoiceNumber,
          dueLabel,
          amountDisplay: formatCurrency(amountCents, currency),
          tone,
        });
      }
    }

    const outstandingEntries = Array.from(outstandingByCurrency.entries());
    const outstandingDisplay =
      outstandingEntries.length === 0
        ? formatCurrency(0, defaultCurrency)
        : outstandingEntries
            .map(([currency, cents]) => formatCurrency(cents, currency))
            .join(" · ");

    return {
      ...client,
      outstandingDisplay,
      hasOverdue,
      lastInvoiceLabel:
        clientInvoices.length > 0 ? displayDate(clientInvoices[0].issueDate) : "—",
      recentInvoices,
    };
  });

  return (
    <ClientDirectory
      clients={directoryClients}
      query={query}
      paymentTerm={paymentTerm}
      initialClientId={requestedClientId}
    />
  );
}
