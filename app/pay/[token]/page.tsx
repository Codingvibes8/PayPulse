import {
  CheckCircle2,
  CircleAlert,
  Download,
  LinkOff,
  Lock,
  Zap,
} from "lucide-react";
import { InvoiceStatusBadge } from "@/components/invoice-status-badge";
import { PaymentForm } from "./payment-form";
import { getPublicInvoiceDetails } from "@/lib/invoice-data";
import {
  calculateInvoice,
  formatCentsInput,
  formatCurrency,
  formatQuantityForDisplay,
  isSupportedCurrency,
} from "@/lib/invoice-calculations";

type PublicInvoicePageProps = {
  params: Promise<{ token: string }>;
  searchParams: Promise<{ payment_intent?: string | string[]; redirect_status?: string | string[] }>;
};

export const instant = false;

function formatDate(date: string | Date): string {
  const parsed = date instanceof Date ? date : new Date(`${date}T00:00:00Z`);
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "2-digit",
    year: "numeric",
    timeZone: "UTC",
  }).format(parsed);
}

function ExpiredPortal() {
  return (
    <div className="flex min-h-dvh flex-col bg-background text-on-surface">
      <header className="flex items-center justify-between border-b border-border bg-surface px-lg py-md sm:px-2xl">
        <div className="flex items-center gap-sm">
          <span className="flex size-8 shrink-0 items-center justify-center rounded bg-primary text-on-primary">
            <Zap aria-hidden="true" className="size-4" />
          </span>
          <div>
            <p className="font-title text-title-sm leading-tight text-on-surface">PayPulse</p>
            <p className="font-body text-body-sm leading-tight text-on-surface-muted">
              Secure payment portal
            </p>
          </div>
        </div>
      </header>
      <main className="mx-auto flex w-full max-w-md flex-1 flex-col gap-lg p-lg sm:p-xl">
        <section className="rounded-lg border border-border bg-surface p-xl text-center sm:p-2xl">
          <div className="mx-auto mb-md flex size-12 items-center justify-center rounded-full bg-surface-secondary text-on-surface-secondary">
            <LinkOff aria-hidden="true" className="size-6" />
          </div>
          <h1 className="mb-xs font-headline text-headline-sm text-on-surface">
            Payment link expired
          </h1>
          <p className="font-body text-body-sm text-on-surface-muted">
            This public link is no longer valid. Contact the business for an updated invoice
            link.
          </p>
        </section>
      </main>
    </div>
  );
}

export default async function PublicInvoicePage({
  params,
  searchParams,
}: PublicInvoicePageProps) {
  const [{ token }, query] = await Promise.all([params, searchParams]);

  if (!/^[A-Za-z0-9_-]{43}$/.test(token)) {
    return <ExpiredPortal />;
  }

  const details = await getPublicInvoiceDetails(token);

  if (!details || !details.workspace) {
    return <ExpiredPortal />;
  }

  const {
    invoice,
    client,
    workspace,
    items,
    credits,
    payments,
    creditTotalCents,
    balanceDueCents,
  } = details;

  if (!isSupportedCurrency(invoice.currency)) {
    throw new Error(`Unsupported invoice currency: ${invoice.currency}`);
  }

  const calculated = calculateInvoice({
    items: items.map((item) => ({
      description: item.description,
      quantity: item.quantity,
      unitPrice: formatCentsInput(item.unitPriceCents),
      taxRate: (item.taxRateBps / 100).toFixed(2),
    })),
    discount: "0",
  });

  if (!calculated.success) {
    throw new Error(`Unable to calculate public invoice lines: ${calculated.message}`);
  }

  const publishableKey = process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY;
  const paymentRedirected =
    typeof query.payment_intent === "string" &&
    typeof query.redirect_status === "string" &&
    query.redirect_status !== "succeeded";
  const isOverdue = invoice.status === "OVERDUE";
  const isPaid = invoice.status === "PAID" || balanceDueCents === 0;
  const latestPayment = payments[0];
  const supportsBankAccount = invoice.currency === "USD";

  return (
    <div className="flex min-h-dvh flex-col bg-background text-on-surface">
      {/* Branded company header */}
      <header className="flex items-center justify-between gap-md border-b border-border bg-surface px-lg py-md sm:px-2xl">
        <div className="flex min-w-0 items-center gap-sm">
          {workspace.logoUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={workspace.logoUrl}
              alt=""
              className="size-8 shrink-0 rounded bg-surface object-contain"
            />
          ) : (
            <span className="flex size-8 shrink-0 items-center justify-center rounded bg-primary text-on-primary">
              <Zap aria-hidden="true" className="size-4" />
            </span>
          )}
          <div className="min-w-0">
            <p className="truncate font-title text-title-sm leading-tight text-on-surface">
              {workspace.companyName}
            </p>
            <p className="font-body text-body-sm leading-tight text-on-surface-muted">
              via PayPulse
            </p>
          </div>
        </div>
        <a
          href={`/api/pay/${encodeURIComponent(token)}/pdf`}
          className="inline-flex h-9 shrink-0 items-center gap-xs rounded border border-border bg-surface px-md font-label text-label-sm text-on-surface transition-colors duration-state-change hover:bg-surface-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/30"
        >
          <Download aria-hidden="true" className="size-4" />
          <span className="sm:hidden">PDF</span>
          <span className="hidden sm:inline">Download PDF</span>
        </a>
      </header>

      <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col gap-lg p-lg sm:p-xl">
        {isPaid ? (
          <section className="mx-auto w-full max-w-lg rounded-lg border border-border bg-surface p-xl text-center sm:p-2xl">
            <div className="mx-auto mb-md flex size-12 items-center justify-center rounded-full bg-success-tint text-on-success-tint">
              <CheckCircle2 aria-hidden="true" className="size-6" />
            </div>
            <h1 className="mb-xs font-headline text-headline-sm text-on-surface">
              {invoice.amountPaidCents > 0 ? "Payment received" : "No balance due"}
            </h1>
            <p className="mb-lg font-body text-body-sm text-on-surface-muted">
              {invoice.amountPaidCents > 0 ? (
                <>
                  Thank you. Invoice{" "}
                  <span className="font-mono text-mono-sm text-on-surface">
                    {invoice.invoiceNumber}
                  </span>{" "}
                  is paid in full.
                </>
              ) : (
                <>
                  Invoice{" "}
                  <span className="font-mono text-mono-sm text-on-surface">
                    {invoice.invoiceNumber}
                  </span>{" "}
                  has no remaining balance.
                </>
              )}
            </p>
            {latestPayment ? (
              <div className="flex items-center justify-between gap-md rounded border border-border bg-surface-secondary p-md text-left">
                <span className="font-body text-body-sm text-on-surface-secondary">
                  Receipt #
                </span>
                <span className="font-mono text-mono-sm text-on-surface">
                  RCPT-{latestPayment.id.slice(0, 8).toUpperCase()}
                </span>
              </div>
            ) : null}
          </section>
        ) : (
          <div className="grid grid-cols-1 items-start gap-lg lg:grid-cols-12 lg:gap-xl">
            <div className="flex min-w-0 flex-col gap-lg lg:col-span-7">
            {isOverdue ? (
              <div className="flex items-start gap-sm rounded-lg border border-overdue/20 bg-overdue-tint p-md">
                <CircleAlert
                  aria-hidden="true"
                  className="mt-0.5 size-4 shrink-0 text-overdue"
                />
                <p className="font-body text-body-sm text-on-overdue-tint">
                  This invoice is past due ({formatDate(invoice.dueDate)}). Please submit
                  payment to avoid service interruption.
                </p>
              </div>
            ) : null}

            {/* Balance summary */}
            <section className="flex flex-col gap-md rounded-lg border border-border bg-surface p-lg sm:p-xl">
              <div className="flex flex-wrap items-center justify-between gap-sm">
                <div className="flex min-w-0 flex-wrap items-center gap-sm">
                  <span className="font-mono text-mono-md text-on-surface">
                    {invoice.invoiceNumber}
                  </span>
                  {invoice.poNumber ? (
                    <span className="font-mono text-mono-sm text-on-surface-muted">
                      PO {invoice.poNumber}
                    </span>
                  ) : null}
                </div>
                <InvoiceStatusBadge status={invoice.status} />
              </div>

              <div>
                <p className="font-label text-label-sm text-on-surface-muted">
                  Remaining Balance
                </p>
                <p className="mt-xs font-headline text-display-lg-mobile tabular-nums text-on-surface">
                  {formatCurrency(balanceDueCents, invoice.currency)}
                </p>
              </div>

              <div className="grid grid-cols-2 gap-md border-t border-border pt-md">
                <div className="min-w-0">
                  <p className="font-label text-label-sm text-on-surface-muted">Bill To</p>
                  <p className="mt-xs break-words font-body text-body-sm text-on-surface">
                    {client.name}
                  </p>
                </div>
                <div className="min-w-0 text-right">
                  <p className="font-label text-label-sm text-on-surface-muted">Due Date</p>
                  <p
                    className={
                      isOverdue
                        ? "mt-xs font-mono text-mono-sm text-overdue"
                        : "mt-xs font-mono text-mono-sm text-on-surface"
                    }
                  >
                    {formatDate(invoice.dueDate)}
                  </p>
                </div>
              </div>
            </section>

            {/* Itemized breakdown */}
            <section className="flex flex-col gap-md rounded-lg border border-border bg-surface p-lg sm:p-xl">
              <h2 className="font-title text-title-sm text-on-surface">Invoice Summary</h2>
              <div className="flex flex-col gap-sm border-b border-border pb-md">
                {items.map((item, index) => {
                  const line = calculated.items[index];
                  const lineAmount = line.subtotalCents + line.taxCents;
                  const showUnitBreakdown =
                    Number(item.quantity) !== 1 || item.taxRateBps > 0;
                  return (
                    <div key={item.id} className="flex justify-between gap-md sm:gap-lg">
                      <div className="min-w-0">
                        <p className="break-words font-body text-body-sm text-on-surface-muted">
                          {item.description}
                        </p>
                        {showUnitBreakdown ? (
                          <p className="mt-xs font-mono text-mono-sm text-on-surface-muted">
                            {formatQuantityForDisplay(item.quantity)} ×{" "}
                            {formatCurrency(item.unitPriceCents, invoice.currency)}
                            {item.taxRateBps > 0
                              ? ` · ${(item.taxRateBps / 100).toFixed(2)}% tax`
                              : ""}
                          </p>
                        ) : null}
                      </div>
                      <span className="shrink-0 font-mono text-mono-sm tabular-nums text-on-surface">
                        {formatCurrency(lineAmount, invoice.currency)}
                      </span>
                    </div>
                  );
                })}
              </div>

              <div className="flex flex-col gap-xs">
                {invoice.discountCents > 0 || invoice.taxCents > 0 ? (
                  <>
                    <div className="flex justify-between gap-md">
                      <span className="font-body text-body-sm text-on-surface-muted">
                        Subtotal
                      </span>
                      <span className="font-mono text-mono-sm tabular-nums text-on-surface">
                        {formatCurrency(invoice.subtotalCents, invoice.currency)}
                      </span>
                    </div>
                    {invoice.discountCents > 0 ? (
                      <div className="flex justify-between gap-md">
                        <span className="font-body text-body-sm text-on-surface-muted">
                          Discount
                        </span>
                        <span className="font-mono text-mono-sm tabular-nums text-success">
                          −{formatCurrency(invoice.discountCents, invoice.currency)}
                        </span>
                      </div>
                    ) : null}
                    {invoice.taxCents > 0 ? (
                      <div className="flex justify-between gap-md">
                        <span className="font-body text-body-sm text-on-surface-muted">
                          Tax
                        </span>
                        <span className="font-mono text-mono-sm tabular-nums text-on-surface">
                          {formatCurrency(invoice.taxCents, invoice.currency)}
                        </span>
                      </div>
                    ) : null}
                  </>
                ) : null}
                <div className="flex justify-between gap-md">
                  <span className="font-body text-body-sm text-on-surface-muted">Total</span>
                  <span className="font-mono text-mono-sm tabular-nums text-on-surface">
                    {formatCurrency(invoice.totalCents, invoice.currency)}
                  </span>
                </div>
                {invoice.amountPaidCents > 0 ? (
                  <div className="flex justify-between gap-md">
                    <span className="font-body text-body-sm text-on-surface-muted">
                      Amount paid
                    </span>
                    <span className="font-mono text-mono-sm tabular-nums text-success">
                      −{formatCurrency(invoice.amountPaidCents, invoice.currency)}
                    </span>
                  </div>
                ) : null}
                {credits.length > 0 ? (
                  <div className="flex justify-between gap-md">
                    <span className="font-body text-body-sm text-on-surface-muted">
                      Credits
                    </span>
                    <span className="font-mono text-mono-sm tabular-nums text-success">
                      −{formatCurrency(creditTotalCents, invoice.currency)}
                    </span>
                  </div>
                ) : null}
                <div className="flex justify-between gap-md border-t border-border pt-xs">
                  <span className="font-title text-title-sm text-on-surface">Total due</span>
                  <span className="font-mono text-mono-md tabular-nums text-on-surface">
                    {formatCurrency(balanceDueCents, invoice.currency)}
                  </span>
                </div>
              </div>

              {invoice.notes ? (
                <div className="border-t border-border pt-md">
                  <p className="mb-xs font-label text-label-xs uppercase tracking-wider text-on-surface-muted">
                    Notes
                  </p>
                  <p className="whitespace-pre-line font-body text-body-sm text-on-surface-secondary">
                    {invoice.notes}
                  </p>
                </div>
              ) : null}
            </section>

            </div>

            {/* Pay now */}
            <div className="min-w-0 lg:sticky lg:top-lg lg:col-span-5">
            <section className="flex flex-col gap-lg rounded-lg border border-border bg-surface p-lg sm:p-xl">
              <div className="flex flex-wrap items-center justify-between gap-sm">
                <h2 className="font-title text-title-md text-on-surface">Pay Now</h2>
                <span className="inline-flex items-center gap-xs text-on-surface-muted">
                  <Lock aria-hidden="true" className="size-3.5" />
                  <span className="font-label text-label-sm">Secured by Stripe</span>
                </span>
              </div>

              {invoice.isDemo ? (
                <p className="rounded border border-warning/20 bg-warning-tint p-md font-body text-body-sm text-on-warning-tint">
                  This is sample data. Online payments are disabled for demo invoices.
                </p>
              ) : publishableKey ? (
                <>
                  {paymentRedirected ? (
                    <p
                      role="alert"
                      className="rounded border border-warning/20 bg-warning-tint px-md py-sm font-body text-body-sm text-on-warning-tint"
                    >
                      Your payment needs attention. Review the payment details and try again.
                    </p>
                  ) : null}
                  <PaymentForm
                    token={token}
                    publishableKey={publishableKey}
                    amountLabel={formatCurrency(balanceDueCents, invoice.currency)}
                  />
                  <p className="text-center font-body text-body-sm text-on-surface-muted">
                    {supportsBankAccount
                      ? "Supports Visa, Mastercard, Amex, and US ACH bank transfers."
                      : "Supports Visa, Mastercard, and Amex."}
                  </p>
                </>
              ) : (
                <p
                  role="alert"
                  className="rounded border border-border bg-surface-secondary p-md font-body text-body-sm text-on-surface-secondary"
                >
                  Online payment is not configured. Please contact {workspace.companyName} for
                  payment instructions.
                </p>
              )}
            </section>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
