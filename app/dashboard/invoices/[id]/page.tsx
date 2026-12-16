import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Download, Pencil, Send } from "lucide-react";
import { Button } from "@/components/ui/button";
import { z } from "zod";
import { activityEventTypeEnum } from "@/db/schema";
import {
  calculateInvoice,
  formatCurrency,
  formatCentsInput,
  isSupportedCurrency,
} from "@/lib/invoice-calculations";
import { getInvoiceDetails } from "@/lib/invoice-data";
import { InvoiceDetailActions } from "./invoice-detail-actions";

type InvoiceDetailPageProps = {
  params: Promise<{ id: string }>;
};

function displayDate(value: string | Date): string {
  const date = value instanceof Date ? value : new Date(`${value}T00:00:00.000Z`);
  return new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeZone: "UTC" }).format(date);
}

function activityLabel(eventType: (typeof activityEventTypeEnum.enumValues)[number]): string {
  const labels: Record<(typeof activityEventTypeEnum.enumValues)[number], string> = {
    CREATED: "Invoice created",
    SENT: "Invoice finalized",
    PAYMENT_RECEIVED: "Payment received",
    PAYMENT_REFUNDED: "Payment refunded",
    CREDIT_NOTE_ISSUED: "Credit note issued",
    DUNNING_SENT: "Payment reminder sent",
    VOIDED: "Invoice voided",
  };

  return labels[eventType];
}

export default async function InvoiceDetailPage({ params }: InvoiceDetailPageProps) {
  const { id } = await params;
  const parsedId = z.string().uuid().safeParse(id);

  if (!parsedId.success) {
    notFound();
  }

  const details = await getInvoiceDetails(id);

  if (!details) {
    notFound();
  }

  if (!isSupportedCurrency(details.invoice.currency)) {
    return (
      <main className="min-h-screen bg-background px-6 py-10 text-foreground sm:px-10">
        <div className="mx-auto max-w-3xl rounded-lg border border-border bg-card p-6">
          <h1 className="font-display text-xl font-semibold">Invoice currency is unsupported</h1>
          <p className="mt-2 text-sm text-muted-foreground">
            This invoice cannot be formatted as a two-decimal currency.
          </p>
        </div>
      </main>
    );
  }

  const { invoice, client, workspace, items, credits, activity, creditTotalCents, balanceDueCents, creditableCents } =
    details;
  const calculatedLines = calculateInvoice({
    items: items.map((item) => ({
      description: item.description,
      quantity: item.quantity,
      unitPrice: formatCentsInput(item.unitPriceCents),
      taxRate: (item.taxRateBps / 100).toFixed(2),
    })),
    discount: "0",
  });
  const lineAmounts = new Map(
    items.map((item, index) => {
      const calculated = calculatedLines.success ? calculatedLines.items[index] : undefined;
      return [item.id, calculated ? calculated.subtotalCents + calculated.taxCents : 0];
    }),
  );
  const sortedActivity = activity.sort(
    (first, second) => second.createdAt.getTime() - first.createdAt.getTime(),
  );

  return (
    <main className="min-h-screen bg-background px-6 py-8 text-foreground sm:px-10">
      <div className="mx-auto w-full max-w-6xl">
        <Link
          href="/dashboard/invoices"
          className="inline-flex items-center gap-2 text-sm text-muted-foreground transition-colors hover:text-foreground"
        >
          <ArrowLeft aria-hidden="true" className="size-4" />
          Invoices
        </Link>
        <header className="mt-6 flex flex-col gap-5 border-b border-border pb-6 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <div className="flex flex-wrap items-center gap-3">
              <p className="font-mono text-xs uppercase tracking-[0.18em] text-muted-foreground">Invoice</p>
              <span className="rounded bg-surface-container px-2 py-1 text-xs font-medium text-on-surface-variant">
                {invoice.status}
              </span>
            </div>
            <h1 className="mt-2 font-display text-3xl font-semibold tracking-tight">{invoice.invoiceNumber}</h1>
            <p className="mt-2 text-sm text-muted-foreground">
              Billed to {client.name} · Issued {displayDate(invoice.issueDate)}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button asChild variant="outline">
              <a href={`/api/invoices/${invoice.id}/pdf`}>
                <Download aria-hidden="true" className="size-4" />
                Download PDF
              </a>
            </Button>
            {invoice.status === "DRAFT" ? (
              <Button asChild>
                <Link href={`/dashboard/invoices/${invoice.id}/edit`}>
                  <Pencil aria-hidden="true" className="size-4" />
                  Edit draft
                </Link>
              </Button>
            ) : null}
          </div>
        </header>

        <div className="mt-6 grid gap-6 lg:grid-cols-[minmax(0,1.55fr)_minmax(18rem,0.8fr)]">
          <section className="space-y-6">
            <div className="rounded-lg border border-border bg-card p-5 sm:p-6">
              <div className="flex flex-wrap items-start justify-between gap-5">
                <div>
                  <h2 className="font-display text-lg font-semibold">Invoice details</h2>
                  <p className="mt-1 text-sm text-muted-foreground">{client.email}</p>
                  {client.billingAddress ? (
                    <p className="mt-3 whitespace-pre-line text-sm leading-6 text-muted-foreground">
                      {client.billingAddress}
                    </p>
                  ) : null}
                </div>
                <dl className="grid grid-cols-2 gap-x-6 gap-y-3 text-sm">
                  <div>
                    <dt className="text-xs text-muted-foreground">Issue date</dt>
                    <dd className="mt-1 font-medium">{displayDate(invoice.issueDate)}</dd>
                  </div>
                  <div>
                    <dt className="text-xs text-muted-foreground">Due date</dt>
                    <dd className="mt-1 font-medium">{displayDate(invoice.dueDate)}</dd>
                  </div>
                  {invoice.poNumber ? (
                    <div className="col-span-2">
                      <dt className="text-xs text-muted-foreground">PO number</dt>
                      <dd className="mt-1 font-medium">{invoice.poNumber}</dd>
                    </div>
                  ) : null}
                </dl>
              </div>

              <div className="mt-6 overflow-x-auto">
                <table className="w-full min-w-[560px] text-left text-sm">
                  <thead className="border-y border-border bg-surface-container-low text-xs uppercase tracking-wide text-muted-foreground">
                    <tr>
                      <th scope="col" className="px-3 py-3 font-medium">Description</th>
                      <th scope="col" className="px-3 py-3 text-right font-medium">Qty</th>
                      <th scope="col" className="px-3 py-3 text-right font-medium">Unit price</th>
                      <th scope="col" className="px-3 py-3 text-right font-medium">Tax</th>
                      <th scope="col" className="px-3 py-3 text-right font-medium">Line total</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {items.map((item) => (
                      <tr key={item.id}>
                        <td className="px-3 py-4 font-medium">{item.description}</td>
                        <td className="px-3 py-4 text-right tabular-nums">{item.quantity}</td>
                        <td className="px-3 py-4 text-right tabular-nums">
                          {formatCurrency(item.unitPriceCents, invoice.currency)}
                        </td>
                        <td className="px-3 py-4 text-right text-muted-foreground tabular-nums">
                          {(item.taxRateBps / 100).toFixed(2)}%
                        </td>
                        <td className="px-3 py-4 text-right font-medium tabular-nums">
                          {formatCurrency(lineAmounts.get(item.id) ?? 0, invoice.currency)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {invoice.notes ? (
                <div className="mt-5 border-t border-border pt-5">
                  <h3 className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Notes</h3>
                  <p className="mt-2 whitespace-pre-line text-sm leading-6">{invoice.notes}</p>
                </div>
              ) : null}
            </div>

            {credits.length ? (
              <section className="rounded-lg border border-border bg-card p-5 sm:p-6">
                <h2 className="font-display text-lg font-semibold">Credit notes</h2>
                <div className="mt-4 divide-y divide-border">
                  {credits.map((credit) => (
                    <div key={credit.id} className="flex flex-wrap items-start justify-between gap-3 py-3 first:pt-0 last:pb-0">
                      <div>
                        <p className="text-sm font-medium">{credit.reason}</p>
                        <p className="mt-1 text-xs text-muted-foreground">{displayDate(credit.createdAt)}</p>
                      </div>
                      <p className="text-sm font-medium tabular-nums">
                        −{formatCurrency(credit.amountCents, invoice.currency)}
                      </p>
                    </div>
                  ))}
                </div>
              </section>
            ) : null}

            <section className="rounded-lg border border-border bg-card p-5 sm:p-6">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h2 className="font-display text-lg font-semibold">Activity</h2>
                  <p className="mt-1 text-sm text-muted-foreground">Invoice changes and adjustments.</p>
                </div>
                <Send aria-hidden="true" className="mt-1 size-4 text-muted-foreground" />
              </div>
              {sortedActivity.length ? (
                <ol className="mt-5 space-y-0">
                  {sortedActivity.map((entry, index) => {
                    const metadata = entry.metadataJson;
                    const creditReason =
                      entry.eventType === "CREDIT_NOTE_ISSUED" &&
                      typeof metadata.reason === "string"
                        ? metadata.reason
                        : null;
                    const creditAmount =
                      entry.eventType === "CREDIT_NOTE_ISSUED" &&
                      typeof metadata.amountCents === "number"
                        ? metadata.amountCents
                        : null;

                    return (
                      <li key={entry.id} className="relative flex gap-4 pb-5 last:pb-0">
                        <div className="flex w-3 flex-col items-center">
                          <span className="mt-1.5 size-2 rounded-full bg-primary" />
                          {index < sortedActivity.length - 1 ? (
                            <span className="mt-1 w-px flex-1 bg-border" />
                          ) : null}
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
                            <p className="text-sm font-medium">{activityLabel(entry.eventType)}</p>
                            <time className="text-xs text-muted-foreground">
                              {new Intl.DateTimeFormat(undefined, {
                                dateStyle: "medium",
                                timeStyle: "short",
                              }).format(entry.createdAt)}
                            </time>
                          </div>
                          <p className="mt-1 text-xs text-muted-foreground">By {entry.actor}</p>
                          {creditReason ? (
                            <p className="mt-2 text-xs leading-5 text-muted-foreground">
                              {creditReason}
                              {creditAmount !== null
                                ? ` · ${formatCurrency(creditAmount, invoice.currency)}`
                                : ""}
                            </p>
                          ) : null}
                        </div>
                      </li>
                    );
                  })}
                </ol>
              ) : (
                <p className="mt-4 text-sm text-muted-foreground">No activity recorded yet.</p>
              )}
            </section>
          </section>

          <aside className="space-y-5">
            <section className="rounded-lg border border-border bg-card p-5 sm:p-6">
              <p className="font-mono text-xs uppercase tracking-[0.16em] text-muted-foreground">Balance summary</p>
              <p className="mt-3 font-display text-3xl font-semibold tabular-nums">
                {formatCurrency(balanceDueCents, invoice.currency)}
              </p>
              <p className="mt-1 text-sm text-muted-foreground">
                {balanceDueCents === 0 ? "No balance due" : `Due ${displayDate(invoice.dueDate)}`}
              </p>
              <dl className="mt-6 space-y-3 border-t border-border pt-5 text-sm">
                <Summary label="Subtotal" amount={invoice.subtotalCents} currency={invoice.currency} />
                <Summary label="Tax" amount={invoice.taxCents} currency={invoice.currency} />
                {invoice.discountCents > 0 ? (
                  <Summary label="Discount" amount={-invoice.discountCents} currency={invoice.currency} />
                ) : null}
                <Summary label="Invoice total" amount={invoice.totalCents} currency={invoice.currency} emphasis />
                {invoice.amountPaidCents > 0 ? (
                  <Summary label="Payments" amount={-invoice.amountPaidCents} currency={invoice.currency} />
                ) : null}
                {creditTotalCents > 0 ? (
                  <Summary label="Credits" amount={-creditTotalCents} currency={invoice.currency} />
                ) : null}
              </dl>
            </section>

            <section className="rounded-lg border border-border bg-card p-5 sm:p-6">
              <h2 className="font-display text-lg font-semibold">Delivery</h2>
              {invoice.isDemo ? (
                <p className="mt-2 text-sm leading-6 text-muted-foreground">
                  This is sample data. No email or payment reminder has been sent.
                </p>
              ) : invoice.status === "DRAFT" ? (
                <p className="mt-2 text-sm leading-6 text-muted-foreground">
                  This draft has not been finalized or emailed.
                </p>
              ) : invoice.emailSentAt ? (
                <p className="mt-2 text-sm leading-6 text-muted-foreground">
                  Emailed to {client.email} on {displayDate(invoice.emailSentAt)}.
                </p>
              ) : (
                <p className="mt-2 text-sm leading-6 text-warning">
                  The invoice is finalized, but email delivery has not been confirmed.
                </p>
              )}
              <div className="mt-4">
                <InvoiceDetailActions
                  invoiceId={invoice.id}
                  status={invoice.status}
                  creditableCents={creditableCents}
                  emailSentAt={invoice.emailSentAt?.toISOString() ?? null}
                  isDemo={invoice.isDemo}
                />
              </div>
              {workspace?.companyName ? (
                <p className="mt-4 border-t border-border pt-4 text-xs text-muted-foreground">
                  Issued by {workspace.companyName}
                </p>
              ) : null}
            </section>
          </aside>
        </div>
      </div>
    </main>
  );
}

function Summary({
  label,
  amount,
  currency,
  emphasis = false,
}: {
  label: string;
  amount: number;
  currency: string;
  emphasis?: boolean;
}) {
  const formatted = formatCurrency(amount, currency);

  return (
    <div className={`flex items-center justify-between gap-4 ${emphasis ? "border-t border-border pt-3 font-semibold" : ""}`}>
      <dt className={emphasis ? "text-foreground" : "text-muted-foreground"}>{label}</dt>
      <dd className="tabular-nums">
        {formatted}
      </dd>
    </div>
  );
}
