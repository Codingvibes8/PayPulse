"use client";

import {
  useActionState,
  useCallback,
  useEffect,
  useState,
  type ReactElement,
  type ReactNode,
} from "react";
import { useRouter } from "next/navigation";
import { X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Sheet,
  SheetBody,
  SheetClose,
  SheetCloseButton,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import type { Client } from "@/db/schema";
import { initialActionState } from "@/lib/action-state";
import { cn } from "@/lib/utils";
import { saveClientAction } from "./actions";
import { DeleteClientButton } from "./delete-client-button";

export function ClientSheet({
  client,
  trigger,
}: {
  client?: Client;
  trigger: ReactElement;
}) {
  const [open, setOpen] = useState(false);
  const close = useCallback(() => setOpen(false), []);
  const isEditing = Boolean(client);

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger asChild>{trigger}</SheetTrigger>
      {open ? (
        <ClientSheetForm client={client} isEditing={isEditing} onClose={close} />
      ) : null}
    </Sheet>
  );
}

const selectClass =
  "h-10 w-full rounded border border-border bg-surface px-md font-body text-body-md text-on-surface outline-none transition-colors duration-state-change focus:border-primary focus:ring-2 focus:ring-primary/20 disabled:cursor-not-allowed disabled:opacity-60";

function ClientSheetForm({
  client,
  isEditing,
  onClose,
}: {
  client?: Client;
  isEditing: boolean;
  onClose: () => void;
}) {
  const [state, formAction, isPending] = useActionState(
    saveClientAction,
    initialActionState,
  );
  const router = useRouter();

  useEffect(() => {
    if (state.status === "success") {
      router.refresh();
      onClose();
    } else if (state.status === "warning") {
      router.refresh();
    }
  }, [onClose, router, state.status]);

  return (
    <SheetContent
      aria-describedby="client-sheet-description"
      className="max-w-md sm:max-w-md"
    >
      <SheetHeader className="flex flex-row items-center justify-between gap-md space-y-0 px-lg py-lg sm:px-xl">
        <div className="min-w-0 flex-1">
          <SheetTitle>Client details</SheetTitle>
          <SheetDescription id="client-sheet-description" className="mt-xs">
            {isEditing
              ? "Update billing details and payment terms. Changes sync with Stripe."
              : "Add billing details and payment terms. The client syncs with Stripe on save."}
          </SheetDescription>
        </div>
        <SheetClose asChild>
          <button
            type="button"
            aria-label="Close"
            className="flex size-10 shrink-0 items-center justify-center rounded text-on-surface-muted transition-colors duration-state-change hover:bg-surface-secondary hover:text-on-surface"
          >
            <X aria-hidden="true" className="size-4" />
          </button>
        </SheetClose>
      </SheetHeader>
      <form action={formAction} className="flex min-h-0 flex-1 flex-col">
        <SheetBody className="flex flex-col gap-lg space-y-0 px-lg py-lg sm:px-xl sm:py-xl">
          <input type="hidden" name="id" value={client?.id ?? ""} />
          <FormField label="Company name" name="name" required>
            <Input
              id="name"
              name="name"
              autoComplete="organization"
              defaultValue={client?.name ?? ""}
              maxLength={160}
              placeholder="Northwind Logistics Inc."
              required
              disabled={isPending}
              autoFocus
            />
          </FormField>
          <FormField label="Contact name" name="contactName">
            <Input
              id="contactName"
              name="contactName"
              autoComplete="name"
              defaultValue={client?.contactName ?? ""}
              maxLength={160}
              placeholder="David Chen"
              disabled={isPending}
            />
          </FormField>
          <FormField label="Billing email" name="email" required>
            <Input
              id="email"
              name="email"
              type="email"
              autoComplete="email"
              defaultValue={client?.email ?? ""}
              maxLength={254}
              placeholder="ap@northwindlogistics.com"
              required
              disabled={isPending}
            />
          </FormField>
          <FormField label="Billing address" name="billingAddress">
            <textarea
              id="billingAddress"
              name="billingAddress"
              rows={2}
              maxLength={2000}
              defaultValue={client?.billingAddress ?? ""}
              placeholder="420 Harbor Way, Seattle, WA 98101"
              disabled={isPending}
              className="w-full rounded border border-border bg-surface p-md font-body text-body-sm text-on-surface outline-none transition-colors duration-state-change placeholder:text-on-surface-muted focus:border-primary focus:ring-2 focus:ring-primary/20 disabled:cursor-not-allowed disabled:opacity-60"
            />
          </FormField>
          <div className="grid grid-cols-1 gap-md sm:grid-cols-2">
            <FormField label="Tax ID" name="taxId">
              <Input
                id="taxId"
                name="taxId"
                defaultValue={client?.taxId ?? ""}
                maxLength={100}
                placeholder="US-84-2910412"
                disabled={isPending}
                className="font-mono text-mono-sm"
              />
            </FormField>
            <FormField label="Payment terms" name="paymentTerms">
              <select
                id="paymentTerms"
                name="paymentTerms"
                defaultValue={client?.paymentTerms ?? "NET_30"}
                disabled={isPending}
                className={selectClass}
              >
                <option value="NET_7">Net 7</option>
                <option value="NET_15">Net 15</option>
                <option value="NET_30">Net 30</option>
              </select>
            </FormField>
          </div>
          {state.status !== "idle" ? (
            <p
              role={state.status === "error" ? "alert" : "status"}
              className={cn(
                "rounded border px-md py-sm font-body text-body-sm",
                state.status === "error"
                  ? "border-danger/20 bg-danger-tint text-on-danger-tint"
                  : state.status === "warning"
                    ? "border-warning/20 bg-warning-tint text-on-warning-tint"
                    : "border-success/20 bg-success-tint text-on-success-tint",
              )}
            >
              {state.message}
            </p>
          ) : null}
        </SheetBody>
        <SheetFooter className="flex-col-reverse items-stretch gap-md border-t border-border px-lg py-lg sm:flex-row sm:flex-wrap sm:items-center sm:justify-between sm:px-xl">
          {isEditing && client && !client.isDemo ? (
            <DeleteClientButton
              clientId={client.id}
              clientName={client.name}
              onDeleted={onClose}
            />
          ) : (
            <span className="hidden sm:block" />
          )}
          <div className="flex items-center gap-md">
            <SheetCloseButton type="button" disabled={isPending} className="h-10 flex-1 px-lg sm:flex-none">
              Cancel
            </SheetCloseButton>
            <Button type="submit" disabled={isPending} className="h-10 flex-1 px-lg sm:flex-none">
              {isPending ? "Saving…" : "Save client"}
            </Button>
          </div>
        </SheetFooter>
      </form>
    </SheetContent>
  );
}

function FormField({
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
    <div className="flex flex-col gap-xs">
      <label htmlFor={name} className="font-label text-label-md text-on-surface">
        {label}
        {required ? <span className="text-danger"> *</span> : null}
      </label>
      {children}
    </div>
  );
}
