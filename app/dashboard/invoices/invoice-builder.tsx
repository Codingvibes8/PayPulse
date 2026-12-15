"use client";

import { useActionState, useMemo, useState, type ReactNode } from "react";
import Link from "next/link";
import { ArrowLeft, Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useCanManageDashboard } from "@/components/dashboard-permissions";
import type { Client, Invoice, InvoiceItem, WorkspaceSettings } from "@/db/schema";
import { initialActionState } from "@/lib/action-state";
import {
  calculateInvoice,
  formatCurrency,
  formatCentsInput,
  formatQuantityForDisplay,
  type InvoiceLineInput,
} from "@/lib/invoice-calculations";
import { saveInvoiceAction } from "./actions";

type InvoiceBuilderProps = {
  clients: Client[];
  settings: WorkspaceSettings;
  invoice?: Invoice;
  initialItems?: InvoiceItem[];
};

type EditableLine = InvoiceLineInput & { id: string };

function newLine(): EditableLine {
  return { id: crypto.randomUUID(), description: "", quantity: "1", unitPrice: "0.00", taxRate: "0" };
}

function addDays(date: string, days: number): string {
  const result = new Date(`${date}T00:00:00.000Z`);

  if (Number.isNaN(result.valueOf())) {
    return "";
  }

  result.setUTCDate(result.getUTCDate() + days);
  return result.toISOString().slice(0, 10);
}

function termDays(terms: Client["paymentTerms"]): number {
  return terms === "NET_7" ? 7 : terms === "NET_15" ? 15 : 30;
}

function lineItemsFromDatabase(items: InvoiceItem[] | undefined): EditableLine[] {
  if (!items?.length) {
    return [newLine()];
  }

  return items.map((item) => ({
    id: item.id,
    description: item.description,
    quantity: item.quantity,
    unitPrice: formatCentsInput(item.unitPriceCents),
    taxRate: (item.taxRateBps / 100).toFixed(2),
  }));
}

function SummaryRow({
  label,
  cents,
  currency,
  emphasis = false,
}: {
  label: string;
  cents: number;
  currency: string;
  emphasis?: boolean;
}) {
  return (
    <div className={`flex items-center justify-between gap-4 ${emphasis ? "border-t border-border pt-3 font-semibold" : ""}`}>
      <span className={emphasis ? "text-foreground" : "text-muted-foreground"}>{label}</span>
      <span className="tabular-nums">{formatCurrency(cents, currency)}</span>
    </div>
  );
}

export function InvoiceBuilder({
  clients,
  settings,
  invoice,
  initialItems,
}: InvoiceBuilderProps) {
  const canManage = useCanManageDashboard();
  const [state, formAction, isPending] = useActionState(saveInvoiceAction, initialActionState);
  const today = new Date().toISOString().slice(0, 10);
  const [clientId, setClientId] = useState(invoice?.clientId ?? clients[0]?.id ?? "");
  const [issueDate, setIssueDate] = useState(invoice?.issueDate ?? today);
  const [dueDateOverride, setDueDateOverride] = useState(invoice?.dueDate ?? "");
  const [poNumber, setPoNumber] = useState(invoice?.poNumber ?? "");
  const [notes, setNotes] = useState(invoice?.notes ?? "");
  const [discount, setDiscount] = useState(formatCentsInput(invoice?.discountCents ?? 0));
  const [items, setItems] = useState(() => lineItemsFromDatabase(initialItems));
  const selectedClient = clients.find((client) => client.id === clientId);
  const calculation = useMemo(() => calculateInvoice({ items, discount }), [discount, items]);
  const currency = invoice?.currency ?? settings.defaultCurrency;
  const dueDate = dueDateOverride || (selectedClient ? addDays(issueDate, termDays(selectedClient.paymentTerms)) : "");

  function updateLine(index: number, patch: Partial<InvoiceLineInput>) {
    setItems((current) =>
      current.map((item, currentIndex) =>
        currentIndex === index ? { ...item, ...patch } : item,
      ),
    );
  }

  const previewNumber =
    invoice?.invoiceNumber ??
    `${settings.invoicePrefix}-${String(settings.nextInvoiceNumber).padStart(4, "0")}`;
  const formDisabled = isPending || !canManage || Boolean(state.invoiceId);

  return (
    <main className="min-h-screen bg-background px-5 py-8 text-foreground sm:px-8 lg:px-10">
      <div className="mx-auto w-full max-w-[1500px]">
        <div className="mb-7 flex flex-wrap items-end justify-between gap-4">
          <div>
            <Link
              href="/dashboard/invoices"
              className="inline-flex items-center gap-2 text-sm text-muted-foreground transition-colors hover:text-foreground"
            >
              <ArrowLeft aria-hidden="true" className="size-4" />
              Invoices
            </Link>
            <p className="mt-5 font-mono text-xs uppercase tracking-[0.18em] text-muted-foreground">
              {invoice ? "Draft invoice" : "New receivable"}
            </p>
            <h1 className="mt-2 font-display text-3xl font-semibold tracking-tight">
              {invoice ? `Edit ${invoice.invoiceNumber}` : "Build an invoice"}
            </h1>
          </div>
          <p className="rounded-md border border-border bg-card px-3 py-2 font-mono text-xs text-muted-foreground">
            {previewNumber}
          </p>
        </div>

        <form action={formAction}>
          <input type="hidden" name="id" value={invoice?.id ?? ""} />
          <input
            type="hidden"
            name="items"
            value={JSON.stringify(
              items.map(({ description, quantity, unitPrice, taxRate }) => ({
                description,
                quantity,
                unitPrice,
                taxRate,
              })),
            )}
          />
          <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,0.95fr)_minmax(28rem,1.05fr)]">
            <section className="min-w-0 space-y-5">
              <fieldset disabled={formDisabled} className="space-y-5">
                <div className="rounded-lg border border-border bg-card p-5 sm:p-6">
                  <div className="mb-5">
                    <h2 className="font-display text-lg font-semibold">Invoice details</h2>
                    <p className="mt-1 text-sm text-muted-foreground">Choose the billing contact and payment dates.</p>
                  </div>
                  <div className="grid gap-4 sm:grid-cols-2">
                    <Field label="Bill to" name="clientId" required className="sm:col-span-2">
                      <select
                        id="clientId"
                        name="clientId"
                        value={clientId}
                        onChange={(event) => {
                          const nextClientId = event.target.value;
                          setClientId(nextClientId);
                          if (clients.some((client) => client.id === nextClientId)) {
                            setDueDateOverride("");
                          }
                        }}
                        required
                        className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm outline-none focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/20"
                      >
                        {clients.map((client) => (
                          <option key={client.id} value={client.id}>
                            {client.name} · {client.email}
                          </option>
                        ))}
                      </select>
                    </Field>
                    <Field label="Issue date" name="issueDate" required>
                      <Input
                        id="issueDate"
                        name="issueDate"
                        type="date"
                        value={issueDate}
                        onChange={(event) => {
                          setIssueDate(event.target.value);
                          setDueDateOverride("");
                        }}
                        required
                      />
                    </Field>
                    <Field label="Due date" name="dueDate" required>
                      <Input
                        id="dueDate"
                        name="dueDate"
                        type="date"
                        value={dueDate}
                        onChange={(event) => setDueDateOverride(event.target.value)}
                        required
                      />
                    </Field>
                    <Field label="Purchase order" name="poNumber" className="sm:col-span-2">
                      <Input
                        id="poNumber"
                        name="poNumber"
                        value={poNumber}
                        onChange={(event) => setPoNumber(event.target.value)}
                        maxLength={100}
                        placeholder="Optional reference"
                      />
                    </Field>
                  </div>
                </div>

                <div className="rounded-lg border border-border bg-card p-5 sm:p-6">
                  <div className="mb-5 flex items-start justify-between gap-3">
                    <div>
                      <h2 className="font-display text-lg font-semibold">Line items</h2>
                      <p className="mt-1 text-sm text-muted-foreground">Amounts are calculated using exact minor units.</p>
                    </div>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => setItems((current) => [...current, newLine()])}
                      disabled={items.length >= 100}
                    >
                      <Plus aria-hidden="true" className="size-4" />
                      Add item
                    </Button>
                  </div>
                  <div className="space-y-4">
                    {items.map((item, index) => (
                      <div key={item.id} className="rounded-md border border-border bg-background p-4">
                        <div className="mb-3 flex items-center justify-between gap-3">
                          <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                            Item {index + 1}
                          </p>
                          <Button
                            type="button"
                            size="icon"
                            variant="ghost"
                            aria-label={`Remove item ${index + 1}`}
                            onClick={() => setItems((current) => current.filter((line) => line.id !== item.id))}
                            disabled={items.length === 1}
                          >
                            <Trash2 aria-hidden="true" className="size-4" />
                          </Button>
                        </div>
                        <div className="grid gap-3 sm:grid-cols-2">
                          <Field label="Description" name={`description-${index}`} className="sm:col-span-2">
                            <Input
                              id={`description-${index}`}
                              value={item.description}
                              onChange={(event) => updateLine(index, { description: event.target.value })}
                              maxLength={500}
                              placeholder="Consulting services"
                              required
                            />
                          </Field>
                          <Field label="Quantity" name={`quantity-${index}`}>
                            <Input
                              id={`quantity-${index}`}
                              type="number"
                              min="0.001"
                              step="0.001"
                              value={item.quantity}
                              onChange={(event) => updateLine(index, { quantity: event.target.value })}
                              inputMode="decimal"
                              required
                            />
                          </Field>
                          <Field label={`Unit price (${currency})`} name={`unitPrice-${index}`}>
                            <Input
                              id={`unitPrice-${index}`}
                              type="number"
                              min="0"
                              step="0.01"
                              value={item.unitPrice}
                              onChange={(event) => updateLine(index, { unitPrice: event.target.value })}
                              inputMode="decimal"
                              required
                            />
                          </Field>
                          <Field label="Tax rate (%)" name={`taxRate-${index}`}>
                            <Input
                              id={`taxRate-${index}`}
                              type="number"
                              min="0"
                              max="100"
                              step="0.01"
                              value={item.taxRate}
                              onChange={(event) => updateLine(index, { taxRate: event.target.value })}
                              inputMode="decimal"
                            />
                          </Field>
                          <div className="flex items-end justify-end pb-2 text-sm font-medium tabular-nums">
                            {calculation.success
                              ? formatCurrency(
                                  calculation.items[index]?.subtotalCents + (calculation.items[index]?.taxCents ?? 0),
                                  currency,
                                )
                              : "—"}
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                  <div className="mt-5 grid gap-4 sm:grid-cols-2">
                    <Field label="Discount" name="discount">
                      <Input
                        id="discount"
                        name="discount"
                        type="number"
                        min="0"
                        step="0.01"
                        value={discount}
                        onChange={(event) => setDiscount(event.target.value)}
                        inputMode="decimal"
                      />
                    </Field>
                    <div className="flex items-end pb-2 text-xs text-muted-foreground">
                      A discount is applied after line taxes.
                    </div>
                  </div>
                  <div className="mt-5">
                    <Field label="Notes" name="notes">
                      <textarea
                        id="notes"
                        name="notes"
                        rows={3}
                        maxLength={5000}
                        value={notes}
                        onChange={(event) => setNotes(event.target.value)}
                        className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm outline-none transition-colors focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/20"
                        placeholder="Payment instructions or a note for the client"
                      />
                    </Field>
                  </div>
                </div>
              </fieldset>

              {state.status !== "idle" ? (
                <div
                  role={state.status === "error" ? "alert" : "status"}
                  className={`rounded-md border px-4 py-3 text-sm ${
                    state.status === "error"
                      ? "border-destructive/30 bg-destructive/5 text-destructive"
                      : state.status === "warning"
                        ? "border-warning/30 bg-warning/5 text-warning"
                        : "border-success/30 bg-success/5 text-success"
                  }`}
                >
                  <p>{state.message}</p>
                  {state.invoiceId ? (
                    <Link
                      href={`/dashboard/invoices/${state.invoiceId}`}
                      className="mt-2 inline-flex font-medium underline underline-offset-4"
                    >
                      View invoice
                    </Link>
                  ) : null}
                </div>
              ) : null}

              {canManage ? (
                <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
                  <Button asChild type="button" variant="outline" disabled={isPending}>
                    <Link href="/dashboard/invoices">Cancel</Link>
                  </Button>
                  {!state.invoiceId ? (
                    <>
                      <Button type="submit" name="intent" value="draft" variant="secondary" disabled={formDisabled}>
                        {isPending ? "Saving…" : "Save as draft"}
                      </Button>
                      <Button type="submit" name="intent" value="send" disabled={formDisabled}>
                        {isPending ? "Finalizing…" : "Finalize & send"}
                      </Button>
                    </>
                  ) : null}
                </div>
              ) : (
                <p className="text-sm text-muted-foreground">Your account is read-only.</p>
              )}
            </section>

            <aside className="min-w-0 xl:sticky xl:top-6">
              <div className="mb-3 flex items-center justify-between">
                <p className="font-mono text-xs uppercase tracking-[0.18em] text-muted-foreground">Live preview</p>
                <span className="rounded border border-border bg-card px-2 py-1 text-[10px] uppercase tracking-wide text-muted-foreground">
                  PDF layout
                </span>
              </div>
              <div className="min-h-[36rem] rounded-lg border border-border bg-white p-6 text-slate-950 shadow-[0_12px_42px_rgba(26,28,26,0.10)] sm:p-9">
                <div className="flex flex-wrap items-start justify-between gap-5 border-b border-slate-200 pb-7">
                  <div>
                    <p className="font-display text-xl font-semibold">{settings.companyName}</p>
                    <p className="mt-2 max-w-xs whitespace-pre-line text-xs leading-5 text-slate-500">
                      {settings.address || "Business address"}
                    </p>
                    {settings.taxId ? <p className="mt-1 text-xs text-slate-500">Tax ID: {settings.taxId}</p> : null}
                  </div>
                  <div className="text-right">
                    <p className="font-mono text-xs uppercase tracking-[0.18em] text-slate-500">Invoice</p>
                    <p className="mt-1 text-lg font-semibold">{previewNumber}</p>
                    <span className="mt-2 inline-flex rounded-full bg-slate-100 px-2.5 py-1 text-[10px] font-medium uppercase tracking-wide text-slate-600">
                      {invoice?.status ?? "Draft"}
                    </span>
                  </div>
                </div>
                <div className="grid gap-5 border-b border-slate-200 py-6 sm:grid-cols-2">
                  <div>
                    <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-slate-400">Billed to</p>
                    <p className="mt-2 text-sm font-semibold">{selectedClient?.name || "Select a client"}</p>
                    <p className="mt-1 text-xs text-slate-500">{selectedClient?.email}</p>
                    {selectedClient?.billingAddress ? (
                      <p className="mt-1 whitespace-pre-line text-xs leading-5 text-slate-500">
                        {selectedClient.billingAddress}
                      </p>
                    ) : null}
                  </div>
                  <div className="grid grid-cols-2 gap-3 text-xs">
                    <div>
                      <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-slate-400">Issued</p>
                      <p className="mt-2">{issueDate}</p>
                    </div>
                    <div>
                      <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-slate-400">Due</p>
                      <p className="mt-2">{dueDate}</p>
                    </div>
                    {poNumber ? (
                      <div className="col-span-2">
                        <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-slate-400">PO number</p>
                        <p className="mt-2">{poNumber}</p>
                      </div>
                    ) : null}
                  </div>
                </div>
                <div className="overflow-x-auto">
                  <table className="mt-5 w-full min-w-[400px] text-left text-xs">
                    <thead>
                      <tr className="border-b border-slate-200 font-mono text-[9px] uppercase tracking-[0.12em] text-slate-400">
                        <th className="pb-3 pr-2 font-medium">Description</th>
                        <th className="pb-3 px-2 text-right font-medium">Qty</th>
                        <th className="pb-3 px-2 text-right font-medium">Rate</th>
                        <th className="pb-3 pl-2 text-right font-medium">Amount</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {items.map((item, index) => {
                        const calculatedItem = calculation.success
                          ? calculation.items[index]
                          : undefined;

                        return (
                          <tr key={`${index}-${item.description}`} className="align-top">
                            <td className="py-3 pr-2 font-medium">{item.description || "Line item"}</td>
                            <td className="py-3 px-2 text-right tabular-nums">
                              {formatQuantityForDisplay(item.quantity)}
                            </td>
                            <td className="py-3 px-2 text-right tabular-nums">
                              {calculatedItem
                                ? formatCurrency(calculatedItem.unitPriceCents, currency)
                                : item.unitPrice}
                            </td>
                            <td className="py-3 pl-2 text-right tabular-nums">
                              {calculatedItem
                                ? formatCurrency(
                                    calculatedItem.subtotalCents + calculatedItem.taxCents,
                                    currency,
                                  )
                                : "—"}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
                <div className="ml-auto mt-6 max-w-xs space-y-3 text-xs">
                  {calculation.success ? (
                    <>
                      <SummaryRow label="Subtotal" cents={calculation.subtotalCents} currency={currency} />
                      <SummaryRow label="Tax" cents={calculation.taxCents} currency={currency} />
                      {calculation.discountCents > 0 ? (
                        <SummaryRow label="Discount" cents={-calculation.discountCents} currency={currency} />
                      ) : null}
                      <SummaryRow label="Total due" cents={calculation.totalCents} currency={currency} emphasis />
                    </>
                  ) : (
                    <p role="status" className="rounded bg-amber-50 px-3 py-2 text-amber-800">
                      {calculation.message}
                    </p>
                  )}
                </div>
                {notes ? (
                  <div className="mt-8 border-t border-slate-200 pt-5">
                    <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-slate-400">Notes</p>
                    <p className="mt-2 whitespace-pre-line text-xs leading-5 text-slate-600">{notes}</p>
                  </div>
                ) : null}
                <div className="mt-12 border-t border-slate-200 pt-4 text-[10px] text-slate-400">
                  Thank you for your business.
                </div>
              </div>
              {calculation.success ? (
                <p className="mt-3 text-right text-xs text-muted-foreground">
                  {calculation.items.length} line {calculation.items.length === 1 ? "item" : "items"} ·{" "}
                  {formatCurrency(calculation.totalCents, currency)}
                </p>
              ) : null}
            </aside>
          </div>
        </form>
      </div>
    </main>
  );
}

function Field({
  label,
  name,
  required = false,
  className = "",
  children,
}: {
  label: string;
  name: string;
  required?: boolean;
  className?: string;
  children: ReactNode;
}) {
  return (
    <div className={`space-y-2 ${className}`}>
      <label htmlFor={name} className="text-sm font-medium">
        {label}
        {required ? <span className="text-destructive"> *</span> : null}
      </label>
      {children}
    </div>
  );
}
