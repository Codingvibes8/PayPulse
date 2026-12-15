"use client";

import { useActionState, useCallback, useEffect, useState, type ReactElement, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Sheet,
  SheetBody,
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
import { saveClientAction } from "./actions";

export function ClientSheet({ client, trigger }: { client?: Client; trigger: ReactElement }) {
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
    <SheetContent aria-describedby="client-sheet-description">
      <SheetHeader>
        <SheetTitle>{isEditing ? "Edit client" : "Add a client"}</SheetTitle>
        <SheetDescription id="client-sheet-description">
          Client details are saved to PayPulse and synchronized with Stripe.
        </SheetDescription>
      </SheetHeader>
      <form action={formAction} className="flex min-h-0 flex-1 flex-col">
        <SheetBody>
          <input type="hidden" name="id" value={client?.id ?? ""} />
          <FormField label="Client name" name="name" required>
            <Input
              id="name"
              name="name"
              autoComplete="organization"
              defaultValue={client?.name ?? ""}
              maxLength={160}
              required
              disabled={isPending}
              autoFocus
            />
          </FormField>
          <FormField label="Email address" name="email" required>
            <Input
              id="email"
              name="email"
              type="email"
              autoComplete="email"
              defaultValue={client?.email ?? ""}
              maxLength={254}
              required
              disabled={isPending}
            />
          </FormField>
          <FormField label="Contact name" name="contactName">
            <Input
              id="contactName"
              name="contactName"
              autoComplete="name"
              defaultValue={client?.contactName ?? ""}
              maxLength={160}
              disabled={isPending}
            />
          </FormField>
          <FormField label="Billing address" name="billingAddress">
            <textarea
              id="billingAddress"
              name="billingAddress"
              rows={3}
              maxLength={2000}
              defaultValue={client?.billingAddress ?? ""}
              disabled={isPending}
              className="flex min-h-24 w-full rounded-md border border-input bg-background px-3 py-2 text-sm outline-none transition-colors placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/20 disabled:cursor-not-allowed disabled:opacity-50"
            />
          </FormField>
          <div className="grid gap-4 sm:grid-cols-2">
            <FormField label="Tax ID" name="taxId">
              <Input
                id="taxId"
                name="taxId"
                defaultValue={client?.taxId ?? ""}
                maxLength={100}
                disabled={isPending}
              />
            </FormField>
            <FormField label="Payment terms" name="paymentTerms">
              <select
                id="paymentTerms"
                name="paymentTerms"
                defaultValue={client?.paymentTerms ?? "NET_30"}
                disabled={isPending}
                className="flex h-10 w-full rounded-md border border-input bg-background px-3 text-sm outline-none transition-colors focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/20 disabled:cursor-not-allowed disabled:opacity-50"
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
        </SheetBody>
        <SheetFooter>
          <SheetCloseButton type="button" disabled={isPending}>
            Cancel
          </SheetCloseButton>
          <Button type="submit" disabled={isPending}>
            {isPending ? "Saving…" : isEditing ? "Save changes" : "Create client"}
          </Button>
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
    <div className="space-y-2">
      <label htmlFor={name} className="text-sm font-medium">
        {label}
        {required ? <span className="text-destructive"> *</span> : null}
      </label>
      {children}
    </div>
  );
}
