import { notFound } from "next/navigation";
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

function formatDate(date: string): string {
  return new Intl.DateTimeFormat(undefined, {
    dateStyle: "medium",
    timeZone: "UTC",
  }).format(new Date(`${date}T00:00:00Z`));
}

function statusLabel(status: string): string {
  return status === "PAID" ? "Paid" : status === "PARTIAL" ? "Partially paid" : status;
}

export default async function PublicInvoicePage({
  params,
  searchParams,
}: PublicInvoicePageProps) {
  const [{ token }, query] = await Promise.all([params, searchParams]);

  if (!/^[A-Za-z0-9_-]{43}$/.test(token)) {
    notFound();
  }

  const details = await getPublicInvoiceDetails(token);

  if (!details || !details.workspace) {
    notFound();
  }

  const { invoice, client, workspace, items, credits, creditTotalCents, balanceDueCents } =
    details;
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

  return (
    <main className="min-h-screen bg-slate-50 px-4 py-10 sm:px-6 lg:py-16">
      <div className="mx-auto max-w-4xl">
        <header className="mb-8 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            {workspace.logoUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={workspace.logoUrl}
                alt=""
                className="h-10 w-10 rounded object-contain"
              />
            ) : null}
            <div>
              <p className="text-sm font-semibold text-slate-950">{workspace.companyName}</p>
              {workspace.address ? (
                <p className="mt-1 whitespace-pre-line text-xs text-slate-500">
                  {workspace.address}
                </p>
              ) : null}
            </div>
          </div>
          <span className="rounded-full border border-slate-200 bg-white px-3 py-1 text-xs font-medium text-slate-700">
            {statusLabel(invoice.status)}
          </span>
        </header>

        <div className="grid gap-6 lg:grid-cols-[minmax(0,1.4fr)_minmax(300px,0.8fr)]">
          <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
            <div className="flex flex-wrap items-start justify-between gap-5 border-b border-slate-200 pb-6">
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.16em] text-slate-500">
                  Invoice
                </p>
                <h1 className="mt-2 text-2xl font-semibold tracking-tight text-slate-950">
                  {invoice.invoiceNumber}
                </h1>
              </div>
              <a
                href={`/api/pay/${encodeURIComponent(token)}/pdf`}
                className="rounded-md border border-slate-300 px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
              >
                Download PDF
              </a>
            </div>

            <div className="grid gap-5 border-b border-slate-200 py-6 text-sm sm:grid-cols-3">
              <div>
                <p className="text-xs font-medium text-slate-500">Billed to</p>
                <p className="mt-1 font-medium text-slate-900">{client.name}</p>
                <p className="mt-1 text-slate-600">{client.email}</p>
              </div>
              <div>
                <p className="text-xs font-medium text-slate-500">Issue date</p>
                <p className="mt-1 text-slate-900">{formatDate(invoice.issueDate)}</p>
              </div>
              <div>
                <p className="text-xs font-medium text-slate-500">Due date</p>
                <p className="mt-1 text-slate-900">{formatDate(invoice.dueDate)}</p>
              </div>
            </div>

            {invoice.poNumber ? (
              <p className="border-b border-slate-200 py-4 text-sm text-slate-600">
                Purchase order: <span className="font-medium text-slate-900">{invoice.poNumber}</span>
              </p>
            ) : null}

            <div className="overflow-x-auto">
              <table className="mt-5 w-full min-w-[480px] text-left text-sm">
                <thead className="text-xs uppercase tracking-wide text-slate-500">
                  <tr>
                    <th scope="col" className="pb-3 font-medium">Description</th>
                    <th scope="col" className="pb-3 text-right font-medium">Qty</th>
                    <th scope="col" className="pb-3 text-right font-medium">Rate</th>
                    <th scope="col" className="pb-3 text-right font-medium">Amount</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {items.map((item, index) => {
                    const line = calculated.items[index];
                    return (
                      <tr key={item.id}>
                        <td className="py-3 pr-3 font-medium text-slate-900">{item.description}</td>
                        <td className="py-3 text-right text-slate-600">
                          {formatQuantityForDisplay(item.quantity)}
                        </td>
                        <td className="py-3 text-right text-slate-600">
                          {formatCurrency(item.unitPriceCents, invoice.currency)}
                        </td>
                        <td className="py-3 text-right font-medium text-slate-900">
                          {formatCurrency(line.subtotalCents + line.taxCents, invoice.currency)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <dl className="ml-auto mt-6 max-w-sm space-y-3 border-t border-slate-200 pt-5 text-sm">
              <div className="flex justify-between gap-4 text-slate-600">
                <dt>Subtotal</dt>
                <dd>{formatCurrency(invoice.subtotalCents, invoice.currency)}</dd>
              </div>
              <div className="flex justify-between gap-4 text-slate-600">
                <dt>Tax</dt>
                <dd>{formatCurrency(invoice.taxCents, invoice.currency)}</dd>
              </div>
              {invoice.discountCents > 0 ? (
                <div className="flex justify-between gap-4 text-slate-600">
                  <dt>Discount</dt>
                  <dd>{formatCurrency(-invoice.discountCents, invoice.currency)}</dd>
                </div>
              ) : null}
              {invoice.amountPaidCents > 0 ? (
                <div className="flex justify-between gap-4 text-slate-600">
                  <dt>Payments</dt>
                  <dd>{formatCurrency(-invoice.amountPaidCents, invoice.currency)}</dd>
                </div>
              ) : null}
              {credits.length > 0 ? (
                <div className="flex justify-between gap-4 text-slate-600">
                  <dt>Credits issued</dt>
                  <dd>{formatCurrency(-creditTotalCents, invoice.currency)}</dd>
                </div>
              ) : null}
              <div className="flex justify-between gap-4 border-t border-slate-200 pt-3 text-base font-semibold text-slate-950">
                <dt>Balance due</dt>
                <dd>{formatCurrency(balanceDueCents, invoice.currency)}</dd>
              </div>
            </dl>

            {invoice.notes ? (
              <div className="mt-7 border-t border-slate-200 pt-5">
                <h2 className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                  Notes
                </h2>
                <p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-slate-700">
                  {invoice.notes}
                </p>
              </div>
            ) : null}
          </section>

          <aside className="h-fit rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
            <h2 className="text-lg font-semibold text-slate-950">Payment</h2>
            <p className="mt-2 text-sm leading-6 text-slate-600">
              {invoice.currency === "USD"
                ? "Pay securely by card or US bank account."
                : "Pay securely by card."}
            </p>

            {paymentRedirected ? (
              <p role="alert" className="mt-5 rounded-md bg-amber-50 p-3 text-sm text-amber-900">
                Your payment needs attention. Review the payment details and try again.
              </p>
            ) : null}

            {invoice.isDemo ? (
              <p className="mt-6 rounded-md bg-amber-50 p-4 text-sm leading-6 text-amber-950">
                This is sample data. Online payments are disabled for demo invoices.
              </p>
            ) : balanceDueCents === 0 || invoice.status === "PAID" ? (
              <p className="mt-6 rounded-md bg-emerald-50 p-4 text-sm leading-6 text-emerald-900">
                This invoice has been paid or has no remaining balance.
              </p>
            ) : publishableKey ? (
              <div className="mt-6">
                <PaymentForm token={token} publishableKey={publishableKey} />
              </div>
            ) : (
              <p role="alert" className="mt-6 text-sm leading-6 text-slate-600">
                Online payment is not configured. Please contact {workspace.companyName} for
                payment instructions.
              </p>
            )}
          </aside>
        </div>
      </div>
    </main>
  );
}
