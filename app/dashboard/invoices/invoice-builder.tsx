"use client";

import { useActionState, useMemo, useState, type ReactNode } from "react";
import Link from "next/link";
import { ArrowLeft, Plus, Send, Trash2, X, Zap } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogRoot,
  DialogTitle,
} from "@/components/ui/dialog";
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
import { cn } from "@/lib/utils";
import { saveInvoiceAction } from "./actions";

type InvoiceBuilderProps = {
  clients: Client[];
  settings: WorkspaceSettings;
  invoice?: Invoice;
  initialItems?: InvoiceItem[];
  initialClientId?: string;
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

function formatDate(value: string): string {
  if (!value) return "—";
  const date = new Date(`${value}T00:00:00.000Z`);
  if (Number.isNaN(date.valueOf())) return value;
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "2-digit",
    year: "numeric",
    timeZone: "UTC",
  }).format(date);
}

function Field({
  label,
  name,
  required = false,
  hint,
  className = "",
  children,
}: {
  label: string;
  name: string;
  required?: boolean;
  hint?: string;
  className?: string;
  children: ReactNode;
}) {
  return (
    <div className={cn("flex flex-col gap-xs", className)}>
      <label htmlFor={name} className="font-label text-label-md text-on-surface">
        {label}
        {required ? <span className="text-danger"> *</span> : null}
      </label>
      {children}
      {hint ? <p className="font-body text-body-sm text-on-surface-muted">{hint}</p> : null}
    </div>
  );
}

const selectClass =
  "h-10 w-full rounded border border-border bg-surface px-md font-body text-body-md text-on-surface outline-none transition-colors duration-state-change focus:border-primary focus:ring-2 focus:ring-primary/20 disabled:opacity-60";

const previewLineLabel = "font-label text-label-xs uppercase tracking-wider text-on-surface-muted";

export function InvoiceBuilder({
  clients,
  settings,
  invoice,
  initialItems,
  initialClientId,
}: InvoiceBuilderProps) {
  const canManage = useCanManageDashboard();
  const [state, formAction, isPending] = useActionState(saveInvoiceAction, initialActionState);
  const today = new Date().toISOString().slice(0, 10);
  const preferredClientId = invoice?.clientId ?? initialClientId;
  const initialClient =
    clients.find((client) => client.id === preferredClientId) ?? clients[0];
  const [clientId, setClientId] = useState(initialClient?.id ?? "");
  const [terms, setTerms] = useState<Client["paymentTerms"]>(
    initialClient?.paymentTerms ?? "NET_30",
  );
  const [issueDate, setIssueDate] = useState(invoice?.issueDate ?? today);
  const [dueDateOverride, setDueDateOverride] = useState(invoice?.dueDate ?? "");
  const [poNumber, setPoNumber] = useState(invoice?.poNumber ?? "");
  const [notes, setNotes] = useState(invoice?.notes ?? "");
  const [discount, setDiscount] = useState(formatCentsInput(invoice?.discountCents ?? 0));
  const [items, setItems] = useState(() => lineItemsFromDatabase(initialItems));
  const [finalizeOpen, setFinalizeOpen] = useState(false);

  const selectedClient = clients.find((client) => client.id === clientId);
  const calculation = useMemo(() => calculateInvoice({ items, discount }), [discount, items]);
  const currency = invoice?.currency ?? settings.defaultCurrency;
  const dueDate = dueDateOverride || addDays(issueDate, termDays(terms));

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

  const distinctTaxRates = new Set(
    items.map((item) => item.taxRate.trim()).filter((rate) => rate !== ""),
  );
  const uniformTaxRate =
    distinctTaxRates.size === 1 ? Array.from(distinctTaxRates)[0] : null;
  const taxLabel =
    uniformTaxRate && Number(uniformTaxRate) > 0 ? `Tax (${uniformTaxRate}%)` : "Tax";

  return (
    <>
      <header className="sticky top-0 z-20 hidden min-h-16 items-center justify-between gap-lg border-b border-border bg-surface px-lg py-md xl:px-2xl lg:flex">
        <div className="flex min-w-0 items-center gap-md">
          <Link
            href="/dashboard/invoices"
            aria-label="Back to invoices"
            className="flex size-9 shrink-0 items-center justify-center rounded border border-border bg-surface text-on-surface-secondary transition-colors duration-state-change hover:bg-surface-secondary"
          >
            <ArrowLeft aria-hidden="true" className="size-4" />
          </Link>
          <div className="flex min-w-0 items-center gap-sm">
            <h1 className="truncate font-headline text-headline-md text-on-surface">
              {invoice ? `Edit ${invoice.invoiceNumber}` : "New invoice"}
            </h1>
            <span className="inline-flex shrink-0 items-center gap-xs rounded-pill bg-draft-tint px-md py-xs font-label text-label-sm text-on-draft-tint">
              <span className="size-1.5 rounded-full bg-draft" aria-hidden="true" />
              Draft
            </span>
          </div>
          <span className="ml-sm hidden truncate font-mono text-mono-sm text-on-surface-muted xl:inline">
            {previewNumber}
          </span>
        </div>

        <div className="flex shrink-0 items-center gap-md">
          <Button asChild type="button" variant="ghost" disabled={isPending}>
            <Link href="/dashboard/invoices">Cancel</Link>
          </Button>
          {canManage && !state.invoiceId ? (
            <>
              <Button
                type="submit"
                form="invoice-builder-form"
                name="intent"
                value="draft"
                variant="outline"
                disabled={formDisabled}
              >
                {isPending ? "Saving…" : "Save as Draft"}
              </Button>
              <Button
                type="button"
                disabled={formDisabled}
                onClick={() => setFinalizeOpen(true)}
              >
                <Send aria-hidden="true" className="size-4" />
                Finalize &amp; Send
              </Button>
            </>
          ) : null}
        </div>
      </header>

      <main className="flex-1">
        <div className="flex flex-col gap-md border-b border-border bg-surface p-lg lg:hidden">
          <div className="flex items-center gap-md">
            <Link
              href="/dashboard/invoices"
              aria-label="Back to invoices"
              className="flex size-9 shrink-0 items-center justify-center rounded border border-border bg-surface text-on-surface-secondary transition-colors duration-state-change hover:bg-surface-secondary"
            >
              <ArrowLeft aria-hidden="true" className="size-4" />
            </Link>
            <h1 className="min-w-0 flex-1 truncate font-headline text-headline-md text-on-surface">
              {invoice ? `Edit ${invoice.invoiceNumber}` : "New invoice"}
            </h1>
            <span className="inline-flex shrink-0 items-center gap-xs rounded-pill bg-draft-tint px-md py-xs font-label text-label-sm text-on-draft-tint">
              <span className="size-1.5 rounded-full bg-draft" aria-hidden="true" />
              Draft
            </span>
          </div>
          {canManage && !state.invoiceId ? (
            <div className="flex gap-sm">
              <Button
                type="submit"
                form="invoice-builder-form"
                name="intent"
                value="draft"
                variant="outline"
                className="h-11 flex-1"
                disabled={formDisabled}
              >
                {isPending ? "Saving…" : "Save as Draft"}
              </Button>
              <Button
                type="button"
                className="h-11 flex-1"
                disabled={formDisabled}
                onClick={() => setFinalizeOpen(true)}
              >
                <Send aria-hidden="true" className="size-4" />
                Finalize &amp; Send
              </Button>
            </div>
          ) : null}
        </div>

        <form id="invoice-builder-form" action={formAction}>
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

          <div className="grid grid-cols-1 items-start xl:grid-cols-12">
            {/* Left editing pane — 7 of 12 columns */}
            <section className="flex min-w-0 flex-col gap-xl border-b border-border p-lg sm:p-2xl lg:gap-2xl xl:col-span-7 xl:border-b-0 xl:border-r">
              {state.status !== "idle" ? (
                <div
                  role={state.status === "error" ? "alert" : "status"}
                  className={cn(
                    "rounded border px-lg py-md font-body text-body-sm",
                    state.status === "error"
                      ? "border-danger/20 bg-danger-tint text-on-danger-tint"
                      : state.status === "warning"
                        ? "border-warning/20 bg-warning-tint text-on-warning-tint"
                        : "border-success/20 bg-success-tint text-on-success-tint",
                  )}
                >
                  <p>{state.message}</p>
                  {state.invoiceId ? (
                    <Link
                      href={`/dashboard/invoices/${state.invoiceId}`}
                      className="mt-xs inline-flex font-label text-label-md underline underline-offset-4"
                    >
                      View invoice
                    </Link>
                  ) : null}
                </div>
              ) : null}

              {!canManage ? (
                <p className="rounded border border-border bg-surface-secondary px-lg py-md font-body text-body-sm text-on-surface-secondary">
                  Your account has read-only access. Invoice details cannot be edited.
                </p>
              ) : null}

              {!clients.some((client) => client.id === clientId) && clients.length === 0 ? (
                <p className="rounded border border-warning/20 bg-warning-tint px-lg py-md font-body text-body-sm text-on-warning-tint">
                  Add a client before creating an invoice.
                </p>
              ) : null}

              <fieldset disabled={formDisabled} className="flex min-w-0 flex-col gap-xl lg:gap-2xl">
                {/* Client & Terms */}
                <div className="flex flex-col gap-lg rounded-lg border border-border bg-surface p-lg sm:p-xl">
                  <h2 className="font-title text-title-md text-on-surface">Client &amp; Terms</h2>

                  <div className="grid grid-cols-1 gap-lg md:grid-cols-2">
                    <Field label="Bill to client" name="clientId" required className="md:col-span-2">
                      <select
                        id="clientId"
                        name="clientId"
                        value={clientId}
                        onChange={(event) => {
                          const nextClientId = event.target.value;
                          setClientId(nextClientId);
                          const nextClient = clients.find(
                            (client) => client.id === nextClientId,
                          );
                          if (nextClient) {
                            setTerms(nextClient.paymentTerms);
                            setDueDateOverride("");
                          }
                        }}
                        required
                        className={selectClass}
                      >
                        {clients.map((client) => (
                          <option key={client.id} value={client.id}>
                            {client.name} ({client.email})
                          </option>
                        ))}
                      </select>
                    </Field>

                    <div className="flex flex-col gap-md rounded border border-border bg-surface-secondary p-md md:col-span-2 sm:flex-row sm:items-start sm:justify-between">
                      <div className="min-w-0">
                        <p className="font-label text-label-md text-on-surface">
                          {selectedClient?.name ?? "No client selected"}
                        </p>
                        <p className="mt-xs break-words font-body text-body-sm text-on-surface-secondary">
                          {[
                            selectedClient?.billingAddress?.replace(/\s*\n\s*/g, ", "),
                            selectedClient?.email,
                          ]
                            .filter(Boolean)
                            .join(" · ") || "Billing address and email not provided"}
                        </p>
                        {selectedClient?.contactName ? (
                          <p className="mt-xs font-body text-body-sm text-on-surface-muted">
                            Attn: {selectedClient.contactName}
                          </p>
                        ) : null}
                      </div>
                      {selectedClient?.taxId ? (
                        <span className="shrink-0 font-mono text-mono-sm text-on-surface-secondary">
                          Tax ID: {selectedClient.taxId}
                        </span>
                      ) : null}
                    </div>

                    <Field label="Issue date" name="issueDate" required>
                      <input
                        id="issueDate"
                        name="issueDate"
                        type="date"
                        value={issueDate}
                        onChange={(event) => {
                          setIssueDate(event.target.value);
                          setDueDateOverride("");
                        }}
                        required
                        className={cn(
                          selectClass,
                          "font-mono text-mono-md tabular-nums [color-scheme:light]",
                        )}
                      />
                    </Field>

                    <Field label="Payment terms" name="paymentTerms">
                      <select
                        id="paymentTerms"
                        value={terms}
                        onChange={(event) => {
                          setTerms(event.target.value as Client["paymentTerms"]);
                          setDueDateOverride("");
                        }}
                        className={selectClass}
                      >
                        <option value="NET_7">Net 7 (7 days)</option>
                        <option value="NET_15">Net 15 (15 days)</option>
                        <option value="NET_30">Net 30 (30 days)</option>
                      </select>
                    </Field>

                    <Field
                      label="Due date"
                      name="dueDate"
                      required
                      hint="Auto-calculated from payment terms. Edit to override."
                    >
                      <input
                        id="dueDate"
                        name="dueDate"
                        type="date"
                        value={dueDate}
                        onChange={(event) => setDueDateOverride(event.target.value)}
                        required
                        className={cn(
                          selectClass,
                          "font-mono text-mono-md tabular-nums [color-scheme:light]",
                        )}
                      />
                    </Field>

                    <Field label="PO number" name="poNumber">
                      <input
                        id="poNumber"
                        name="poNumber"
                        value={poNumber}
                        onChange={(event) => setPoNumber(event.target.value)}
                        maxLength={100}
                        placeholder="Optional reference"
                        className={cn(selectClass, "font-mono text-mono-md")}
                      />
                    </Field>
                  </div>
                </div>

                {/* Line Items */}
                <div className="flex flex-col gap-lg rounded-lg border border-border bg-surface p-lg sm:p-xl">
                  <div className="flex flex-wrap items-center justify-between gap-md">
                    <h2 className="font-title text-title-md text-on-surface">Line items</h2>
                    <button
                      type="button"
                      onClick={() => setItems((current) => [...current, newLine()])}
                      disabled={items.length >= 100 || formDisabled}
                      className="inline-flex h-9 w-full items-center justify-center gap-xs rounded border border-border bg-surface px-md font-label text-label-md text-on-surface transition-colors duration-state-change hover:bg-surface-secondary disabled:pointer-events-none disabled:opacity-50 sm:w-auto"
                    >
                      <Plus aria-hidden="true" className="size-4" />
                      Add line item
                    </button>
                  </div>

                  <div className="overflow-x-auto rounded border border-border max-md:overflow-visible max-md:rounded-none max-md:border-0">
                    <table className="w-full border-collapse text-left max-md:block md:min-w-[620px]">
                      <thead className="border-b border-border bg-surface-secondary max-md:hidden">
                        <tr>
                          <th scope="col" className="px-md py-sm">
                            <span className="font-label text-label-sm text-on-surface-secondary">
                              Description
                            </span>
                          </th>
                          <th scope="col" className="w-20 px-sm py-sm text-right">
                            <span className="font-label text-label-sm text-on-surface-secondary">
                              Qty
                            </span>
                          </th>
                          <th scope="col" className="w-28 px-sm py-sm text-right">
                            <span className="font-label text-label-sm text-on-surface-secondary">
                              Unit price
                            </span>
                          </th>
                          <th scope="col" className="w-24 px-sm py-sm text-right">
                            <span className="font-label text-label-sm text-on-surface-secondary">
                              Tax %
                            </span>
                          </th>
                          <th scope="col" className="w-28 px-md py-sm text-right">
                            <span className="font-label text-label-sm text-on-surface-secondary">
                              Total
                            </span>
                          </th>
                          <th scope="col" className="w-10 px-sm py-sm">
                            <span className="sr-only">Remove</span>
                          </th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-border max-md:flex max-md:flex-col max-md:gap-md max-md:divide-y-0">
                        {items.map((item, index) => {
                          const calculatedItem = calculation.success
                            ? calculation.items[index]
                            : undefined;
                          const lineInputClass =
                            "h-10 w-full rounded-sm border border-border bg-surface px-sm text-body-md text-on-surface outline-none transition-colors duration-state-change placeholder:text-on-surface-muted focus:border-primary focus:ring-1 focus:ring-primary/30 disabled:bg-surface-secondary disabled:opacity-70 md:h-9 md:text-body-sm";
                          return (
                            <tr
                              key={item.id}
                              className="max-md:grid max-md:grid-cols-2 max-md:gap-sm max-md:rounded-md max-md:border max-md:border-border max-md:bg-surface max-md:p-md"
                            >
                              <td className="p-sm max-md:col-span-2 max-md:p-0">
                                <label htmlFor={`description-${index}`} className="block">
                                  <span className="mb-xs block font-label text-label-xs text-on-surface-muted md:sr-only">
                                    Item {index + 1} description
                                  </span>
                                  <input
                                    id={`description-${index}`}
                                    type="text"
                                    value={item.description}
                                    onChange={(event) =>
                                      updateLine(index, { description: event.target.value })
                                    }
                                    maxLength={500}
                                    placeholder="Service description"
                                    required
                                    className={lineInputClass}
                                  />
                                </label>
                              </td>
                              <td className="p-sm max-md:p-0">
                                <label htmlFor={`quantity-${index}`} className="block">
                                  <span className="mb-xs block font-label text-label-xs text-on-surface-muted md:sr-only">
                                    Qty
                                  </span>
                                  <input
                                    id={`quantity-${index}`}
                                    type="number"
                                    min="0.001"
                                    step="0.001"
                                    value={item.quantity}
                                    onChange={(event) =>
                                      updateLine(index, { quantity: event.target.value })
                                    }
                                    inputMode="decimal"
                                    required
                                    className={cn(
                                      lineInputClass,
                                      "text-right font-mono text-mono-md tabular-nums md:text-mono-sm",
                                    )}
                                  />
                                </label>
                              </td>
                              <td className="p-sm max-md:p-0">
                                <label htmlFor={`unitPrice-${index}`} className="block">
                                  <span className="mb-xs block font-label text-label-xs text-on-surface-muted md:sr-only">
                                    Unit price ({currency})
                                  </span>
                                  <input
                                    id={`unitPrice-${index}`}
                                    type="number"
                                    min="0"
                                    step="0.01"
                                    value={item.unitPrice}
                                    onChange={(event) =>
                                      updateLine(index, { unitPrice: event.target.value })
                                    }
                                    inputMode="decimal"
                                    required
                                    className={cn(
                                      lineInputClass,
                                      "text-right font-mono text-mono-md tabular-nums md:text-mono-sm",
                                    )}
                                  />
                                </label>
                              </td>
                              <td className="p-sm max-md:p-0">
                                <label htmlFor={`taxRate-${index}`} className="block">
                                  <span className="mb-xs block font-label text-label-xs text-on-surface-muted md:sr-only">
                                    Tax %
                                  </span>
                                  <input
                                    id={`taxRate-${index}`}
                                    type="number"
                                    min="0"
                                    max="100"
                                    step="0.01"
                                    value={item.taxRate}
                                    onChange={(event) =>
                                      updateLine(index, { taxRate: event.target.value })
                                    }
                                    inputMode="decimal"
                                    className={cn(
                                      lineInputClass,
                                      "text-right font-mono text-mono-md tabular-nums md:text-mono-sm",
                                    )}
                                  />
                                </label>
                              </td>
                              <td className="whitespace-nowrap px-md py-sm text-right font-mono text-mono-sm tabular-nums text-on-surface max-md:flex max-md:flex-col max-md:items-end max-md:justify-end max-md:px-0 max-md:py-0">
                                <span className="mb-xs hidden font-label text-label-xs text-on-surface-muted max-md:block">
                                  Total
                                </span>
                                {calculatedItem
                                  ? formatCurrency(calculatedItem.subtotalCents, currency)
                                  : "—"}
                              </td>
                              <td className="px-sm py-sm text-center max-md:col-span-2 max-md:flex max-md:justify-end max-md:border-t max-md:border-border max-md:px-0 max-md:pb-0 max-md:pt-sm">
                                <button
                                  type="button"
                                  aria-label={`Remove line item ${index + 1}`}
                                  onClick={() =>
                                    setItems((current) =>
                                      current.filter((line) => line.id !== item.id),
                                    )
                                  }
                                  disabled={items.length === 1 || formDisabled}
                                  className="inline-flex size-9 items-center justify-center gap-xs rounded border border-border bg-surface px-sm font-label text-label-sm text-on-surface-muted transition-colors duration-state-change hover:bg-danger-tint hover:text-danger disabled:pointer-events-none disabled:opacity-40 md:size-8 md:border-0 md:bg-transparent"
                                >
                                  <Trash2 aria-hidden="true" className="size-4" />
                                  <span className="md:hidden">Remove item</span>
                                </button>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>

                  <div className="grid grid-cols-1 gap-lg pt-sm md:grid-cols-2">
                    <Field
                      label={`Discount (${currency})`}
                      name="discount"
                      hint="Applied after line taxes."
                    >
                      <input
                        id="discount"
                        name="discount"
                        type="number"
                        min="0"
                        step="0.01"
                        value={discount}
                        onChange={(event) => setDiscount(event.target.value)}
                        inputMode="decimal"
                        className={cn(
                          selectClass,
                          "font-mono text-mono-md tabular-nums",
                        )}
                      />
                    </Field>

                    <div className="flex flex-col gap-xs rounded border border-border bg-surface-secondary p-md">
                      {calculation.success ? (
                        <>
                          <div className="flex items-center justify-between gap-md">
                            <span className="font-body text-body-sm text-on-surface-secondary">
                              Subtotal
                            </span>
                            <span className="font-mono text-mono-sm tabular-nums text-on-surface">
                              {formatCurrency(calculation.subtotalCents, currency)}
                            </span>
                          </div>
                          {calculation.discountCents > 0 ? (
                            <div className="flex items-center justify-between gap-md">
                              <span className="font-body text-body-sm text-on-surface-secondary">
                                Discount
                              </span>
                              <span className="font-mono text-mono-sm tabular-nums text-success">
                                −{formatCurrency(calculation.discountCents, currency)}
                              </span>
                            </div>
                          ) : null}
                          <div className="flex items-center justify-between gap-md">
                            <span className="font-body text-body-sm text-on-surface-secondary">
                              {taxLabel}
                            </span>
                            <span className="font-mono text-mono-sm tabular-nums text-on-surface">
                              {formatCurrency(calculation.taxCents, currency)}
                            </span>
                          </div>
                          <div className="flex items-center justify-between gap-md border-t border-border pt-xs">
                            <span className="font-title text-title-sm text-on-surface">
                              Total due
                            </span>
                            <span className="font-mono text-mono-md tabular-nums text-on-surface">
                              {formatCurrency(calculation.totalCents, currency)}
                            </span>
                          </div>
                        </>
                      ) : (
                        <p
                          role="status"
                          className="rounded bg-warning-tint px-sm py-xs font-body text-body-sm text-on-warning-tint"
                        >
                          {calculation.message}
                        </p>
                      )}
                    </div>
                  </div>

                  <Field label="Notes & remittance instructions" name="notes">
                    <textarea
                      id="notes"
                      name="notes"
                      rows={3}
                      maxLength={5000}
                      value={notes}
                      onChange={(event) => setNotes(event.target.value)}
                      placeholder="Thank you for your business. Please remit via ACH or card using the secure payment link."
                      className="w-full rounded border border-border bg-surface p-md font-body text-body-sm text-on-surface outline-none transition-colors duration-state-change placeholder:text-on-surface-muted focus:border-primary focus:ring-2 focus:ring-primary/20 disabled:bg-surface-secondary disabled:opacity-70"
                    />
                  </Field>
                </div>
              </fieldset>
            </section>

            {/* Right sticky live preview — 5 of 12 columns */}
            <aside className="min-w-0 bg-surface-secondary p-lg sm:p-2xl xl:col-span-5 xl:min-h-[calc(100dvh-4rem)]">
              <div className="xl:sticky xl:top-20">
                <div className="mb-md flex items-center justify-between gap-md">
                  <span className="font-label text-label-sm text-on-surface-secondary">
                    Live Invoice Preview
                  </span>
                  <span className="rounded-pill border border-border bg-draft-tint px-sm py-xs font-label text-label-xs uppercase text-on-draft-tint">
                    Draft · Not issued
                  </span>
                </div>

                <article className="flex flex-col gap-xl overflow-hidden rounded-lg border border-border bg-surface p-lg sm:p-2xl">
                  <div className="flex items-start justify-between gap-lg border-b border-border pb-lg">
                    <div className="min-w-0">
                      <div className="mb-sm flex items-center gap-sm">
                        <span className="flex size-6 shrink-0 items-center justify-center rounded-sm bg-primary text-on-primary">
                          <Zap aria-hidden="true" className="size-3.5" />
                        </span>
                        <span className="truncate font-title text-title-sm text-on-surface">
                          {settings.companyName}
                        </span>
                      </div>
                      <p className="whitespace-pre-line font-body text-body-sm text-on-surface-muted">
                        {settings.address || "Business address"}
                      </p>
                      {settings.taxId ? (
                        <p className="mt-xs font-body text-body-sm text-on-surface-muted">
                          Tax ID: {settings.taxId}
                        </p>
                      ) : null}
                    </div>
                    <div className="shrink-0 text-right">
                      <p className="font-label text-label-xs uppercase tracking-wider text-on-surface-muted">
                        Invoice
                      </p>
                      <p className="mt-xs font-mono text-mono-md tabular-nums text-on-surface">
                        {previewNumber}
                      </p>
                      {poNumber ? (
                        <p className="mt-xs font-mono text-mono-sm text-on-surface-muted">
                          {poNumber}
                        </p>
                      ) : null}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 gap-lg sm:grid-cols-2">
                    <div className="min-w-0">
                      <p className={cn(previewLineLabel, "mb-xs")}>Bill To</p>
                      <p className="font-title text-title-sm text-on-surface">
                        {selectedClient?.name ?? "Select a client"}
                      </p>
                      <p className="mt-xs whitespace-pre-line font-body text-body-sm text-on-surface-muted">
                        {[selectedClient?.billingAddress, selectedClient?.email]
                          .filter(Boolean)
                          .join("\n") || "Billing address"}
                      </p>
                    </div>
                    <div className="font-body text-body-sm text-on-surface-muted sm:text-right">
                      <p>
                        Issued:{" "}
                        <span className="font-mono text-on-surface">{formatDate(issueDate)}</span>
                      </p>
                      <p className="mt-xs">
                        Due:{" "}
                        <span className="font-mono text-on-surface">{formatDate(dueDate)}</span>
                      </p>
                      {selectedClient?.paymentTerms ? (
                        <p className="mt-xs">
                          Terms:{" "}
                          <span className="font-mono text-on-surface">
                            Net {termDays(terms)}
                          </span>
                        </p>
                      ) : null}
                    </div>
                  </div>

                  <div className="overflow-x-auto">
                    <table className="w-full min-w-[320px] border-collapse text-left">
                      <thead className="border-b border-border">
                        <tr>
                          <th scope="col" className="py-sm">
                            <span className={previewLineLabel}>Item</span>
                          </th>
                          <th scope="col" className="py-sm text-right">
                            <span className={previewLineLabel}>Qty</span>
                          </th>
                          <th scope="col" className="py-sm text-right">
                            <span className={previewLineLabel}>Amount</span>
                          </th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-border">
                        {items.map((item, index) => {
                          const calculatedItem = calculation.success
                            ? calculation.items[index]
                            : undefined;
                          return (
                            <tr key={item.id} className="align-top">
                              <td className="py-sm pr-md">
                                <p className="font-body text-body-sm text-on-surface">
                                  {item.description || "Line item"}
                                </p>
                                <p className="mt-xs font-mono text-mono-sm text-on-surface-muted">
                                  {item.quantity || "0"} ×{" "}
                                  {calculatedItem
                                    ? formatCurrency(calculatedItem.unitPriceCents, currency)
                                    : item.unitPrice}
                                  {item.taxRate && Number(item.taxRate) > 0
                                    ? ` · ${item.taxRate}% tax`
                                    : ""}
                                </p>
                              </td>
                              <td className="py-sm text-right font-mono text-mono-sm text-on-surface-muted">
                                {formatQuantityForDisplay(item.quantity)}
                              </td>
                              <td className="whitespace-nowrap py-sm text-right font-mono text-mono-sm tabular-nums text-on-surface">
                                {calculatedItem
                                  ? formatCurrency(calculatedItem.subtotalCents, currency)
                                  : "—"}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>

                  <div className="flex flex-col gap-xs border-t border-border pt-md">
                    {calculation.success ? (
                      <>
                        <div className="flex items-center justify-between gap-md">
                          <span className="font-body text-body-sm text-on-surface-muted">
                            Subtotal
                          </span>
                          <span className="font-mono text-mono-sm tabular-nums text-on-surface">
                            {formatCurrency(calculation.subtotalCents, currency)}
                          </span>
                        </div>
                        {calculation.discountCents > 0 ? (
                          <div className="flex items-center justify-between gap-md">
                            <span className="font-body text-body-sm text-on-surface-muted">
                              Discount
                            </span>
                            <span className="font-mono text-mono-sm tabular-nums text-success">
                              −{formatCurrency(calculation.discountCents, currency)}
                            </span>
                          </div>
                        ) : null}
                        <div className="flex items-center justify-between gap-md">
                          <span className="font-body text-body-sm text-on-surface-muted">
                            {taxLabel}
                          </span>
                          <span className="font-mono text-mono-sm tabular-nums text-on-surface">
                            {formatCurrency(calculation.taxCents, currency)}
                          </span>
                        </div>
                        <div className="flex items-center justify-between gap-md border-t border-border pt-sm">
                          <span className="font-title text-title-sm text-on-surface">
                            Remaining Balance
                          </span>
                          <span className="font-mono text-mono-lg tabular-nums text-on-surface">
                            {formatCurrency(calculation.totalCents, currency)}
                          </span>
                        </div>
                      </>
                    ) : (
                      <p
                        role="status"
                        className="rounded border border-warning/20 bg-warning-tint px-md py-sm font-body text-body-sm text-on-warning-tint"
                      >
                        {calculation.message}
                      </p>
                    )}
                  </div>

                  {notes ? (
                    <div className="border-t border-border pt-md">
                      <p className={cn(previewLineLabel, "mb-xs")}>Notes</p>
                      <p className="whitespace-pre-line font-body text-body-sm text-on-surface-secondary">
                        {notes}
                      </p>
                    </div>
                  ) : null}

                  <p className="border-t border-border pt-md font-body text-body-sm text-on-surface-muted">
                    Thank you for your business.
                  </p>
                </article>

                {calculation.success ? (
                  <p className="mt-md text-right font-body text-body-sm text-on-surface-muted">
                    {calculation.items.length} line{" "}
                    {calculation.items.length === 1 ? "item" : "items"} ·{" "}
                    <span className="font-mono tabular-nums text-on-surface">
                      {formatCurrency(calculation.totalCents, currency)}
                    </span>
                  </p>
                ) : null}
              </div>
            </aside>
          </div>
        </form>
      </main>

      <DialogRoot open={finalizeOpen} onOpenChange={setFinalizeOpen}>
        {finalizeOpen ? (
          <DialogContent className="max-w-md p-0">
            <div className="flex items-center justify-between gap-md border-b border-border px-lg py-lg sm:px-xl">
              <DialogHeader>
                <DialogTitle>Finalize &amp; Send Invoice?</DialogTitle>
                <DialogDescription className="sr-only">
                  Confirm locking this invoice and emailing the payment link to the client.
                </DialogDescription>
              </DialogHeader>
              <DialogClose asChild>
                <button
                  type="button"
                  aria-label="Close"
                  className="flex size-8 items-center justify-center rounded text-on-surface-muted transition-colors duration-state-change hover:bg-surface-secondary"
                >
                  <X aria-hidden="true" className="size-4" />
                </button>
              </DialogClose>
            </div>
            <div className="px-lg py-lg sm:px-xl sm:py-xl">
              <p className="font-body text-body-md text-on-surface-secondary">
                Issuing{" "}
                <span className="font-mono text-mono-sm text-on-surface">{previewNumber}</span> for{" "}
                <span className="font-mono text-mono-sm text-on-surface">
                  {calculation.success
                    ? formatCurrency(calculation.totalCents, currency)
                    : "the calculated total"}
                </span>{" "}
                locks financial line items and emails a Stripe payment link to{" "}
                <span className="font-semibold text-on-surface">
                  {selectedClient?.email ?? "the client"}
                </span>
                .
              </p>
              {!calculation.success ? (
                <p className="mt-md rounded border border-warning/20 bg-warning-tint px-md py-sm font-body text-body-sm text-on-warning-tint">
                  {calculation.message}
                </p>
              ) : null}
            </div>
            <DialogFooter className="m-0 flex-col-reverse items-stretch gap-sm border-t border-border bg-surface-secondary px-lg py-lg sm:flex-row sm:items-center sm:justify-end sm:gap-md sm:px-xl">
              <DialogClose asChild>
                <Button
                  type="button"
                  variant="outline"
                  className="w-full bg-surface sm:w-auto"
                  disabled={isPending}
                >
                  Keep as Draft
                </Button>
              </DialogClose>
              <Button
                type="submit"
                form="invoice-builder-form"
                name="intent"
                value="send"
                className="w-full sm:w-auto"
                disabled={formDisabled || !calculation.success}
                onClick={() => window.setTimeout(() => setFinalizeOpen(false), 0)}
              >
                <Send aria-hidden="true" className="size-4" />
                {isPending ? "Finalizing…" : "Finalize & Send"}
              </Button>
            </DialogFooter>
          </DialogContent>
        ) : null}
      </DialogRoot>
    </>
  );
}
