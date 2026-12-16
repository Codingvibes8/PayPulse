"use client";

import { useActionState, useEffect, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { CreditCard, Landmark, Zap } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useCanManageDashboard } from "@/components/dashboard-permissions";
import type { WorkspaceSettings } from "@/db/schema";
import { initialActionState } from "@/lib/action-state";
import { cn } from "@/lib/utils";
import { saveWorkspaceSettingsAction } from "./actions";

type SettingsFormProps = {
  settings: WorkspaceSettings | undefined;
  emailConfigured: boolean;
  stripeConfigured: boolean;
  stripeLiveMode: boolean;
  children?: ReactNode;
};

const CURRENCY_OPTIONS = [
  { code: "USD", label: "USD — US Dollar ($)" },
  { code: "EUR", label: "EUR — Euro (€)" },
  { code: "GBP", label: "GBP — British Pound (£)" },
  { code: "CAD", label: "CAD — Canadian Dollar ($)" },
  { code: "AUD", label: "AUD — Australian Dollar ($)" },
];

const selectClass =
  "h-10 w-full rounded border border-border bg-surface px-md font-body text-body-md text-on-surface outline-none transition-colors duration-state-change focus:border-primary focus:ring-2 focus:ring-primary/20 disabled:cursor-not-allowed disabled:bg-surface-secondary disabled:opacity-70";

const noticeToneClass = {
  success: "border-success/20 bg-success-tint text-on-success-tint",
  warning: "border-warning/20 bg-warning-tint text-on-warning-tint",
  error: "border-danger/20 bg-danger-tint text-on-danger-tint",
  idle: "",
} as const;

export function SettingsForm({
  settings,
  emailConfigured,
  stripeConfigured,
  stripeLiveMode,
  children,
}: SettingsFormProps) {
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

  const disabled = !canManage || isPending;
  const currentCurrency = settings?.defaultCurrency ?? "USD";
  const currencyOptions = CURRENCY_OPTIONS.some((option) => option.code === currentCurrency)
    ? CURRENCY_OPTIONS
    : [{ code: currentCurrency, label: currentCurrency }, ...CURRENCY_OPTIONS];

  return (
    <>
      <header className="sticky top-0 z-20 hidden min-h-16 items-center justify-between gap-lg border-b border-border bg-surface px-lg py-md xl:px-2xl lg:flex">
        <div className="flex min-w-0 items-center gap-md">
          <h1 className="truncate font-headline text-headline-md text-on-surface">
            Workspace settings
          </h1>
          {!settings ? (
            <span className="shrink-0 rounded-pill bg-warning-tint px-md py-xs font-label text-label-sm text-on-warning-tint">
              Setup incomplete
            </span>
          ) : null}
        </div>
        {canManage ? (
          <Button
            type="submit"
            form="settings-form"
            disabled={isPending}
            className="h-10 px-lg"
          >
            {isPending ? "Saving…" : "Save changes"}
          </Button>
        ) : (
          <span className="rounded-pill bg-surface-secondary px-md py-xs font-label text-label-sm text-on-surface-secondary">
            Read only
          </span>
        )}
      </header>

      <main className="mx-auto flex w-full max-w-4xl flex-col gap-lg p-lg lg:gap-2xl lg:p-2xl">
        {!settings ? (
          <p className="rounded border border-warning/20 bg-warning-tint px-lg py-md font-body text-body-sm text-on-warning-tint">
            Workspace setup is not complete. Save these settings to start creating invoices.
          </p>
        ) : null}

        {state.status !== "idle" ? (
          <p
            role={state.status === "error" ? "alert" : "status"}
            className={cn(
              "rounded border px-lg py-md font-body text-body-sm",
              noticeToneClass[state.status],
            )}
          >
            {state.message}
          </p>
        ) : null}

        <form id="settings-form" action={formAction} className="flex flex-col gap-lg lg:gap-2xl">
          {/* 1. Company details */}
          <section className="overflow-hidden rounded-lg border border-border bg-surface">
            <header className="border-b border-border px-lg py-lg lg:px-xl">
              <h2 className="font-headline text-headline-sm text-on-surface">
                Company details
              </h2>
              <p className="mt-xs font-body text-body-sm text-on-surface-muted">
                Shown on issued invoices, PDF exports, and the public payment portal.
              </p>
            </header>
            <div className="flex flex-col gap-lg p-lg lg:p-xl">
              <div className="flex flex-col gap-lg sm:flex-row sm:items-start">
                <div className="flex size-14 shrink-0 items-center justify-center rounded-lg bg-primary text-on-primary">
                  <Zap aria-hidden="true" className="size-6" />
                </div>
                <div className="flex min-w-0 flex-1 flex-col gap-xs">
                  <label
                    htmlFor="logoUrl"
                    className="font-label text-label-md text-on-surface"
                  >
                    Workspace logo
                  </label>
                  <Input
                    id="logoUrl"
                    name="logoUrl"
                    type="url"
                    placeholder="https://example.com/logo.png"
                    defaultValue={settings?.logoUrl ?? ""}
                    disabled={disabled}
                    className="font-mono text-mono-sm"
                  />
                  <p className="font-body text-body-sm text-on-surface-muted">
                    HTTPS image URL shown on invoices and the payment portal.
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-lg md:grid-cols-2">
                <Field label="Company name" name="companyName" required>
                  <Input
                    id="companyName"
                    name="companyName"
                    autoComplete="organization"
                    placeholder="Vanguard Cloud Labs"
                    defaultValue={settings?.companyName ?? ""}
                    maxLength={160}
                    required
                    disabled={disabled}
                  />
                </Field>
                <Field label="Tax ID / EIN" name="taxId">
                  <Input
                    id="taxId"
                    name="taxId"
                    placeholder="US-94-3310291"
                    defaultValue={settings?.taxId ?? ""}
                    maxLength={100}
                    disabled={disabled}
                    className="font-mono text-mono-md"
                  />
                </Field>
                <Field label="Business address" name="address" className="md:col-span-2">
                  <textarea
                    id="address"
                    name="address"
                    rows={2}
                    maxLength={2000}
                    placeholder="548 Market St, Suite 41200, San Francisco, CA 94104"
                    defaultValue={settings?.address ?? ""}
                    disabled={disabled}
                    className="w-full rounded border border-border bg-surface p-md font-body text-body-sm text-on-surface outline-none transition-colors duration-state-change placeholder:text-on-surface-muted focus:border-primary focus:ring-2 focus:ring-primary/20 disabled:cursor-not-allowed disabled:bg-surface-secondary disabled:opacity-70"
                  />
                </Field>
                <Field label="Default currency" name="defaultCurrency">
                  <select
                    id="defaultCurrency"
                    name="defaultCurrency"
                    defaultValue={currentCurrency}
                    disabled={disabled}
                    className={selectClass}
                  >
                    {currencyOptions.map((option) => (
                      <option key={option.code} value={option.code}>
                        {option.label}
                      </option>
                    ))}
                  </select>
                </Field>
                <div className="grid grid-cols-2 gap-md">
                  <Field label="Invoice prefix" name="invoicePrefix" required>
                    <Input
                      id="invoicePrefix"
                      name="invoicePrefix"
                      autoComplete="off"
                      defaultValue={settings?.invoicePrefix ?? "INV"}
                      maxLength={10}
                      required
                      disabled={disabled}
                      className="font-mono text-mono-md"
                    />
                  </Field>
                  <Field label="Next number" name="nextInvoiceNumber" required>
                    <Input
                      id="nextInvoiceNumber"
                      name="nextInvoiceNumber"
                      type="number"
                      min={1}
                      step={1}
                      defaultValue={settings?.nextInvoiceNumber ?? 1}
                      required
                      disabled={disabled}
                      className="font-mono text-mono-md tabular-nums"
                    />
                  </Field>
                </div>
              </div>
            </div>
          </section>

          {/* 2. Notifications & Dunning */}
          <section className="overflow-hidden rounded-lg border border-border bg-surface">
            <header className="flex flex-col gap-md border-b border-border px-lg py-lg sm:flex-row sm:items-center sm:justify-between lg:px-xl">
              <div>
                <h2 className="font-headline text-headline-sm text-on-surface">
                  Notifications &amp; Dunning
                </h2>
                <p className="mt-xs font-body text-body-sm text-on-surface-muted">
                  Automated email delivery via Resend.
                </p>
              </div>
              <span
                className={cn(
                  "inline-flex shrink-0 items-center gap-xs self-start rounded-pill px-md py-xs sm:self-auto",
                  emailConfigured
                    ? "bg-success-tint text-on-success-tint"
                    : "bg-warning-tint text-on-warning-tint",
                )}
              >
                <span
                  className={cn(
                    "size-1.5 rounded-full",
                    emailConfigured ? "bg-paid" : "bg-warning",
                  )}
                  aria-hidden="true"
                />
                <span className="font-label text-label-sm">
                  {emailConfigured ? "Resend verified" : "Email not configured"}
                </span>
              </span>
            </header>
            <div className="divide-y divide-border">
              <NotificationRow
                title="Invoice sent confirmation"
                description="Emails the client their invoice and secure payment link when finalized."
              />
              <NotificationRow
                title="Payment received receipt"
                description="Emails the client and billing admin when Card or ACH settles."
              />
              <NotificationRow
                title="Automated dunning reminders"
                description="Sends reminders around the due date (-3, 0, +7, and +14 days) and marks past-due invoices overdue."
              />
            </div>
          </section>

          {/* 3. Billing & Stripe */}
          <section className="overflow-hidden rounded-lg border border-border bg-surface">
            <header className="flex flex-col gap-md border-b border-border px-lg py-lg sm:flex-row sm:items-center sm:justify-between lg:px-xl">
              <div>
                <h2 className="font-headline text-headline-sm text-on-surface">
                  Billing &amp; Stripe
                </h2>
                <p className="mt-xs font-body text-body-sm text-on-surface-muted">
                  Payment acceptance and settlement status.
                </p>
              </div>
              <span
                className={cn(
                  "inline-flex shrink-0 items-center gap-xs self-start rounded-pill px-md py-xs sm:self-auto",
                  stripeLiveMode
                    ? "bg-success-tint text-on-success-tint"
                    : stripeConfigured
                      ? "bg-warning-tint text-on-warning-tint"
                      : "bg-surface-secondary text-on-surface-secondary",
                )}
              >
                <span
                  className={cn(
                    "size-1.5 rounded-full",
                    stripeLiveMode
                      ? "bg-paid"
                      : stripeConfigured
                        ? "bg-warning"
                        : "bg-on-surface-muted",
                  )}
                  aria-hidden="true"
                />
                <span className="font-label text-label-sm">
                  {stripeLiveMode
                    ? "Live mode"
                    : stripeConfigured
                      ? "Test mode"
                      : "Not configured"}
                </span>
              </span>
            </header>
            <div className="flex flex-col gap-md p-lg lg:p-xl">
              <div className="grid grid-cols-1 gap-md md:grid-cols-2">
                <PaymentMethodRow
                  icon={<CreditCard aria-hidden="true" className="size-4" />}
                  label="Credit & Debit Cards"
                  enabled={stripeConfigured}
                />
                <PaymentMethodRow
                  icon={<Landmark aria-hidden="true" className="size-4" />}
                  label="US Bank Account (ACH)"
                  enabled={stripeConfigured}
                />
              </div>
              <p className="font-body text-body-sm text-on-surface-muted">
                API keys and webhook signing secrets are managed securely in environment
                configuration and never displayed here.
              </p>
            </div>
          </section>

          {canManage ? (
            <div className="lg:hidden">
              <Button type="submit" className="h-11 w-full" disabled={isPending}>
                {isPending ? "Saving…" : "Save changes"}
              </Button>
            </div>
          ) : (
            <p className="rounded border border-border bg-surface-secondary px-lg py-md font-body text-body-sm text-on-surface-secondary">
              Your account has read-only access. Workspace settings cannot be changed.
            </p>
          )}
        </form>

        {children}
      </main>
    </>
  );
}

function Field({
  label,
  name,
  required = false,
  className,
  children,
}: {
  label: string;
  name: string;
  required?: boolean;
  className?: string;
  children: ReactNode;
}) {
  return (
    <div className={cn("flex min-w-0 flex-col gap-xs", className)}>
      <label htmlFor={name} className="font-label text-label-md text-on-surface">
        {label}
        {required ? <span className="text-danger"> *</span> : null}
      </label>
      {children}
    </div>
  );
}

function NotificationRow({
  title,
  description,
}: {
  title: string;
  description: string;
}) {
  return (
    <div className="flex items-start justify-between gap-lg px-lg py-lg lg:px-xl">
      <div className="min-w-0 flex-1">
        <p className="font-title text-title-sm text-on-surface">{title}</p>
        <p className="mt-xs font-body text-body-sm text-on-surface-muted">{description}</p>
      </div>
      <input
        type="checkbox"
        checked
        readOnly
        disabled
        aria-label={`${title} enabled`}
        className="size-5 shrink-0 rounded border-border-strong accent-primary disabled:opacity-100"
      />
    </div>
  );
}

function PaymentMethodRow({
  icon,
  label,
  enabled,
}: {
  icon: ReactNode;
  label: string;
  enabled: boolean;
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-md rounded border border-border bg-surface-secondary p-md">
      <div className="flex min-w-0 items-center gap-md">
        <span className="shrink-0 text-on-surface">{icon}</span>
        <span className="font-label text-label-md text-on-surface">{label}</span>
      </div>
      <span
        className={cn(
          "shrink-0 font-label text-label-sm",
          enabled ? "text-on-success-tint" : "text-on-surface-muted",
        )}
      >
        {enabled ? "Enabled" : "Setup required"}
      </span>
    </div>
  );
}
