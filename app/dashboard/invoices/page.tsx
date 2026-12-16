import Link from "next/link";
import { desc, eq, inArray } from "drizzle-orm";
import { FilePlus2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { db } from "@/db";
import { clients, creditNotes, invoices } from "@/db/schema";
import { formatCurrency } from "@/lib/invoice-calculations";

export default async function InvoicesPage() {
  const invoiceRows = await db
    .select({ invoice: invoices, client: clients })
    .from(invoices)
    .innerJoin(clients, eq(invoices.clientId, clients.id))
    .orderBy(desc(invoices.createdAt))
    .limit(200);
  const invoiceIds = invoiceRows.map(({ invoice }) => invoice.id);
  const credits = invoiceIds.length
    ? await db.select().from(creditNotes).where(inArray(creditNotes.invoiceId, invoiceIds))
    : [];
  const creditTotals = new Map<string, number>();

  for (const credit of credits) {
    creditTotals.set(
      credit.invoiceId,
      (creditTotals.get(credit.invoiceId) ?? 0) + credit.amountCents,
    );
  }

  return (
    <main className="min-h-screen bg-background px-6 py-10 text-foreground sm:px-10">
      <div className="mx-auto w-full max-w-6xl">
        <div className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="font-mono text-xs uppercase tracking-[0.18em] text-muted-foreground">Receivables</p>
            <h1 className="mt-3 font-display text-3xl font-semibold tracking-tight">Invoices</h1>
            <p className="mt-2 text-sm text-muted-foreground">Create, finalize, and review client invoices.</p>
          </div>
          <Button asChild>
            <Link href="/dashboard/invoices/new">
              <FilePlus2 aria-hidden="true" className="size-4" />
              New invoice
            </Link>
          </Button>
        </div>
        <div className="mt-8 overflow-hidden rounded-lg border border-border bg-card shadow-[0_1px_0_0_rgba(26,28,26,0.06)]">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] text-left text-sm">
              <thead className="bg-surface-container-low text-xs uppercase tracking-wide text-muted-foreground">
                <tr>
                  <th scope="col" className="px-5 py-3 font-medium">Invoice</th>
                  <th scope="col" className="px-5 py-3 font-medium">Client</th>
                  <th scope="col" className="px-5 py-3 font-medium">Dates</th>
                  <th scope="col" className="px-5 py-3 font-medium">Status</th>
                  <th scope="col" className="px-5 py-3 text-right font-medium">Balance</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {invoiceRows.map(({ invoice, client }) => {
                  const creditTotalCents = creditTotals.get(invoice.id) ?? 0;
                  const balanceDueCents = Math.max(
                    0,
                    invoice.totalCents - invoice.amountPaidCents - creditTotalCents,
                  );

                  return (
                    <tr key={invoice.id} className="transition-colors hover:bg-surface-container-low/70">
                      <td className="px-5 py-4">
                        <Link
                          href={`/dashboard/invoices/${invoice.id}`}
                          className="font-medium text-foreground underline-offset-4 hover:underline"
                        >
                          {invoice.invoiceNumber}
                        </Link>
                        <p className="mt-1 text-xs text-muted-foreground">
                          {formatCurrency(invoice.totalCents, invoice.currency)} total
                        </p>
                        {invoice.isDemo ? (
                          <span className="mt-2 inline-flex rounded bg-secondary px-2 py-0.5 text-[10px] font-medium uppercase tracking-wide text-secondary-foreground">
                            Demo
                          </span>
                        ) : null}
                      </td>
                      <td className="px-5 py-4">
                        <p className="font-medium">{client.name}</p>
                        <p className="mt-1 text-xs text-muted-foreground">{client.email}</p>
                      </td>
                      <td className="px-5 py-4 text-xs text-muted-foreground">
                        <p>Issued {invoice.issueDate}</p>
                        <p className="mt-1">Due {invoice.dueDate}</p>
                      </td>
                      <td className="px-5 py-4">
                        <span className="inline-flex rounded bg-surface-container px-2 py-1 text-xs font-medium text-on-surface-variant">
                          {invoice.status}
                        </span>
                      </td>
                      <td className="px-5 py-4 text-right font-medium tabular-nums">
                        {invoice.status === "DRAFT"
                          ? "—"
                          : formatCurrency(balanceDueCents, invoice.currency)}
                      </td>
                    </tr>
                  );
                })}
                {invoiceRows.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="px-5 py-14 text-center">
                      <p className="font-medium">No invoices yet</p>
                      <p className="mt-1 text-sm text-muted-foreground">
                        Start with a client, then create your first invoice.
                      </p>
                      <Button asChild size="sm" variant="outline" className="mt-4">
                        <Link href="/dashboard/invoices/new">Create invoice</Link>
                      </Button>
                    </td>
                  </tr>
                ) : null}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </main>
  );
}
