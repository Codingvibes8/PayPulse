import { notFound } from "next/navigation";
import {
  Ban,
  CheckCircle2,
  FilePenLine,
  Mail,
  ReceiptText,
  RotateCcw,
  Send,
  Zap,
  type LucideIcon,
} from "lucide-react";
import { z } from "zod";
import type { activityEventTypeEnum, Client } from "@/db/schema";
import {
  calculateInvoice,
  formatCurrency,
  formatCentsInput,
  formatQuantityForDisplay,
  isSupportedCurrency,
} from "@/lib/invoice-calculations";
import { getInvoiceDetails } from "@/lib/invoice-data";
import { requireDashboardAccess } from "@/lib/auth";
import { cn } from "@/lib/utils";
import { InvoiceDetailActions, RetryEmailForm } from "./invoice-detail-actions";
import { PublicLinkBox } from "./public-link-box";

type InvoiceDetailPageProps = {
  params: Promise<{ id: string }>;
};

type ActivityEventType = (typeof activityEventTypeEnum.enumValues)[number];

const PAYMENT_TERM_LABELS: Record<Client["paymentTerms"], string> = {
  NET_7: "Net 7",
  NET_15: "Net 15",
  NET_30: "Net 30",
};

function displayDate(value: string | Date): string {
  const date = value instanceof Date ? value : new Date(`${value}T00:00:00.000Z`);
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "2-digit",
    year: "numeric",
    timeZone: "UTC",
  }).format(date);
}

function displayDateTime(value: Date): string {
  const date = new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "2-digit",
    year: "numeric",
    timeZone: "UTC",
  }).format(value);
  const time = new Intl.DateTimeFormat("en-US", {
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "UTC",
  }).format(value);
  return `${date} at ${time}`;
}

function paymentLink(token: string): string {
  const path = `/pay/${encodeURIComponent(token)}`;
  const appUrl = process.env.APP_URL;
  if (!appUrl) return path;
  try {
    return `${new URL(appUrl).origin}${path}`;
  } catch {
    return path;
  }
}

const PAYMENT_METHOD_LABELS: Record<string, string> = {
  CARD: "Card payment",
  ACH: "US Bank Account (ACH)",
  MANUAL: "Manual payment",
};

function metadataAmount(metadata: Record<string, unknown>, key: string): number | null {
  const value = metadata[key];
  if (typeof value === "number" && Number.isSafeInteger(value)) return value;
  if (typeof value === "string" && /^\d+$/.test(value)) {
    const parsed = Number(value);
    return Number.isSafeInteger(parsed) ? parsed : null;
  }
  return null;
}

function metadataText(metadata: Record<string, unknown>, key: string): string | null {
  const value = metadata[key];
  return typeof value === "string" && value.trim() ? value : null;
}

const activityIcons: Record<ActivityEventType, { icon: LucideIcon; className: string }> = {
  CREATED: { icon: FilePenLine, className: "text-on-surface-muted" },
  SENT: { icon: Send, className: "text-primary" },
  PAYMENT_RECEIVED: { icon: CheckCircle2, className: "text-success" },
  PAYMENT_REFUNDED: { icon: RotateCcw, className: "text-warning" },
  CREDIT_NOTE_ISSUED: { icon: ReceiptText, className: "text-warning" },
  DUNNING_SENT: { icon: Mail, className: "text-warning" },
  VOIDED: { icon: Ban, className: "text-danger" },
};

function ActivityDescription({
  entry,
  currency,
  clientEmail,
}: {
  entry: {
    eventType: ActivityEventType;
    metadataJson: Record<string, unknown>;
  };
  currency: string;
  clientEmail: string;
}) {
  const metadata = entry.metadataJson;

  switch (entry.eventType) {
    case "CREATED":
      return <>Invoice created as Draft</>;
    case "SENT":
      return <>Invoice sent to {clientEmail}</>;
    case "PAYMENT_RECEIVED": {
      const amountCents = metadataAmount(metadata, "amountCents");
      const method = metadataText(metadata, "method");
      const label =
        method === "ACH"
          ? "ACH payment received"
          : method === "CARD"
            ? "Card payment received"
            : "Manual payment received";
      return (
        <>
          {label}
          {amountCents !== null ? (
            <>
              {" "}
              (<span className="font-mono">{formatCurrency(amountCents, currency)}</span>)
            </>
          ) : null}
        </>
      );
    }
    case "PAYMENT_REFUNDED": {
      const refundedCents = metadataAmount(metadata, "refundedCents");
      return (
        <>
          Payment refunded
          {refundedCents !== null ? (
            <>
              {" "}
              (<span className="font-mono">{formatCurrency(refundedCents, currency)}</span>)
            </>
          ) : null}
        </>
      );
    }
    case "CREDIT_NOTE_ISSUED": {
      const amountCents = metadataAmount(metadata, "amountCents");
      return (
        <>
          Credit note issued
          {amountCents !== null ? (
            <>
              {" "}
              (−<span className="font-mono">{formatCurrency(amountCents, currency)}</span>)
            </>
          ) : null}
        </>
      );
    }
    case "DUNNING_SENT":
      return <>Payment reminder sent</>;
    case "VOIDED":
      return <>Invoice voided</>;
  }
}

function SummaryRow({
  label,
  amount,
  currency,
  tone = "muted",
  emphasis = false,
}: {
  label: string;
  amount: number;
  currency: string;
  tone?: "muted" | "default" | "success";
  emphasis?: boolean;
}) {
  return (
    <div
      className={cn(
        "flex items-center justify-between gap-md",
        emphasis && "border-t border-border pt-sm",
      )}
    >
      <span
        className={cn(
          emphasis
            ? "font-title text-title-md text-on-surface"
            : "font-body text-body-sm text-on-surface-muted",
        )}
      >
        {label}
      </span>
      <span
        className={cn(
          "font-mono tabular-nums",
          emphasis
            ? "text-mono-lg text-on-surface"
            : tone === "success"
              ? "text-mono-md text-success"
              : tone === "default"
                ? "text-mono-md text-on-surface"
                : "text-mono-md text-on-surface-muted",
        )}
      >
        {formatCurrency(amount, currency)}
      </span>
    </div>
  );
}

export default async function InvoiceDetailPage({ params }: InvoiceDetailPageProps) {
  const { id } = await params;
  const parsedId = z.string().uuid().safeParse(id);

  if (!parsedId.success) {
    notFound();
  }

  const [details, user] = await Promise.all([getInvoiceDetails(id), requireDashboardAccess()]);

  if (!details) {
    notFound();
  }

  if (!isSupportedCurrency(details.invoice.currency)) {
    return (
      <main className="min-h-[60vh] bg-background p-lg text-foreground lg:p-2xl">
        <div className="mx-auto max-w-2xl rounded-lg border border-border bg-surface p-xl">
          <h1 className="font-headline text-headline-lg text-on-surface">
            Invoice currency is unsupported
          </h1>
          <p className="mt-xs font-body text-body-md text-on-surface-muted">
            This invoice cannot be formatted as a two-decimal currency.
          </p>
        </div>
      </main>
    );
  }

  const canManage = user.publicMetadata.role !== "viewer";
  const {
    invoice,
    client,
    workspace,
    items,
    credits,
    activity,
    payments,
    creditTotalCents,
    balanceDueCents,
    creditableCents,
  } = details;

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
      return [
        item.id,
        {
          subtotalCents: calculated?.subtotalCents ?? item.unitPriceCents * Number(item.quantity),
          taxCents: calculated?.taxCents ?? 0,
        },
      ];
    }),
  );

  const sortedActivity = [...activity].sort(
    (first, second) => second.createdAt.getTime() - first.createdAt.getTime(),
  );
  const showPublicLink =
    Boolean(invoice.publicToken) && invoice.status !== "DRAFT" && invoice.status !== "VOID";
  const sortedPayments = [...payments].sort(
    (first, second) => second.paidAt.getTime() - first.paidAt.getTime(),
  );

  return (
    <>
      <InvoiceDetailActions
        invoiceId={invoice.id}
        invoiceNumber={invoice.invoiceNumber}
        clientName={client.name}
        status={invoice.status}
        currency={invoice.currency}
        balanceDueCents={balanceDueCents}
        amountPaidCents={invoice.amountPaidCents}
        creditableCents={creditableCents}
        isDemo={invoice.isDemo}
        canManage={canManage}
      />

      <main className="grid grid-cols-1 items-start gap-lg p-lg lg:gap-2xl lg:p-2xl xl:grid-cols-12">
        {/* Left: final read-only invoice document */}
        <section className="flex min-w-0 flex-col gap-xl rounded-lg border border-border bg-surface p-lg sm:p-xl lg:col-span-12 lg:p-2xl xl:col-span-7">
          <div className="flex flex-wrap items-start justify-between gap-lg border-b border-border pb-xl">
            <div className="min-w-0">
              <div className="mb-sm flex items-center gap-sm">
                <span className="flex size-7 shrink-0 items-center justify-center rounded-sm bg-primary text-on-primary">
                  <Zap aria-hidden="true" className="size-4" />
                </span>
                <span className="font-title text-title-md text-on-surface">
                  {workspace?.companyName ?? "Your company"}
                </span>
              </div>
              <p className="whitespace-pre-line font-body text-body-sm text-on-surface-muted">
                {workspace?.address || "Business address"}
                {workspace?.taxId ? (
                  <>
                    {" · "}
                    Tax ID: {workspace.taxId}
                  </>
                ) : null}
              </p>
            </div>
            <div className="shrink-0 text-right max-sm:w-full max-sm:text-left">
              <p className="font-label text-label-xs uppercase tracking-wider text-on-surface-muted">
                Invoice
              </p>
              <p className="mt-xs font-mono text-mono-lg tabular-nums text-on-surface">
                {invoice.invoiceNumber}
              </p>
              {invoice.poNumber ? (
                <p className="mt-xs font-mono text-mono-sm text-on-surface-muted">
                  {invoice.poNumber}
                </p>
              ) : null}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-lg sm:grid-cols-2">
            <div className="min-w-0">
              <p className="mb-xs font-label text-label-xs uppercase tracking-wider text-on-surface-muted">
                Bill To
              </p>
              <p className="break-words font-title text-title-sm text-on-surface">{client.name}</p>
              <p className="mt-xs whitespace-pre-line break-words font-body text-body-sm text-on-surface-muted">
                {[
                  client.contactName ? `${client.contactName} · ${client.email}` : client.email,
                  client.billingAddress,
                ]
                  .filter(Boolean)
                  .join("\n")}
              </p>
              {client.taxId ? (
                <p className="mt-xs font-mono text-mono-sm text-on-surface-muted">
                  Tax ID: {client.taxId}
                </p>
              ) : null}
            </div>
            <div className="flex flex-col gap-xs font-body text-body-sm text-on-surface-muted sm:text-right">
              <p>
                Issued:{" "}
                <span className="font-mono text-on-surface">
                  {displayDate(invoice.issueDate)}
                </span>
              </p>
              <p>
                Due:{" "}
                <span
                  className={cn(
                    "font-mono",
                    invoice.status === "OVERDUE" ? "text-overdue" : "text-on-surface",
                  )}
                >
                  {displayDate(invoice.dueDate)}
                </span>
              </p>
              <p>
                Terms:{" "}
                <span className="text-on-surface">
                  {PAYMENT_TERM_LABELS[client.paymentTerms]}
                </span>
              </p>
            </div>
          </div>

          <div className="overflow-x-auto max-md:overflow-visible">
            <table className="w-full border-collapse text-left max-md:block md:min-w-[540px]">
              <thead className="border-y border-border bg-surface-secondary max-md:hidden">
                <tr>
                  <th scope="col" className="px-md py-sm">
                    <span className="font-label text-label-sm text-on-surface-secondary">
                      Description
                    </span>
                  </th>
                  <th scope="col" className="px-md py-sm text-right">
                    <span className="font-label text-label-sm text-on-surface-secondary">
                      Qty
                    </span>
                  </th>
                  <th scope="col" className="px-md py-sm text-right">
                    <span className="font-label text-label-sm text-on-surface-secondary">
                      Rate
                    </span>
                  </th>
                  <th scope="col" className="px-md py-sm text-right">
                    <span className="font-label text-label-sm text-on-surface-secondary">
                      Amount
                    </span>
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border max-md:block">
                {items.map((item) => {
                  const amount = lineAmounts.get(item.id) ?? { subtotalCents: 0, taxCents: 0 };
                  return (
                    <tr
                      key={item.id}
                      className="align-top max-md:grid max-md:grid-cols-[minmax(0,1fr)_auto] max-md:gap-md max-md:py-md"
                    >
                      <td className="px-md py-md max-md:px-0 max-md:py-0">
                        <p className="break-words font-body text-body-md text-on-surface">
                          {item.description}
                        </p>
                        <p className="mt-xs font-mono text-mono-sm text-on-surface-muted md:hidden">
                          {formatQuantityForDisplay(item.quantity)} ×{" "}
                          {formatCurrency(item.unitPriceCents, invoice.currency)}
                          {item.taxRateBps > 0
                            ? ` · ${(item.taxRateBps / 100).toFixed(2)}% tax`
                            : ""}
                        </p>
                        {item.taxRateBps > 0 ? (
                          <p className="mt-xs font-body text-body-sm text-on-surface-muted max-md:hidden">
                            Tax {(item.taxRateBps / 100).toFixed(2)}% ·{" "}
                            {formatCurrency(amount.taxCents, invoice.currency)}
                          </p>
                        ) : null}
                      </td>
                      <td className="whitespace-nowrap px-md py-md text-right font-mono text-mono-sm text-on-surface-muted max-md:hidden">
                        {formatQuantityForDisplay(item.quantity)}
                      </td>
                      <td className="whitespace-nowrap px-md py-md text-right font-mono text-mono-sm tabular-nums text-on-surface-muted max-md:hidden">
                        {formatCurrency(item.unitPriceCents, invoice.currency)}
                      </td>
                      <td className="whitespace-nowrap px-md py-md text-right font-mono text-mono-sm tabular-nums text-on-surface max-md:px-0 max-md:py-0">
                        {formatCurrency(amount.subtotalCents, invoice.currency)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <div className="ml-auto flex w-full max-w-xs flex-col gap-xs border-t border-border pt-lg">
            <SummaryRow
              label="Subtotal"
              amount={invoice.subtotalCents}
              currency={invoice.currency}
            />
            {invoice.discountCents > 0 ? (
              <SummaryRow
                label="Discount"
                amount={-invoice.discountCents}
                currency={invoice.currency}
                tone="success"
              />
            ) : null}
            <SummaryRow label="Tax" amount={invoice.taxCents} currency={invoice.currency} />
            <SummaryRow
              label="Total"
              amount={invoice.totalCents}
              currency={invoice.currency}
              tone="default"
            />
            {invoice.amountPaidCents > 0 ? (
              <SummaryRow
                label="Amount paid"
                amount={-invoice.amountPaidCents}
                currency={invoice.currency}
                tone="success"
              />
            ) : null}
            {creditTotalCents > 0 ? (
              <SummaryRow
                label="Credits"
                amount={-creditTotalCents}
                currency={invoice.currency}
                tone="success"
              />
            ) : null}
            <SummaryRow
              label="Remaining balance"
              amount={balanceDueCents}
              currency={invoice.currency}
              emphasis
            />
          </div>

          {invoice.notes ? (
            <div className="border-t border-border pt-lg">
              <p className="mb-xs font-label text-label-xs uppercase tracking-wider text-on-surface-muted">
                Notes
              </p>
              <p className="whitespace-pre-line font-body text-body-sm text-on-surface-secondary">
                {invoice.notes}
              </p>
            </div>
          ) : null}

          {showPublicLink && invoice.publicToken ? (
            <PublicLinkBox url={paymentLink(invoice.publicToken)} />
          ) : invoice.status === "DRAFT" ? (
            <div className="rounded border border-border bg-surface-secondary p-md">
              <p className="font-label text-label-sm text-on-surface-secondary">
                Public payment link
              </p>
              <p className="mt-xs font-body text-body-sm text-on-surface-muted">
                A secure payment link is generated when this draft is finalized and sent.
              </p>
            </div>
          ) : null}
        </section>

        {/* Right: payments, credit notes, activity timeline */}
        <aside className="flex min-w-0 flex-col gap-lg lg:gap-2xl xl:col-span-5">
          <section className="overflow-hidden rounded-lg border border-border bg-surface">
            <header className="flex flex-wrap items-center justify-between gap-md border-b border-border px-lg py-lg lg:px-xl">
              <h2 className="font-headline text-headline-sm text-on-surface">Payments</h2>
              <span className="font-mono text-mono-sm tabular-nums text-success">
                {formatCurrency(invoice.amountPaidCents, invoice.currency)} received
              </span>
            </header>
            <div className="flex flex-col gap-md p-lg">
              {sortedPayments.length === 0 ? (
                <p className="font-body text-body-sm text-on-surface-muted">
                  {invoice.status === "VOID"
                    ? "No payments were recorded before this invoice was voided."
                    : invoice.status === "DRAFT"
                      ? "Payments will appear here once this invoice is sent and paid."
                      : "No payments recorded yet. Share the payment portal link or wait for the client to pay online."}
                </p>
              ) : (
                sortedPayments.map((payment) => {
                  const netCents = payment.amountCents - payment.refundedCents;
                  return (
                    <div
                      key={payment.id}
                      className="flex flex-wrap items-center justify-between gap-md rounded border border-border p-md"
                    >
                      <div className="min-w-0">
                        <p className="font-label text-label-md text-on-surface">
                          {PAYMENT_METHOD_LABELS[payment.method] ?? payment.method}
                        </p>
                        <p className="mt-xs break-all font-mono text-mono-sm text-on-surface-muted sm:truncate">
                          {displayDate(payment.paidAt)}
                          {payment.stripePaymentIntentId
                            ? ` · ${payment.stripePaymentIntentId}`
                            : " · Recorded manually"}
                        </p>
                        {payment.refundedCents > 0 ? (
                          <p className="mt-xs font-body text-body-sm text-warning">
                            Refunded{" "}
                            <span className="font-mono">
                              {formatCurrency(payment.refundedCents, invoice.currency)}
                            </span>
                          </p>
                        ) : null}
                      </div>
                      <span
                        className={cn(
                          "shrink-0 font-mono text-mono-md tabular-nums",
                          netCents > 0 ? "text-success" : "text-on-surface-muted",
                        )}
                      >
                        {formatCurrency(netCents, invoice.currency)}
                      </span>
                    </div>
                  );
                })
              )}
            </div>
          </section>

          {credits.length > 0 ? (
            <section className="overflow-hidden rounded-lg border border-border bg-surface">
              <header className="flex items-center justify-between gap-md border-b border-border px-lg py-lg lg:px-xl">
                <h2 className="font-headline text-headline-sm text-on-surface">Credit notes</h2>
                <span className="font-mono text-mono-sm tabular-nums text-on-surface-muted">
                  −{formatCurrency(creditTotalCents, invoice.currency)}
                </span>
              </header>
              <ul className="divide-y divide-border">
                {credits.map((credit) => (
                  <li
                    key={credit.id}
                    className="flex items-start justify-between gap-md px-lg py-md lg:px-xl"
                  >
                    <div className="min-w-0">
                      <p className="font-body text-body-sm text-on-surface">{credit.reason}</p>
                      <p className="mt-xs font-body text-body-sm text-on-surface-muted">
                        {displayDate(credit.createdAt)}
                      </p>
                    </div>
                    <span className="shrink-0 font-mono text-mono-sm tabular-nums text-on-surface">
                      −{formatCurrency(credit.amountCents, invoice.currency)}
                    </span>
                  </li>
                ))}
              </ul>
            </section>
          ) : null}

          <section className="overflow-hidden rounded-lg border border-border bg-surface">
            <header className="border-b border-border px-lg py-lg lg:px-xl">
              <h2 className="font-headline text-headline-sm text-on-surface">Activity timeline</h2>
            </header>
            {sortedActivity.length === 0 ? (
              <p className="p-lg font-body text-body-sm text-on-surface-muted">
                No activity recorded yet.
              </p>
            ) : (
              <ul className="divide-y divide-border">
                {sortedActivity.map((entry) => {
                  const eventType = entry.eventType as ActivityEventType;
                  const iconConfig = activityIcons[eventType] ?? activityIcons.CREATED;
                  const Icon = iconConfig.icon;
                  const metadata = entry.metadataJson;
                  const detail =
                    eventType === "CREDIT_NOTE_ISSUED"
                      ? metadataText(metadata, "reason")
                      : eventType === "VOIDED"
                        ? metadataText(metadata, "reason")
                        : null;
                  return (
                    <li key={entry.id} className="flex items-start gap-md p-lg">
                      <Icon
                        aria-hidden="true"
                        className={cn("mt-0.5 size-4 shrink-0", iconConfig.className)}
                      />
                      <div className="min-w-0">
                        <p className="font-body text-body-sm text-on-surface">
                          <ActivityDescription
                            entry={{ eventType, metadataJson: metadata }}
                            currency={invoice.currency}
                            clientEmail={client.email}
                          />
                        </p>
                        {detail ? (
                          <p className="mt-xs font-body text-body-sm text-on-surface-secondary">
                            {detail}
                          </p>
                        ) : null}
                        <p className="mt-xs font-body text-body-sm text-on-surface-muted">
                          {entry.actor === "system" ? "System" : entry.actor} ·{" "}
                          {displayDateTime(entry.createdAt)}
                        </p>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>

          <section className="rounded-lg border border-border bg-surface p-lg lg:px-xl lg:py-lg">
            <h2 className="font-label text-label-xs uppercase tracking-wider text-on-surface-muted">
              Delivery
            </h2>
            {invoice.isDemo ? (
              <p className="mt-xs font-body text-body-sm text-on-surface-muted">
                This is sample data. No email or payment reminder has been sent.
              </p>
            ) : invoice.status === "DRAFT" ? (
              <p className="mt-xs font-body text-body-sm text-on-surface-muted">
                This draft has not been finalized or emailed.
              </p>
            ) : invoice.emailSentAt ? (
              <p className="mt-xs font-body text-body-sm text-on-surface-muted">
                Emailed to <span className="text-on-surface">{client.email}</span> on{" "}
                {displayDate(invoice.emailSentAt)}.
              </p>
            ) : (
              <>
                <p className="mt-xs font-body text-body-sm text-warning">
                  Finalized, but email delivery to {client.email} has not been confirmed.
                </p>
                {canManage ? <RetryEmailForm invoiceId={invoice.id} /> : null}
              </>
            )}
            {workspace?.companyName ? (
              <p className="mt-md border-t border-border pt-md font-body text-body-sm text-on-surface-muted">
                Issued by {workspace.companyName}
              </p>
            ) : null}
          </section>
        </aside>
      </main>
    </>
  );
}
