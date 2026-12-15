"use client";

import { useActionState, useEffect, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { initialActionState } from "@/lib/action-state";
import type { ActionState } from "@/lib/action-state";
import type { WorkspaceSettings } from "@/db/schema";
import { useCanManageDashboard } from "@/components/dashboard-permissions";
import { saveWorkspaceSettingsAction } from "./actions";

type SettingsFormProps = {
  settings: WorkspaceSettings | undefined;
};

function Feedback({ state }: { state: ActionState }) {
  if (state.status === "idle") {
    return null;
  }

  return (
    <p
      role={state.status === "error" ? "alert" : "status"}
      className={
        state.status === "error"
          ? "text-sm text-destructive"
          : state.status === "warning"
            ? "text-sm text-warning"
            : "text-sm text-success"
      }
    >
      {state.message}
    </p>
  );
}

export function SettingsForm({ settings }: SettingsFormProps) {
  const canManage = useCanManageDashboard();
  const [state, formAction, isPending] = useActionState(
    saveWorkspaceSettingsAction,
    initialActionState,
  );
  const router = useRouter();

  useEffect(() => {
    if (state.status === "success") {
      router.refresh();
    }
  }, [router, state.status]);

  return (
    <form action={formAction} className="space-y-8">
      <section className="rounded-lg border border-border bg-card p-6 shadow-[0_1px_0_0_rgba(26,28,26,0.06)] sm:p-8">
        <div className="mb-6">
          <h2 className="font-display text-lg font-semibold">Business identity</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            These details appear on invoices and payment pages.
          </p>
        </div>
        <div className="grid gap-5 sm:grid-cols-2">
          <Field label="Company name" name="companyName" required>
            <Input
              id="companyName"
              name="companyName"
              autoComplete="organization"
              defaultValue={settings?.companyName ?? ""}
              maxLength={160}
              required
              disabled={!canManage || isPending}
            />
          </Field>
          <Field label="Tax ID" name="taxId">
            <Input
              id="taxId"
              name="taxId"
              defaultValue={settings?.taxId ?? ""}
              maxLength={100}
              disabled={!canManage || isPending}
            />
          </Field>
          <Field label="Logo URL" name="logoUrl">
            <Input
              id="logoUrl"
              name="logoUrl"
              type="url"
              placeholder="https://example.com/logo.png"
              defaultValue={settings?.logoUrl ?? ""}
              disabled={!canManage || isPending}
            />
          </Field>
          <Field label="Default currency" name="defaultCurrency">
            <Input
              id="defaultCurrency"
              name="defaultCurrency"
              autoComplete="off"
              defaultValue={settings?.defaultCurrency ?? "USD"}
              maxLength={3}
              required
              disabled={!canManage || isPending}
            />
          </Field>
          <div className="sm:col-span-2">
            <Field label="Business address" name="address">
              <textarea
                id="address"
                name="address"
                rows={3}
                maxLength={2000}
                defaultValue={settings?.address ?? ""}
                disabled={!canManage || isPending}
                className="flex min-h-24 w-full rounded-md border border-input bg-background px-3 py-2 text-sm shadow-[0_1px_0_0_rgba(26,28,26,0.04)] outline-none transition-colors placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/20 disabled:cursor-not-allowed disabled:opacity-50"
              />
            </Field>
          </div>
        </div>
      </section>

      <section className="rounded-lg border border-border bg-card p-6 shadow-[0_1px_0_0_rgba(26,28,26,0.06)] sm:p-8">
        <div className="mb-6">
          <h2 className="font-display text-lg font-semibold">Invoice numbering</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Choose the prefix and next number for invoices you create.
          </p>
        </div>
        <div className="grid gap-5 sm:grid-cols-2">
          <Field label="Invoice prefix" name="invoicePrefix">
            <Input
              id="invoicePrefix"
              name="invoicePrefix"
              autoComplete="off"
              defaultValue={settings?.invoicePrefix ?? "INV"}
              maxLength={10}
              required
              disabled={!canManage || isPending}
            />
          </Field>
          <Field label="Next invoice number" name="nextInvoiceNumber">
            <Input
              id="nextInvoiceNumber"
              name="nextInvoiceNumber"
              type="number"
              min={1}
              step={1}
              defaultValue={settings?.nextInvoiceNumber ?? 1}
              required
              disabled={!canManage || isPending}
            />
          </Field>
        </div>
      </section>

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <Feedback state={state} />
        {canManage ? (
          <Button type="submit" disabled={isPending}>
            {isPending ? "Saving…" : "Save settings"}
          </Button>
        ) : (
          <p className="text-sm text-muted-foreground">Your account is read-only.</p>
        )}
      </div>
    </form>
  );
}

function Field({
  label,
  name,
  required = false,
  children,
}: {
  label: string;
  name: string;
  required?: boolean;
  children: ReactNode;
}) {
  return (
    <div className="space-y-2">
      <label htmlFor={name} className="text-sm font-medium">
        {label}
        {required ? <span className="text-destructive"> *</span> : null}
      </label>
      {children}
    </div>
  );
}
