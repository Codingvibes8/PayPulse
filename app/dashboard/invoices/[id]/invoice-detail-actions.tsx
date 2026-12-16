"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useActionState, useEffect, useState } from "react";
import {
  AlertTriangle,
  ArrowLeft,
  Ban,
  Download,
  Mail,
  Pencil,
  ReceiptText,
  Send,
  X,
} from "lucide-react";
import { InvoiceStatusBadge } from "@/components/invoice-status-badge";
import { Button } from "@/components/ui/button";
import {
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogRoot,
  DialogTitle,
} from "@/components/ui/dialog";
import { initialActionState } from "@/lib/action-state";
import { formatCurrency, parseCurrencyToCents } from "@/lib/invoice-calculations";
import { cn } from "@/lib/utils";
import {
  createCreditNoteAction,
  retryInvoiceEmailAction,
  sendInvoiceReminderAction,
  voidInvoiceAction,
} from "../actions";

type InvoiceDetailActionsProps = {
  invoiceId: string;
  invoiceNumber: string;
  clientName: string;
  status: string;
  currency: string;
  balanceDueCents: number;
  amountPaidCents: number;
  creditableCents: number;
  isDemo: boolean;
  canManage: boolean;
};

const noticeToneClass = {
  success: "border-success/20 bg-success-tint text-on-success-tint",
  warning: "border-warning/20 bg-warning-tint text-on-warning-tint",
  error: "border-danger/20 bg-danger-tint text-on-danger-tint",
  idle: "",
} as const;

export function InvoiceDetailActions({
  invoiceId,
  invoiceNumber,
  clientName,
  status,
  currency,
  balanceDueCents,
  amountPaidCents,
  creditableCents,
  isDemo,
  canManage,
}: InvoiceDetailActionsProps) {
  const router = useRouter();
  const [creditOpen, setCreditOpen] = useState(false);
  const [voidOpen, setVoidOpen] = useState(false);
  const [reminderState, reminderAction, isReminderPending] = useActionState(
    sendInvoiceReminderAction,
    initialActionState,
  );

  useEffect(() => {
    if (reminderState.status === "success") {
      router.refresh();
    }
  }, [reminderState.status, router]);

  const isDraft = status === "DRAFT";
  const isVoid = status === "VOID";
  const isPaid = status === "PAID";
  const isOpen = status === "SENT" || status === "PARTIAL" || status === "OVERDUE";
  const canManageLive = canManage && !isDemo;
  const canIssueCredit = canManageLive && !isDraft && !isVoid && creditableCents > 0;
  const canSendReminder = canManageLive && isOpen && balanceDueCents > 0;
  const canVoid = canManageLive && !isDraft && !isVoid && !isPaid;

  const downloadPdfButton = (
    <Button asChild variant="outline" className="h-10 w-full justify-center px-md sm:w-auto">
      <a href={`/api/invoices/${invoiceId}/pdf`}>
        <Download aria-hidden="true" className="size-4" />
        Download PDF
      </a>
    </Button>
  );

  const reminderButton =
    canSendReminder ? (
      <form action={reminderAction} className="w-full sm:w-auto">
        <input type="hidden" name="invoiceId" value={invoiceId} />
        <Button
          type="submit"
          disabled={isReminderPending}
          className="h-10 w-full justify-center px-lg sm:w-auto"
        >
          <Send aria-hidden="true" className="size-4" />
          {isReminderPending ? "Sending…" : "Send Reminder"}
        </Button>
      </form>
    ) : null;

  const creditButton = canIssueCredit ? (
    <Button
      type="button"
      variant="outline"
      className="h-10 w-full justify-center px-md sm:w-auto"
      onClick={() => setCreditOpen(true)}
    >
      <ReceiptText aria-hidden="true" className="size-4" />
      Issue Credit Note
    </Button>
  ) : null;

  const voidButton = canVoid ? (
    <Button
      type="button"
      variant="outline"
      className="h-10 w-full justify-center border-border px-md text-danger hover:bg-danger-tint hover:text-danger sm:w-auto"
      onClick={() => setVoidOpen(true)}
    >
      <Ban aria-hidden="true" className="size-4" />
      Void
    </Button>
  ) : null;

  const editDraftButton =
    canManageLive && isDraft ? (
      <Button asChild className="h-10 w-full justify-center px-md sm:w-auto">
        <Link href={`/dashboard/invoices/${invoiceId}/edit`}>
          <Pencil aria-hidden="true" className="size-4" />
          Edit draft
        </Link>
      </Button>
    ) : null;

  const notice =
    reminderState.status !== "idle" ? (
      <p
        role={reminderState.status === "error" ? "alert" : "status"}
        className={cn(
          "rounded border px-lg py-md font-body text-body-sm",
          noticeToneClass[reminderState.status],
        )}
      >
        {reminderState.message}
      </p>
    ) : null;

  return (
    <>
      <header className="sticky top-0 z-20 hidden min-h-16 flex-wrap items-center justify-between gap-md border-b border-border bg-surface px-lg py-md xl:px-2xl lg:flex">
        <div className="flex min-w-0 flex-1 items-center gap-md">
          <Link
            href="/dashboard/invoices"
            aria-label="Back to invoices"
            className="flex size-9 shrink-0 items-center justify-center rounded border border-border bg-surface text-on-surface-secondary transition-colors duration-state-change hover:bg-surface-secondary"
          >
            <ArrowLeft aria-hidden="true" className="size-4" />
          </Link>
          <div className="flex min-w-0 flex-wrap items-center gap-sm xl:gap-md">
            <h1 className="shrink-0 font-mono text-mono-lg tabular-nums text-on-surface">
              {invoiceNumber}
            </h1>
            <InvoiceStatusBadge status={status} />
            <span className="min-w-0 truncate font-body text-body-md text-on-surface-muted">
              {clientName}
            </span>
          </div>
        </div>

        <div className="flex shrink-0 flex-wrap items-center justify-end gap-sm">
          {downloadPdfButton}
          {creditButton}
          {reminderButton}
          {voidButton}
          {editDraftButton}
        </div>
      </header>

      <div className="border-b border-border bg-surface p-lg lg:hidden">
        <div className="flex items-center gap-md">
          <Link
            href="/dashboard/invoices"
            aria-label="Back to invoices"
            className="flex size-9 shrink-0 items-center justify-center rounded border border-border bg-surface text-on-surface-secondary transition-colors duration-state-change hover:bg-surface-secondary"
          >
            <ArrowLeft aria-hidden="true" className="size-4" />
          </Link>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-sm">
              <h1 className="font-mono text-mono-lg tabular-nums text-on-surface">
                {invoiceNumber}
              </h1>
              <InvoiceStatusBadge status={status} />
            </div>
            <p className="mt-xs truncate font-body text-body-sm text-on-surface-muted">
              {clientName}
            </p>
          </div>
        </div>
        {!isDemo || canManage ? (
          <div className="mt-md grid grid-cols-1 items-center gap-sm sm:flex sm:flex-wrap">
            {downloadPdfButton}
            {creditButton}
            {reminderButton}
            {voidButton}
            {editDraftButton}
          </div>
        ) : (
          <div className="mt-md flex items-center gap-sm">{downloadPdfButton}</div>
        )}
      </div>

      {(notice || isVoid || (isDemo && canManage)) && (
        <div className="flex flex-col gap-sm px-lg pt-lg lg:px-2xl lg:pt-xl">
          {isVoid ? (
            <p className="rounded border border-danger/20 bg-danger-tint px-lg py-md font-body text-body-sm text-on-danger-tint">
              This invoice was voided. Payment records and activity history are preserved for
              audit compliance.
            </p>
          ) : null}
          {isDemo && canManage ? (
            <p className="rounded border border-border bg-surface-secondary px-lg py-md font-body text-body-sm text-on-surface-secondary">
              Sample invoice · read-only · client email and online payment are disabled.
            </p>
          ) : null}
          {notice}
        </div>
      )}

      <DialogRoot open={creditOpen} onOpenChange={setCreditOpen}>
        {creditOpen ? (
          <DialogContent className="max-w-lg p-0" aria-describedby="credit-note-description">
            <div className="flex items-start justify-between gap-md border-b border-border px-lg py-lg sm:px-xl">
              <DialogHeader>
                <DialogTitle>Issue Credit Note</DialogTitle>
                <DialogDescription id="credit-note-description">
                  {invoiceNumber} · {clientName}
                </DialogDescription>
              </DialogHeader>
              <DialogClose asChild>
                <button
                  type="button"
                  aria-label="Close"
                  className="flex size-8 shrink-0 items-center justify-center rounded text-on-surface-muted transition-colors duration-state-change hover:bg-surface-secondary"
                >
                  <X aria-hidden="true" className="size-4" />
                </button>
              </DialogClose>
            </div>
            <CreditNoteForm
              invoiceId={invoiceId}
              currency={currency}
              balanceDueCents={balanceDueCents}
              creditableCents={creditableCents}
              onSuccess={() => {
                setCreditOpen(false);
                router.refresh();
              }}
            />
          </DialogContent>
        ) : null}
      </DialogRoot>

      <DialogRoot open={voidOpen} onOpenChange={setVoidOpen}>
        {voidOpen ? (
          <DialogContent
            role="alertdialog"
            className="max-w-md p-0"
            aria-describedby="void-invoice-description"
          >
            <div className="px-lg pb-sm pt-lg sm:px-xl sm:pt-xl">
              <DialogHeader>
                <DialogTitle>Void {invoiceNumber}?</DialogTitle>
                <DialogDescription id="void-invoice-description">
                  {clientName} · {formatCurrency(balanceDueCents, currency)} remaining
                </DialogDescription>
              </DialogHeader>
            </div>
            <VoidForm
              invoiceId={invoiceId}
              currency={currency}
              amountPaidCents={amountPaidCents}
              onSuccess={() => {
                setVoidOpen(false);
                router.refresh();
              }}
            />
          </DialogContent>
        ) : null}
      </DialogRoot>
    </>
  );
}

function CreditNoteForm({
  invoiceId,
  currency,
  balanceDueCents,
  creditableCents,
  onSuccess,
}: {
  invoiceId: string;
  currency: string;
  balanceDueCents: number;
  creditableCents: number;
  onSuccess: () => void;
}) {
  const [state, formAction, isPending] = useActionState(
    createCreditNoteAction,
    initialActionState,
  );
  const [amount, setAmount] = useState("");

  useEffect(() => {
    if (state.status === "success") {
      onSuccess();
    }
  }, [onSuccess, state.status]);

  const enteredCents = parseCurrencyToCents(amount) ?? 0;
  const updatedBalance = Math.max(0, balanceDueCents - enteredCents);

  return (
    <form action={formAction}>
      <input type="hidden" name="invoiceId" value={invoiceId} />
      <div className="flex flex-col gap-lg px-lg py-lg sm:px-xl sm:py-xl">
        <div className="flex items-start gap-sm rounded border border-warning/20 bg-warning-tint p-md">
          <AlertTriangle aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-warning" />
          <p className="font-body text-body-sm text-on-warning-tint">
            Issuing a credit note permanently adjusts the issued invoice balance and cannot be
            undone.
          </p>
        </div>

        <div className="flex flex-col gap-xs">
          <label htmlFor="credit-amount" className="font-label text-label-md text-on-surface">
            Credit amount{" "}
            <span className="font-normal text-on-surface-muted">
              (Max: {formatCurrency(creditableCents, currency)})
            </span>
          </label>
          <div className="flex h-10 items-center rounded border border-border bg-surface px-md focus-within:border-primary focus-within:ring-2 focus-within:ring-primary/20">
            <span className="mr-xs font-mono text-mono-md text-on-surface-muted">
              {currency}
            </span>
            <input
              id="credit-amount"
              name="amount"
              type="text"
              inputMode="decimal"
              value={amount}
              onChange={(event) => setAmount(event.target.value)}
              placeholder="0.00"
              autoComplete="off"
              required
              disabled={isPending}
              className="h-full min-w-0 flex-1 bg-transparent font-mono text-mono-md tabular-nums text-on-surface outline-none placeholder:text-on-surface-muted"
            />
          </div>
          <p className="font-body text-body-sm text-on-surface-muted">
            Enter an amount greater than zero with at most two decimals.
          </p>
        </div>

        <div className="flex flex-col gap-xs">
          <label htmlFor="credit-reason" className="font-label text-label-md text-on-surface">
            Reason
          </label>
          <textarea
            id="credit-reason"
            name="reason"
            rows={3}
            maxLength={1000}
            required
            disabled={isPending}
            placeholder="Describe the adjustment, e.g., service-level credit for Q4 maintenance window."
            className="rounded border border-border bg-surface p-md font-body text-body-sm text-on-surface outline-none transition-colors duration-state-change placeholder:text-on-surface-muted focus:border-primary focus:ring-2 focus:ring-primary/20 disabled:opacity-60"
          />
        </div>

        <div className="flex items-center justify-between gap-md rounded border border-border bg-surface-secondary p-md">
          <span className="font-label text-label-md text-on-surface-secondary">
            Updated remaining balance
          </span>
          <span className="font-mono text-mono-md tabular-nums text-on-surface">
            {formatCurrency(updatedBalance, currency)}
          </span>
        </div>

        {state.status !== "idle" && state.status !== "success" ? (
          <p
            role={state.status === "error" ? "alert" : "status"}
            className={cn(
              "rounded border px-md py-sm font-body text-body-sm",
              noticeToneClass[state.status],
            )}
          >
            {state.message}
          </p>
        ) : null}
      </div>

      <div className="flex flex-col-reverse items-stretch gap-sm border-t border-border bg-surface-secondary px-lg py-lg sm:flex-row sm:items-center sm:justify-end sm:gap-md sm:px-xl">
        <DialogClose asChild>
          <Button
            type="button"
            variant="outline"
            className="w-full bg-surface sm:w-auto"
            disabled={isPending}
          >
            Cancel
          </Button>
        </DialogClose>
        <Button
          type="submit"
          className="w-full sm:w-auto"
          disabled={isPending || enteredCents <= 0}
        >
          {isPending ? "Issuing…" : "Issue Credit Note"}
        </Button>
      </div>
    </form>
  );
}

function VoidForm({
  invoiceId,
  currency,
  amountPaidCents,
  onSuccess,
}: {
  invoiceId: string;
  currency: string;
  amountPaidCents: number;
  onSuccess: () => void;
}) {
  const [state, formAction, isPending] = useActionState(voidInvoiceAction, initialActionState);

  useEffect(() => {
    if (state.status === "success") {
      onSuccess();
    }
  }, [onSuccess, state.status]);

  return (
    <form action={formAction}>
      <input type="hidden" name="invoiceId" value={invoiceId} />
      <div className="flex flex-col gap-md px-lg pb-lg sm:px-xl sm:pb-xl">
        <p className="font-body text-body-sm text-on-surface-secondary">
          Voiding cancels the remaining balance due. Existing payment records
          {amountPaidCents > 0 ? (
            <>
              {" "}
              (<span className="font-mono">{formatCurrency(amountPaidCents, currency)}</span>)
            </>
          ) : null}{" "}
          and activity history remain preserved for audit compliance.
        </p>
        <div className="flex flex-col gap-xs">
          <label htmlFor="void-reason" className="font-label text-label-md text-on-surface">
            Void reason (required)
          </label>
          <input
            id="void-reason"
            name="reason"
            type="text"
            required
            maxLength={500}
            disabled={isPending}
            placeholder="e.g., Duplicate billing cycle"
            className="h-10 rounded border border-border bg-surface px-md font-body text-body-sm text-on-surface outline-none transition-colors duration-state-change placeholder:text-on-surface-muted focus:border-danger focus:ring-2 focus:ring-danger/20 disabled:opacity-60"
          />
        </div>
        {state.status !== "idle" && state.status !== "success" ? (
          <p
            role="alert"
            className="rounded border border-danger/20 bg-danger-tint px-md py-sm font-body text-body-sm text-on-danger-tint"
          >
            {state.message}
          </p>
        ) : null}
      </div>
      <div className="flex flex-col-reverse items-stretch gap-sm border-t border-border bg-surface-secondary px-lg py-lg sm:flex-row sm:items-center sm:justify-end sm:gap-md sm:px-xl">
        <DialogClose asChild>
          <Button
            type="button"
            variant="outline"
            className="w-full bg-surface sm:w-auto"
            disabled={isPending}
          >
            Cancel
          </Button>
        </DialogClose>
        <Button type="submit" variant="destructive" className="w-full sm:w-auto" disabled={isPending}>
          {isPending ? "Voiding…" : "Void Invoice"}
        </Button>
      </div>
    </form>
  );
}

export function RetryEmailForm({ invoiceId }: { invoiceId: string }) {
  const router = useRouter();
  const [state, formAction, isPending] = useActionState(
    retryInvoiceEmailAction,
    initialActionState,
  );

  useEffect(() => {
    if (state.status === "success") {
      router.refresh();
    }
  }, [state.status, router]);

  return (
    <form action={formAction} className="mt-sm">
      <input type="hidden" name="invoiceId" value={invoiceId} />
      <button
        type="submit"
        disabled={isPending}
        className="inline-flex h-8 items-center gap-xs rounded border border-border bg-surface px-md font-label text-label-sm text-on-surface transition-colors duration-state-change hover:bg-surface-secondary disabled:opacity-50"
      >
        <Mail aria-hidden="true" className="size-3.5" />
        {isPending ? "Sending…" : "Send invoice email"}
      </button>
      {state.status !== "idle" ? (
        <p
          role={state.status === "error" ? "alert" : "status"}
          className={cn(
            "mt-xs font-body text-body-sm",
            state.status === "error"
              ? "text-danger"
              : state.status === "warning"
                ? "text-warning"
                : "text-success",
          )}
        >
          {state.message}
        </p>
      ) : null}
    </form>
  );
}
