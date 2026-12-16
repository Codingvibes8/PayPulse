"use client";

import { useState, type KeyboardEvent } from "react";
import Link from "next/link";
import { Plus, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useCanManageDashboard } from "@/components/dashboard-permissions";
import type { Client } from "@/db/schema";
import { cn } from "@/lib/utils";
import { ClientSheet } from "./client-sheet";

type PaymentTerm = Client["paymentTerms"];

export type DirectoryInvoice = {
  id: string;
  invoiceNumber: string;
  dueLabel: string;
  amountDisplay: string;
  tone: "overdue" | "muted" | "default";
};

export type DirectoryClient = Client & {
  outstandingDisplay: string;
  hasOverdue: boolean;
  lastInvoiceLabel: string;
  recentInvoices: DirectoryInvoice[];
};

type ClientDirectoryProps = {
  clients: DirectoryClient[];
  query: string;
  paymentTerm: PaymentTerm | undefined;
  initialClientId?: string;
};

const paymentTermLabels: Record<PaymentTerm, string> = {
  NET_7: "Net 7",
  NET_15: "Net 15",
  NET_30: "Net 30",
};

export function ClientDirectory({
  clients,
  query,
  paymentTerm,
  initialClientId,
}: ClientDirectoryProps) {
  const canManage = useCanManageDashboard();
  const [selectedId, setSelectedId] = useState<string | null>(initialClientId ?? null);
  const selected = clients.find((client) => client.id === selectedId) ?? clients[0];
  const isFiltered = Boolean(query || paymentTerm);

  function handleRowKeyDown(event: KeyboardEvent<HTMLTableRowElement>, clientId: string) {
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      setSelectedId(clientId);
    }
  }

  return (
    <>
      <header className="sticky top-0 z-20 hidden min-h-16 items-center justify-between gap-lg border-b border-border bg-surface px-lg py-md xl:px-2xl lg:flex">
        <div className="flex min-w-0 items-center gap-md">
          <h1 className="font-headline text-headline-md text-on-surface">Clients</h1>
          <span className="rounded-pill bg-surface-secondary px-sm py-xs">
            <span className="font-mono text-mono-sm tabular-nums text-on-surface-secondary">
              {clients.length} active
            </span>
          </span>
        </div>

        <div className="flex items-center gap-md">
          {canManage ? (
            <ClientSheet
              trigger={
                <Button className="h-10 px-lg">
                  <Plus aria-hidden="true" className="size-4" />
                  Add client
                </Button>
              }
            />
          ) : null}
        </div>
      </header>

      <div className="flex items-center justify-between gap-md border-b border-border bg-surface px-lg py-md lg:hidden">
        <span className="rounded-pill bg-surface-secondary px-sm py-xs font-mono text-mono-sm tabular-nums text-on-surface-secondary">
          {clients.length} active
        </span>
        {canManage ? (
          <ClientSheet
            trigger={
              <Button className="h-10 px-lg">
                <Plus aria-hidden="true" className="size-4" />
                Add client
              </Button>
            }
          />
        ) : null}
      </div>

      <main className="grid grid-cols-1 items-start gap-lg p-lg lg:gap-2xl lg:p-2xl xl:grid-cols-12">
        {/* Left: client directory table */}
        <section className="flex min-w-0 flex-col gap-lg xl:col-span-8">
          <form
            action="/dashboard/clients"
            method="get"
            className="flex flex-wrap items-center gap-sm"
          >
            <div className="relative flex w-full max-w-sm items-center">
              <Search
                aria-hidden="true"
                className="pointer-events-none absolute left-md size-4 text-on-surface-muted"
              />
              <input
                type="search"
                name="q"
                defaultValue={query}
                maxLength={100}
                aria-label="Search clients"
                placeholder="Search clients by name, contact, or email..."
                className="h-10 w-full rounded border border-border bg-surface pl-3xl pr-md font-body text-body-sm text-on-surface outline-none transition-colors duration-state-change placeholder:text-on-surface-muted focus:border-primary focus:ring-2 focus:ring-primary/20"
              />
            </div>
            <select
              name="terms"
              defaultValue={paymentTerm ?? ""}
              aria-label="Filter by payment terms"
              onChange={(event) => event.currentTarget.form?.requestSubmit()}
              className="h-10 w-full rounded border border-border bg-surface px-md font-body text-body-sm text-on-surface outline-none transition-colors duration-state-change focus:border-primary focus:ring-2 focus:ring-primary/20 sm:w-auto"
            >
              <option value="">All payment terms</option>
              <option value="NET_7">Net 7</option>
              <option value="NET_15">Net 15</option>
              <option value="NET_30">Net 30</option>
            </select>
            {isFiltered ? (
              <Link
                href="/dashboard/clients"
                className="inline-flex h-10 items-center rounded px-md font-label text-label-md text-on-surface-muted transition-colors duration-state-change hover:bg-surface-secondary hover:text-on-surface"
              >
                Clear
              </Link>
            ) : null}
          </form>

          <div className="overflow-hidden rounded-lg border border-border bg-surface">
            <div className="hidden overflow-x-auto md:block">
              <table className="w-full min-w-[680px] border-collapse text-left">
                <thead className="border-b border-border bg-surface-secondary">
                  <tr>
                    <th scope="col" className="px-lg py-md">
                      <span className="font-label text-label-sm text-on-surface-secondary">
                        Client
                      </span>
                    </th>
                    <th scope="col" className="px-lg py-md">
                      <span className="font-label text-label-sm text-on-surface-secondary">
                        Contact
                      </span>
                    </th>
                    <th scope="col" className="px-lg py-md">
                      <span className="font-label text-label-sm text-on-surface-secondary">
                        Terms
                      </span>
                    </th>
                    <th scope="col" className="px-lg py-md text-right">
                      <span className="font-label text-label-sm text-on-surface-secondary">
                        Outstanding
                      </span>
                    </th>
                    <th scope="col" className="px-lg py-md">
                      <span className="font-label text-label-sm text-on-surface-secondary">
                        Last invoice
                      </span>
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {clients.map((client) => {
                    const active = selected?.id === client.id;
                    return (
                      <tr
                        key={client.id}
                        tabIndex={0}
                        aria-selected={active}
                        onClick={() => setSelectedId(client.id)}
                        onKeyDown={(event) => handleRowKeyDown(event, client.id)}
                        className={cn(
                          "cursor-pointer transition-colors duration-state-change focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary/40",
                          active ? "bg-primary-tint/30" : "hover:bg-surface-secondary",
                        )}
                      >
                        <td className="px-lg py-md">
                          <span className="flex flex-wrap items-center gap-sm">
                            <span className="font-title text-title-sm text-on-surface">
                              {client.name}
                            </span>
                            {client.isDemo ? (
                              <span className="rounded-pill bg-draft-tint px-sm py-xs font-label text-label-xs uppercase text-on-draft-tint">
                                Sample
                              </span>
                            ) : null}
                          </span>
                        </td>
                        <td className="px-lg py-md font-body text-body-sm text-on-surface-muted">
                          {client.contactName || "—"}
                        </td>
                        <td className="px-lg py-md font-body text-body-sm text-on-surface-muted">
                          {paymentTermLabels[client.paymentTerms]}
                        </td>
                        <td
                          className={cn(
                            "whitespace-nowrap px-lg py-md text-right font-mono text-mono-sm tabular-nums",
                            client.hasOverdue ? "text-overdue" : "text-on-surface",
                          )}
                        >
                          {client.outstandingDisplay}
                        </td>
                        <td className="whitespace-nowrap px-lg py-md font-mono text-mono-sm text-on-surface-muted">
                          {client.lastInvoiceLabel}
                        </td>
                      </tr>
                    );
                  })}
                  {clients.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="px-lg py-14 text-center">
                        <p className="font-title text-title-sm text-on-surface">
                          No clients found
                        </p>
                        <p className="mt-xs font-body text-body-sm text-on-surface-muted">
                          {isFiltered
                            ? "Try changing the search or payment-terms filter."
                            : "Add your first client to start building your directory."}
                        </p>
                      </td>
                    </tr>
                  ) : null}
                </tbody>
              </table>
            </div>

            <div className="divide-y divide-border md:hidden">
              {clients.map((client) => {
                const active = selected?.id === client.id;
                return (
                  <button
                    key={client.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setSelectedId(client.id)}
                    className={cn(
                      "flex w-full flex-col gap-sm p-lg text-left transition-colors duration-state-change focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary/40",
                      active ? "bg-primary-tint/30" : "active:bg-surface-secondary",
                    )}
                  >
                    <div className="flex items-start justify-between gap-md">
                      <span className="flex min-w-0 flex-wrap items-center gap-sm">
                        <span className="font-title text-title-sm text-on-surface">
                          {client.name}
                        </span>
                        {client.isDemo ? (
                          <span className="rounded-pill bg-draft-tint px-sm py-xs font-label text-label-xs uppercase text-on-draft-tint">
                            Sample
                          </span>
                        ) : null}
                      </span>
                      <span className="shrink-0 rounded-pill bg-surface-secondary px-sm py-xs font-label text-label-sm text-on-surface-secondary">
                        {paymentTermLabels[client.paymentTerms]}
                      </span>
                    </div>
                    <div className="flex items-baseline justify-between gap-md">
                      <span className="min-w-0 truncate font-body text-body-sm text-on-surface-muted">
                        {client.contactName || "No contact on file"}
                      </span>
                      <span
                        className={cn(
                          "max-w-[60%] shrink-0 truncate text-right font-mono text-mono-md tabular-nums",
                          client.hasOverdue ? "text-overdue" : "text-on-surface",
                        )}
                        title={client.outstandingDisplay}
                      >
                        {client.outstandingDisplay}
                      </span>
                    </div>
                    <p className="font-body text-body-sm text-on-surface-muted">
                      Last invoice{" "}
                      <span className="font-mono text-mono-sm">
                        {client.lastInvoiceLabel}
                      </span>
                    </p>
                  </button>
                );
              })}
              {clients.length === 0 ? (
                <div className="px-lg py-14 text-center">
                  <p className="font-title text-title-sm text-on-surface">No clients found</p>
                  <p className="mt-xs font-body text-body-sm text-on-surface-muted">
                    {isFiltered
                      ? "Try changing the search or payment-terms filter."
                      : "Add your first client to start building your directory."}
                  </p>
                </div>
              ) : null}
            </div>
          </div>
        </section>

        {/* Right: selected client detail panel */}
        <aside className="flex min-w-0 flex-col gap-xl rounded-lg border border-border bg-surface p-lg lg:p-xl xl:col-span-4">
          {selected ? (
            <>
              <div className="flex items-start justify-between gap-md">
                <div className="min-w-0 flex-1">
                  <h2 className="break-words font-headline text-headline-sm text-on-surface">
                    {selected.name}
                  </h2>
                  <p className="mt-xs break-words font-body text-body-sm text-on-surface-muted">
                    {[selected.contactName, selected.email].filter(Boolean).join(" · ") ||
                      "No contact on file"}
                  </p>
                </div>
                {canManage && !selected.isDemo ? (
                  <ClientSheet
                    key={selected.id}
                    client={selected}
                    trigger={
                      <Button variant="outline" className="h-9 shrink-0 px-md">
                        Edit
                      </Button>
                    }
                  />
                ) : (
                  <span className="shrink-0 rounded-pill bg-surface-secondary px-sm py-xs font-label text-label-sm text-on-surface-secondary">
                    {selected.isDemo ? "Sample" : "Read only"}
                  </span>
                )}
              </div>

              <div className="grid grid-cols-2 gap-md">
                <div className="rounded border border-border bg-surface-secondary p-md">
                  <p className="font-label text-label-sm text-on-surface-secondary">
                    Outstanding
                  </p>
                  <p
                    className={cn(
                      "mt-xs truncate font-mono text-mono-lg tabular-nums",
                      selected.hasOverdue ? "text-overdue" : "text-on-surface",
                    )}
                    title={selected.outstandingDisplay}
                  >
                    {selected.outstandingDisplay}
                  </p>
                </div>
                <div className="rounded border border-border bg-surface-secondary p-md">
                  <p className="font-label text-label-sm text-on-surface-secondary">
                    Payment terms
                  </p>
                  <p className="mt-xs font-title text-title-md text-on-surface">
                    {paymentTermLabels[selected.paymentTerms]}
                  </p>
                </div>
              </div>

              <div className="flex items-center justify-between gap-md border-y border-border py-sm">
                <span className="font-body text-body-sm text-on-surface-muted">
                  Stripe customer
                </span>
                {selected.isDemo ? (
                  <span className="inline-flex items-center gap-xs rounded-pill bg-surface-secondary px-sm py-xs font-label text-label-xs text-on-surface-secondary">
                    <span
                      className="size-1.5 rounded-full bg-on-surface-muted"
                      aria-hidden="true"
                    />
                    Sample record
                  </span>
                ) : selected.stripeSyncStatus === "SYNCED" && selected.stripeCustomerId ? (
                  <span className="inline-flex max-w-[60%] items-center gap-xs rounded-pill bg-success-tint px-sm py-xs text-on-success-tint">
                    <span className="size-1.5 shrink-0 rounded-full bg-paid" aria-hidden="true" />
                    <span className="truncate font-mono text-mono-sm">
                      {selected.stripeCustomerId}
                    </span>
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-xs rounded-pill bg-warning-tint px-sm py-xs text-on-warning-tint">
                    <span className="size-1.5 rounded-full bg-warning" aria-hidden="true" />
                    <span className="font-label text-label-sm">Sync pending</span>
                  </span>
                )}
              </div>

              <div>
                <h3 className="mb-md font-label text-label-md text-on-surface">
                  Recent invoices
                </h3>
                {selected.recentInvoices.length === 0 ? (
                  <p className="rounded border border-dashed border-border p-md font-body text-body-sm text-on-surface-muted">
                    No invoices yet for this client.
                  </p>
                ) : (
                  <ul className="flex flex-col gap-sm">
                    {selected.recentInvoices.map((invoice) => (
                      <li key={invoice.id}>
                        <Link
                          href={`/dashboard/invoices/${invoice.id}`}
                          className="flex items-center justify-between gap-md rounded border border-border p-md transition-colors duration-state-change hover:bg-surface-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/30"
                        >
                          <span className="min-w-0">
                            <span className="block truncate font-mono text-mono-sm text-on-surface">
                              {invoice.invoiceNumber}
                            </span>
                            <span
                              className={cn(
                                "mt-xs block font-body text-body-sm",
                                invoice.tone === "overdue"
                                  ? "text-overdue"
                                  : "text-on-surface-muted",
                              )}
                            >
                              {invoice.dueLabel}
                            </span>
                          </span>
                          <span
                            className={cn(
                              "shrink-0 font-mono text-mono-sm tabular-nums",
                              invoice.tone === "overdue"
                                ? "text-overdue"
                                : invoice.tone === "muted"
                                  ? "text-on-surface-muted"
                                  : "text-on-surface",
                            )}
                          >
                            {invoice.amountDisplay}
                          </span>
                        </Link>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              {canManage && !selected.isDemo ? (
                <Button asChild className="h-10 w-full">
                  <Link href={`/dashboard/invoices/new?clientId=${selected.id}`}>
                    <Plus aria-hidden="true" className="size-4" />
                    Create invoice for client
                  </Link>
                </Button>
              ) : (
                <p className="rounded border border-border bg-surface-secondary px-md py-sm font-body text-body-sm text-on-surface-muted">
                  {selected.isDemo
                    ? "Sample clients are read-only. Add your own client to create invoices."
                    : "Your account has read-only access."}
                </p>
              )}
            </>
          ) : (
            <div className="flex flex-col gap-sm">
              <h2 className="font-headline text-headline-sm text-on-surface">
                Client details
              </h2>
              <p className="font-body text-body-sm text-on-surface-muted">
                {isFiltered
                  ? "No client matches the current filters."
                  : "Add a client to see balances, Stripe sync status, and recent invoices."}
              </p>
            </div>
          )}
        </aside>
      </main>
    </>
  );
}
