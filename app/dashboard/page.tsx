import Link from "next/link";
import { connection } from "next/server";
import { desc, eq } from "drizzle-orm";
import {
  ArrowRight,
  ArrowUpRight,
  Ban,
  Banknote,
  CheckCircle2,
  Clock,
  FileText,
  Gauge,
  Mail,
  ReceiptText,
  RotateCcw,
  Send,
  Wallet,
} from "lucide-react";
import { db } from "@/db";
import { activityLogs, clients, invoices } from "@/db/schema";
import { InvoiceStatusBadge } from "@/components/invoice-status-badge";
import { OpenPaletteButton } from "@/components/open-palette-button";
import { OverviewAging, type AgingCurrencySeries } from "@/components/overview-aging";
import { PageHeader } from "@/components/page-header";
import { Button } from "@/components/ui/button";
import { AR_AGING_BUCKETS } from "@/lib/ar-calculations";
import { getArDashboardData } from "@/lib/ar-dashboard-data";
import { formatCurrency } from "@/lib/invoice-calculations";
import { MobileOverviewActions, OverviewActions } from "./overview-actions";

function formatShortDate(value: string | Date): string {
  const date = value instanceof Date ? value : new Date(`${value}T00:00:00.000Z`);
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "2-digit",
    timeZone: "UTC",
  }).format(date);
}

function formatMonthDay(value: string): string {
  return formatShortDate(value);
}

function formatActivityTime(value: Date): string {
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  }).format(value);
}

function metadataCents(metadata: Record<string, unknown>, key: string): bigint | null {
  const value = metadata[key];
  if (typeof value === "number" && Number.isSafeInteger(value)) return BigInt(value);
  if (typeof value === "string" && /^-?\d+$/.test(value)) return BigInt(value);
  return null;
}

function metadataString(metadata: Record<string, unknown>, key: string): string | null {
  const value = metadata[key];
  return typeof value === "string" ? value : null;
}

const bucketStyles: Record<string, { barClass: string; dotClass: string }> = {
  Current: { barClass: "bg-primary", dotClass: "bg-primary" },
  "1–30 days": { barClass: "bg-partial", dotClass: "bg-partial" },
  "31–60 days": { barClass: "bg-warning", dotClass: "bg-warning" },
  "61+ days": { barClass: "bg-overdue", dotClass: "bg-overdue" },
};

function MetricValues({
  values,
  valueClassName,
  emptyLabel,
}: {
  values: Array<{ currency: string; value: bigint }>;
  valueClassName?: string;
  emptyLabel?: string;
}) {
  if (values.length === 0) {
    return <p className={valueClassName}>{emptyLabel ?? "$0.00"}</p>;
  }

  return (
    <div className="space-y-xs">
      {values.map(({ currency, value }, index) => (
        <p
          key={currency}
          className={
            index === 0
              ? `tabular-nums ${
                  valueClassName ??
                  "font-headline text-display-lg-mobile text-on-surface lg:text-display-lg"
                }`
              : "font-mono text-mono-md tabular-nums text-on-surface-secondary"
          }
        >
          <span className="sr-only">{currency} </span>
          {formatCurrency(value, currency)}
        </p>
      ))}
    </div>
  );
}

function ActivityIcon({ eventType }: { eventType: string }) {
  const base = "flex size-8 shrink-0 items-center justify-center rounded-full";
  switch (eventType) {
    case "PAYMENT_RECEIVED":
      return (
        <span className={`${base} bg-success-tint text-on-success-tint`}>
          <CheckCircle2 aria-hidden="true" className="size-4" />
        </span>
      );
    case "PAYMENT_REFUNDED":
      return (
        <span className={`${base} bg-warning-tint text-on-warning-tint`}>
          <RotateCcw aria-hidden="true" className="size-4" />
        </span>
      );
    case "SENT":
      return (
        <span className={`${base} bg-primary-tint text-on-primary-tint`}>
          <Send aria-hidden="true" className="size-4" />
        </span>
      );
    case "CREDIT_NOTE_ISSUED":
      return (
        <span className={`${base} bg-warning-tint text-on-warning-tint`}>
          <ReceiptText aria-hidden="true" className="size-4" />
        </span>
      );
    case "DUNNING_SENT":
      return (
        <span className={`${base} bg-warning-tint text-on-warning-tint`}>
          <Mail aria-hidden="true" className="size-4" />
        </span>
      );
    case "VOIDED":
      return (
        <span className={`${base} bg-danger-tint text-on-danger-tint`}>
          <Ban aria-hidden="true" className="size-4" />
        </span>
      );
    default:
      return (
        <span className={`${base} bg-surface-secondary text-on-surface-secondary`}>
          <FileText aria-hidden="true" className="size-4" />
        </span>
      );
  }
}

function ActivityMessage({
  eventType,
  actor,
  metadata,
  invoiceNumber,
  invoiceTotalCents,
  currency,
}: {
  eventType: string;
  actor: string;
  metadata: Record<string, unknown>;
  invoiceNumber: string;
  invoiceTotalCents: bigint;
  currency: string;
}) {
  const actorLabel = actor === "system" ? "System" : actor;
  const invoiceRef = <span className="font-mono text-mono-sm">{invoiceNumber}</span>;

  switch (eventType) {
    case "PAYMENT_RECEIVED": {
      const amountCents = metadataCents(metadata, "amountCents") ?? invoiceTotalCents;
      const method = metadataString(metadata, "method");
      const methodLabel =
        method === "ACH"
          ? "Stripe ACH"
          : method === "CARD"
            ? "Stripe card"
            : "Manual payment";
      return (
        <>
          <span className="font-semibold">{methodLabel}</span> settled{" "}
          <span className="font-mono text-mono-sm">
            {formatCurrency(amountCents, currency)}
          </span>{" "}
          for {invoiceRef}
        </>
      );
    }
    case "PAYMENT_REFUNDED": {
      const refundedCents = metadataCents(metadata, "refundedCents") ?? BigInt(0);
      return (
        <>
          <span className="font-semibold">{actorLabel}</span> refunded{" "}
          <span className="font-mono text-mono-sm">
            {formatCurrency(refundedCents, currency)}
          </span>{" "}
          on {invoiceRef}
        </>
      );
    }
    case "CREDIT_NOTE_ISSUED": {
      const amountCents = metadataCents(metadata, "amountCents") ?? BigInt(0);
      return (
        <>
          <span className="font-semibold">{actorLabel}</span> issued credit note{" "}
          <span className="font-mono text-mono-sm">
            −{formatCurrency(amountCents, currency)}
          </span>{" "}
          on {invoiceRef}
        </>
      );
    }
    case "DUNNING_SENT":
      return (
        <>
          <span className="font-semibold">System</span> sent payment reminder for{" "}
          {invoiceRef}
        </>
      );
    case "VOIDED":
      return (
        <>
          <span className="font-semibold">{actorLabel}</span> voided {invoiceRef}
        </>
      );
    case "CREATED":
      return (
        <>
          <span className="font-semibold">{actorLabel}</span> created draft {invoiceRef} (
          <span className="font-mono text-mono-sm">
            {formatCurrency(invoiceTotalCents, currency)}
          </span>
          )
        </>
      );
    case "SENT":
    default:
      return (
        <>
          <span className="font-semibold">{actorLabel}</span> sent {invoiceRef} (
          <span className="font-mono text-mono-sm">
            {formatCurrency(invoiceTotalCents, currency)}
          </span>
          )
        </>
      );
  }
}

export default async function DashboardPage() {
  await connection();
  const [data, recentInvoices, recentActivity] = await Promise.all([
    getArDashboardData(),
    db
      .select({
        id: invoices.id,
        invoiceNumber: invoices.invoiceNumber,
        clientName: clients.name,
        status: invoices.status,
        issueDate: invoices.issueDate,
        dueDate: invoices.dueDate,
        totalCents: invoices.totalCents,
        amountPaidCents: invoices.amountPaidCents,
        currency: invoices.currency,
      })
      .from(invoices)
      .innerJoin(clients, eq(invoices.clientId, clients.id))
      .orderBy(desc(invoices.createdAt))
      .limit(6),
    db
      .select({
        id: activityLogs.id,
        actor: activityLogs.actor,
        eventType: activityLogs.eventType,
        metadataJson: activityLogs.metadataJson,
        createdAt: activityLogs.createdAt,
        invoiceNumber: invoices.invoiceNumber,
        invoiceTotalCents: invoices.totalCents,
        currency: invoices.currency,
        clientName: clients.name,
      })
      .from(activityLogs)
      .innerJoin(invoices, eq(invoices.id, activityLogs.invoiceId))
      .innerJoin(clients, eq(clients.id, invoices.clientId))
      .orderBy(desc(activityLogs.createdAt))
      .limit(5),
  ]);

  const overdueInvoices = data.invoices.filter((invoice) => invoice.daysPastDue > 0);
  const overdueCount = overdueInvoices.length;

  const series: AgingCurrencySeries[] = data.currencies.map((summary) => ({
    currency: summary.currency,
    outstandingCents: summary.outstandingCents.toString(),
    buckets: AR_AGING_BUCKETS.map((bucket) => {
      const amountCents = summary.aging[bucket];
      const percent =
        summary.outstandingCents === BigInt(0)
          ? 0
          : Number((amountCents * BigInt(10_000)) / summary.outstandingCents) / 100;
      return {
        bucket,
        amountCents: amountCents.toString(),
        percent,
        barClass: bucketStyles[bucket].barClass,
        dotClass: bucketStyles[bucket].dotClass,
        shortLabel: bucket,
      };
    }),
    invoices: data.invoices
      .filter((invoice) => invoice.currency === summary.currency)
      .map((invoice) => ({
        id: invoice.invoiceId,
        invoiceNumber: invoice.invoiceNumber,
        clientName: invoice.clientName,
        balanceDueCents: invoice.balanceDueCents.toString(),
        daysPastDue: invoice.daysPastDue,
        agingBucket: invoice.agingBucket,
      })),
  }));

  const outstandingValues = data.currencies.map((summary) => ({
    currency: summary.currency,
    value: summary.outstandingCents,
  }));
  const overdueValues = data.currencies.map((summary) => ({
    currency: summary.currency,
    value: summary.overdueCents,
  }));
  const collectedValues = data.currencies.map((summary) => ({
    currency: summary.currency,
    value: summary.collectedThisMonthCents,
  }));
  const averageDays =
    data.averageDaysToPay === null ? "—" : data.averageDaysToPay.toFixed(1);

  return (
    <>
      <PageHeader
        title="Overview"
        subtitle="Last updated just now"
        actions={
          <>
            <OpenPaletteButton />
            <OverviewActions />
          </>
        }
      />

      <main className="flex flex-col gap-lg p-lg lg:gap-2xl lg:p-2xl">
        <MobileOverviewActions />

        <section aria-label="Key receivables metrics" className="grid grid-cols-2 gap-md lg:grid-cols-4 lg:gap-lg">
          <article className="col-span-2 flex h-full flex-col justify-between gap-sm rounded-lg border border-border bg-surface p-lg lg:col-span-1 lg:p-xl">
            <header className="flex items-center justify-between gap-md">
              <h2 className="font-label text-label-md text-on-surface-muted">
                Total outstanding AR
              </h2>
              <Wallet aria-hidden="true" className="size-4 shrink-0 text-on-surface-muted" />
            </header>
            <MetricValues values={outstandingValues} />
            <p className="font-body text-body-sm text-on-surface-muted">
              Open balances net of payments and credits
            </p>
          </article>

          <article className="flex h-full flex-col justify-between gap-sm rounded-lg border border-border bg-surface p-md sm:p-lg lg:p-xl">
            <header className="flex items-center justify-between gap-sm">
              <h2 className="font-label text-label-sm text-on-surface-muted lg:text-label-md">
                Overdue balance
              </h2>
              <Clock aria-hidden="true" className="size-4 shrink-0 text-overdue" />
            </header>
            <MetricValues
              values={overdueValues}
              valueClassName="font-mono text-mono-md tabular-nums text-overdue sm:text-mono-lg lg:font-headline lg:text-display-lg"
            />
            <div className="flex flex-wrap items-center gap-xs">
              <span className="font-label text-label-sm text-overdue">
                {overdueCount} invoice{overdueCount === 1 ? "" : "s"}
              </span>
              <span className="hidden font-body text-body-sm text-on-surface-muted sm:inline">
                past due date
              </span>
            </div>
          </article>

          <article className="flex h-full flex-col justify-between gap-sm rounded-lg border border-border bg-surface p-md sm:p-lg lg:p-xl">
            <header className="flex items-center justify-between gap-sm">
              <h2 className="font-label text-label-sm text-on-surface-muted lg:text-label-md">
                Collected this month
              </h2>
              <Banknote aria-hidden="true" className="size-4 shrink-0 text-success" />
            </header>
            <MetricValues
              values={collectedValues}
              valueClassName="font-mono text-mono-md tabular-nums text-on-surface sm:text-mono-lg lg:font-headline lg:text-display-lg"
            />
            <p className="hidden font-body text-body-sm text-on-surface-muted sm:block">
              Payments received less refunds recorded this month
            </p>
          </article>

          <article className="col-span-2 flex h-full flex-col justify-between gap-sm rounded-lg border border-border bg-surface p-md sm:p-lg lg:col-span-1 lg:p-xl">
            <header className="flex items-center justify-between gap-sm">
              <h2 className="font-label text-label-sm text-on-surface-muted lg:text-label-md">
                Average days to pay
              </h2>
              <Gauge aria-hidden="true" className="size-4 shrink-0 text-on-surface-muted" />
            </header>
            <p className="font-mono text-mono-lg tabular-nums text-on-surface lg:font-headline lg:text-display-lg">
              {averageDays}
              {data.averageDaysToPay !== null ? (
                <span className="ml-1 font-body text-body-lg font-normal text-on-surface-muted">
                  days
                </span>
              ) : null}
            </p>
            <p className="font-body text-body-sm text-on-surface-muted">
              Issue-to-settlement time for paid invoices
            </p>
          </article>
        </section>

        <section className="rounded-lg border border-border bg-surface p-lg lg:p-xl">
          <div className="mb-lg lg:mb-xl">
            <h2 className="font-headline text-headline-sm text-on-surface">
              Accounts receivable aging
            </h2>
            <p className="mt-xs font-body text-body-sm text-on-surface-muted">
              Click any aging bucket to inspect outstanding invoices and balances. As of{" "}
              {data.asOfDate}.
            </p>
          </div>
          <OverviewAging series={series} />
        </section>

        <div className="grid grid-cols-1 items-start gap-lg lg:gap-2xl xl:grid-cols-12">
          <section className="flex flex-col gap-md md:hidden" aria-label="Recent invoices">
            <div className="flex items-center justify-between gap-md">
              <h2 className="font-title text-title-md text-on-surface">Recent invoices</h2>
              <Link
                href="/dashboard/invoices"
                className="font-label text-label-sm text-primary transition-colors duration-state-change hover:text-primary-hover"
              >
                View all
              </Link>
            </div>
            {recentInvoices.length === 0 ? (
              <div className="rounded-lg border border-border bg-surface p-lg text-center">
                <p className="font-title text-title-sm text-on-surface">No invoices yet</p>
                <p className="mt-xs font-body text-body-sm text-on-surface-muted">
                  Create your first invoice to start tracking receivables.
                </p>
              </div>
            ) : (
              <div className="flex flex-col gap-md">
                {recentInvoices.map((invoice) => (
                  <Link
                    key={invoice.id}
                    href={`/dashboard/invoices/${invoice.id}`}
                    className="flex flex-col gap-sm rounded-lg border border-border bg-surface p-lg transition-colors duration-state-change active:bg-surface-secondary"
                  >
                    <div className="flex items-center justify-between gap-md">
                      <span className="font-mono text-mono-md text-on-surface">
                        {invoice.invoiceNumber}
                      </span>
                      <InvoiceStatusBadge status={invoice.status} />
                    </div>
                    <div className="flex items-baseline justify-between gap-md">
                      <span className="min-w-0 truncate font-body text-body-md text-on-surface-secondary">
                        {invoice.clientName}
                      </span>
                      <span
                        className={`shrink-0 font-mono text-mono-md tabular-nums ${
                          invoice.status === "OVERDUE" ? "text-overdue" : "text-on-surface"
                        }`}
                      >
                        {formatCurrency(invoice.totalCents, invoice.currency)}
                      </span>
                    </div>
                    <p
                      className={`font-body text-body-sm ${
                        invoice.status === "OVERDUE"
                          ? "text-overdue"
                          : "text-on-surface-muted"
                      }`}
                    >
                      {invoice.amountPaidCents > 0 &&
                      invoice.status !== "PAID" &&
                      invoice.status !== "VOID"
                        ? `${formatCurrency(invoice.amountPaidCents, invoice.currency)} paid · `
                        : ""}
                      Due {formatShortDate(invoice.dueDate)},{" "}
                      {invoice.dueDate.slice(0, 4)}
                    </p>
                  </Link>
                ))}
              </div>
            )}
          </section>

          <section className="hidden overflow-hidden rounded-lg border border-border bg-surface md:block xl:col-span-7">
            <header className="flex flex-wrap items-center justify-between gap-sm border-b border-border px-lg py-lg lg:px-xl">
              <h2 className="font-headline text-headline-sm text-on-surface">
                Recent invoices
              </h2>
              <Link
                href="/dashboard/invoices"
                className="inline-flex items-center gap-xs font-label text-label-md text-primary transition-colors duration-state-change hover:text-primary-hover"
              >
                View all invoices
                <ArrowRight aria-hidden="true" className="size-4" />
              </Link>
            </header>

            {recentInvoices.length === 0 ? (
              <div className="px-lg py-12 text-center">
                <p className="font-title text-title-sm text-on-surface">No invoices yet</p>
                <p className="mt-xs font-body text-body-sm text-on-surface-muted">
                  Create your first invoice to start tracking receivables.
                </p>
              </div>
            ) : (
              <>
                <div className="hidden overflow-x-auto md:block">
                  <table className="w-full border-collapse text-left">
                    <thead className="border-b border-border bg-surface-secondary">
                      <tr>
                        {["Invoice", "Client", "Status", "Issued", "Due", "Amount"].map(
                          (label) => (
                            <th
                              key={label}
                              scope="col"
                              className={`whitespace-nowrap px-lg py-md font-label text-label-sm text-on-surface-secondary ${
                                label === "Amount" ? "text-right" : ""
                              }`}
                            >
                              {label}
                            </th>
                          ),
                        )}
                        <th scope="col" className="w-10 px-md py-md">
                          <span className="sr-only">Open</span>
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border">
                      {recentInvoices.map((invoice) => (
                        <tr
                          key={invoice.id}
                          className="transition-colors duration-state-change hover:bg-surface-secondary"
                        >
                          <td className="whitespace-nowrap px-lg py-md">
                            <Link
                              href={`/dashboard/invoices/${invoice.id}`}
                              className="font-mono text-mono-sm tabular-nums text-on-surface hover:text-primary"
                            >
                              {invoice.invoiceNumber}
                            </Link>
                          </td>
                          <td className="whitespace-nowrap px-lg py-md font-body text-body-sm text-on-surface">
                            {invoice.clientName}
                          </td>
                          <td className="whitespace-nowrap px-lg py-md">
                            <InvoiceStatusBadge status={invoice.status} />
                          </td>
                          <td className="whitespace-nowrap px-lg py-md font-mono text-mono-sm tabular-nums text-on-surface-muted">
                            {formatShortDate(invoice.issueDate)}
                          </td>
                          <td
                            className={`whitespace-nowrap px-lg py-md font-mono text-mono-sm tabular-nums ${
                              invoice.status === "OVERDUE"
                                ? "text-overdue"
                                : "text-on-surface-muted"
                            }`}
                          >
                            {formatMonthDay(invoice.dueDate)}
                          </td>
                          <td className="whitespace-nowrap px-lg py-md text-right font-mono text-mono-sm tabular-nums text-on-surface">
                            {formatCurrency(invoice.totalCents, invoice.currency)}
                          </td>
                          <td className="px-md py-md text-right">
                            <Link
                              href={`/dashboard/invoices/${invoice.id}`}
                              aria-label={`Open ${invoice.invoiceNumber}`}
                              className="inline-flex size-8 items-center justify-center rounded text-on-surface-muted transition-colors duration-state-change hover:bg-surface hover:text-on-surface"
                            >
                              <ArrowUpRight aria-hidden="true" className="size-4" />
                            </Link>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

              </>
            )}
          </section>

          <section className="overflow-hidden rounded-lg border border-border bg-surface xl:col-span-5">
            <header className="flex flex-wrap items-center justify-between gap-sm border-b border-border px-lg py-lg lg:px-xl">
              <h2 className="font-headline text-headline-sm text-on-surface">
                Recent activity
              </h2>
              <span className="font-label text-label-sm text-on-surface-muted">
                Live ledger
              </span>
            </header>

            {recentActivity.length === 0 ? (
              <div className="px-lg py-12 text-center">
                <p className="font-title text-title-sm text-on-surface">No activity yet</p>
                <p className="mt-xs font-body text-body-sm text-on-surface-muted">
                  Invoice events will appear here as your team works.
                </p>
              </div>
            ) : (
              <ul className="divide-y divide-border">
                {recentActivity.map((entry) => (
                  <li key={entry.id} className="flex items-start gap-md p-lg">
                    <ActivityIcon eventType={entry.eventType} />
                    <div className="min-w-0 flex-1">
                      <p className="font-body text-body-sm text-on-surface">
                        <ActivityMessage
                          eventType={entry.eventType}
                          actor={entry.actor}
                          metadata={entry.metadataJson}
                          invoiceNumber={entry.invoiceNumber}
                          invoiceTotalCents={BigInt(entry.invoiceTotalCents)}
                          currency={entry.currency}
                        />
                      </p>
                      <p className="mt-xs font-body text-body-sm text-on-surface-muted">
                        {entry.clientName} · {formatActivityTime(entry.createdAt)}
                      </p>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-md">
          <p className="font-body text-body-sm text-on-surface-muted">
            Amounts remain in their invoice currencies; no exchange-rate conversion is applied.
          </p>
          <Button asChild variant="link" size="sm" className="px-0">
            <Link href="/api/dashboard/aging.csv">Download aging CSV</Link>
          </Button>
        </div>
      </main>
    </>
  );
}
