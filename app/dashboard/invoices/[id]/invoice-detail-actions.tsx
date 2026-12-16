"use client";

import { useActionState, useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { DialogClose, DialogContent, DialogDescription, DialogHeader, DialogRoot, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { useCanManageDashboard } from "@/components/dashboard-permissions";
import { initialActionState } from "@/lib/action-state";
import { formatCentsInput } from "@/lib/invoice-calculations";
import { createCreditNoteAction, retryInvoiceEmailAction } from "../actions";

type InvoiceDetailActionsProps = {
  invoiceId: string;
  status: string;
  creditableCents: number;
  emailSentAt: string | null;
  isDemo: boolean;
};

export function InvoiceDetailActions({
  invoiceId,
  status,
  creditableCents,
  emailSentAt,
  isDemo,
}: InvoiceDetailActionsProps) {
  const canManage = useCanManageDashboard();
  const router = useRouter();
  const [dialogOpen, setDialogOpen] = useState(false);
  const [emailState, emailAction, isEmailPending] = useActionState(
    retryInvoiceEmailAction,
    initialActionState,
  );
  const handleCreditNoteSuccess = useCallback(() => {
    setDialogOpen(false);
    router.refresh();
  }, [router]);

  useEffect(() => {
    if (emailState.status === "success") {
      router.refresh();
    }
  }, [emailState.status, router]);

  if (!canManage) {
    return null;
  }

  if (isDemo) {
    return (
      <p className="mt-4 rounded-md bg-secondary px-3 py-2 text-xs leading-5 text-secondary-foreground">
        Sample invoice · read-only · client email and online payment are disabled.
      </p>
    );
  }

  const canIssueCredit = status !== "DRAFT" && status !== "VOID" && creditableCents > 0;
  const canRetryEmail = status !== "DRAFT" && !emailSentAt;

  return (
    <div className="flex flex-wrap items-center gap-2">
      {canRetryEmail ? (
        <form action={emailAction}>
          <input type="hidden" name="invoiceId" value={invoiceId} />
          <Button type="submit" variant="outline" disabled={isEmailPending}>
            {isEmailPending ? "Sending…" : "Retry invoice email"}
          </Button>
          {emailState.status !== "idle" ? (
            <p
              role={emailState.status === "error" ? "alert" : "status"}
              className={`mt-2 text-xs ${
                emailState.status === "error"
                  ? "text-destructive"
                  : emailState.status === "warning"
                    ? "text-warning"
                    : "text-success"
              }`}
            >
              {emailState.message}
            </p>
          ) : null}
        </form>
      ) : null}
      {canIssueCredit ? (
        <DialogRoot open={dialogOpen} onOpenChange={setDialogOpen}>
          <Button type="button" variant="outline" onClick={() => setDialogOpen(true)}>
            Issue credit note
          </Button>
          {dialogOpen ? (
            <DialogContent aria-describedby="credit-note-description">
              <DialogHeader>
                <DialogTitle>Issue a credit note</DialogTitle>
                <DialogDescription id="credit-note-description">
                  Record a post-finalization adjustment. Credit notes cannot exceed the remaining invoice amount.
                </DialogDescription>
              </DialogHeader>
              <CreditNoteForm
                invoiceId={invoiceId}
                creditableCents={creditableCents}
                onSuccess={handleCreditNoteSuccess}
              />
            </DialogContent>
          ) : null}
        </DialogRoot>
      ) : null}
    </div>
  );
}

function CreditNoteForm({
  invoiceId,
  creditableCents,
  onSuccess,
}: {
  invoiceId: string;
  creditableCents: number;
  onSuccess: () => void;
}) {
  const [state, formAction, isPending] = useActionState(
    createCreditNoteAction,
    initialActionState,
  );

  useEffect(() => {
    if (state.status === "success") {
      onSuccess();
    }
  }, [onSuccess, state.status]);

  return (
    <form action={formAction} className="mt-6 space-y-5">
      <input type="hidden" name="invoiceId" value={invoiceId} />
      <div className="space-y-2">
        <label htmlFor="credit-amount" className="text-sm font-medium">
          Credit amount
        </label>
        <Input
          id="credit-amount"
          name="amount"
          type="number"
          min="0.01"
          max={formatCentsInput(creditableCents)}
          step="0.01"
          inputMode="decimal"
          required
          disabled={isPending}
        />
        <p className="text-xs text-muted-foreground">
          Maximum credit available: {formatCentsInput(creditableCents)}
        </p>
      </div>
      <div className="space-y-2">
        <label htmlFor="credit-reason" className="text-sm font-medium">Reason</label>
        <textarea
          id="credit-reason"
          name="reason"
          rows={4}
          maxLength={1000}
          required
          disabled={isPending}
          className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm outline-none transition-colors focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/20 disabled:opacity-50"
          placeholder="Describe the adjustment"
        />
      </div>
      {state.status !== "idle" ? (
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
      ) : null}
      <div className="flex justify-end gap-2 border-t border-border pt-4">
        <DialogClose asChild>
          <Button type="button" variant="outline" disabled={isPending}>Cancel</Button>
        </DialogClose>
        <Button type="submit" disabled={isPending}>
          {isPending ? "Issuing…" : "Issue credit note"}
        </Button>
      </div>
    </form>
  );
}
