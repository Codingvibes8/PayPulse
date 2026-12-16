"use client";

import Link from "next/link";
import { Search, UserPlus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useCanManageDashboard } from "@/components/dashboard-permissions";
import type { Client } from "@/db/schema";
import { ClientSheet } from "./client-sheet";
import { DeleteClientButton } from "./delete-client-button";

type PaymentTerm = Client["paymentTerms"];

type ClientDirectoryProps = {
  clients: Client[];
  query: string;
  paymentTerm: PaymentTerm | undefined;
};

const paymentTermLabels: Record<PaymentTerm, string> = {
  NET_7: "Net 7",
  NET_15: "Net 15",
  NET_30: "Net 30",
};

export function ClientDirectory({ clients, query, paymentTerm }: ClientDirectoryProps) {
  const canManage = useCanManageDashboard();

  return (
    <div className="mx-auto w-full max-w-6xl px-6 py-10 sm:px-10">
      <div className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="font-mono text-xs uppercase tracking-[0.18em] text-muted-foreground">
            Directory
          </p>
          <h1 className="mt-3 font-display text-3xl font-semibold tracking-tight">Clients</h1>
          <p className="mt-2 text-sm text-muted-foreground">
            Manage billing details, payment terms, and Stripe customer records.
          </p>
        </div>
        {canManage ? (
          <ClientSheet
            trigger={
              <Button>
                <UserPlus aria-hidden="true" className="size-4" />
                Add client
              </Button>
            }
          />
        ) : null}
      </div>

      <form
        action="/dashboard/clients"
        method="get"
        className="mt-8 flex flex-col gap-3 rounded-lg border border-border bg-card p-4 sm:flex-row sm:items-center"
      >
        <div className="relative min-w-0 flex-1">
          <Search
            aria-hidden="true"
            className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
          />
          <Input
            name="q"
            aria-label="Search clients"
            placeholder="Search name or email"
            defaultValue={query}
            maxLength={100}
            className="pl-9"
          />
        </div>
        <select
          name="terms"
          aria-label="Filter by payment terms"
          defaultValue={paymentTerm ?? ""}
          className="h-10 rounded-md border border-input bg-background px-3 text-sm outline-none focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/20"
        >
          <option value="">All payment terms</option>
          <option value="NET_7">Net 7</option>
          <option value="NET_15">Net 15</option>
          <option value="NET_30">Net 30</option>
        </select>
        <div className="flex gap-2">
          <Button type="submit" variant="outline">
            Filter
          </Button>
          {query || paymentTerm ? (
            <Button asChild type="button" variant="ghost">
              <Link href="/dashboard/clients">Clear</Link>
            </Button>
          ) : null}
        </div>
      </form>

      <div className="mt-5 flex items-center justify-between text-sm text-muted-foreground">
        <p>
          {clients.length} {clients.length === 1 ? "client" : "clients"}
        </p>
        {query || paymentTerm ? <p>Filtered results</p> : null}
      </div>

      <div className="mt-3 overflow-hidden rounded-lg border border-border bg-card shadow-[0_1px_0_0_rgba(26,28,26,0.06)]">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[760px] text-left text-sm">
            <thead className="bg-surface-container-low text-xs uppercase tracking-wide text-muted-foreground">
              <tr>
                <th scope="col" className="px-5 py-3 font-medium">Client</th>
                <th scope="col" className="px-5 py-3 font-medium">Contact</th>
                <th scope="col" className="px-5 py-3 font-medium">Terms</th>
                <th scope="col" className="px-5 py-3 font-medium">Stripe</th>
                <th scope="col" className="px-5 py-3 text-right font-medium">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {clients.map((client) => (
                <tr key={client.id} className="transition-colors hover:bg-surface-container-low/70">
                  <td className="px-5 py-4">
                    <p className="font-medium text-foreground">{client.name}</p>
                    <p className="mt-1 text-xs text-muted-foreground">{client.email}</p>
                    {client.isDemo ? (
                      <span className="mt-2 inline-flex rounded bg-secondary px-2 py-0.5 text-[10px] font-medium uppercase tracking-wide text-secondary-foreground">
                        Demo
                      </span>
                    ) : null}
                  </td>
                  <td className="px-5 py-4 text-muted-foreground">
                    {client.contactName || "—"}
                  </td>
                  <td className="px-5 py-4">
                    <span className="inline-flex rounded bg-surface-container px-2 py-1 text-xs font-medium text-on-surface-variant">
                      {paymentTermLabels[client.paymentTerms]}
                    </span>
                  </td>
                  <td className="px-5 py-4">
                    {client.isDemo ? (
                      <span className="text-xs text-muted-foreground">Sample record</span>
                    ) : client.stripeSyncStatus === "SYNCED" && client.stripeCustomerId ? (
                      <span className="inline-flex items-center gap-2 text-xs font-medium text-success">
                        <span className="size-1.5 rounded-full bg-success" aria-hidden="true" />
                        Synced
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-2 text-xs font-medium text-warning">
                        <span className="size-1.5 rounded-full bg-warning" aria-hidden="true" />
                        Sync pending
                      </span>
                    )}
                  </td>
                  <td className="px-5 py-4">
                    {canManage && !client.isDemo ? (
                      <div className="flex items-center justify-end gap-1">
                        <ClientSheet
                          client={client}
                          trigger={
                            <Button size="sm" variant="outline">
                              {client.stripeCustomerId ? "Edit" : "Edit / retry sync"}
                            </Button>
                          }
                        />
                        <DeleteClientButton clientId={client.id} clientName={client.name} />
                      </div>
                    ) : client.isDemo ? (
                      <span className="block text-right text-xs text-muted-foreground">
                        Demo record · read only
                      </span>
                    ) : (
                      <span className="block text-right text-xs text-muted-foreground">Read only</span>
                    )}
                  </td>
                </tr>
              ))}
              {clients.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-5 py-14 text-center">
                    <p className="font-medium">No clients found</p>
                    <p className="mt-1 text-sm text-muted-foreground">
                      {query || paymentTerm
                        ? "Try changing the search or payment-term filter."
                        : "Add your first client to start building your directory."}
                    </p>
                  </td>
                </tr>
              ) : null}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
