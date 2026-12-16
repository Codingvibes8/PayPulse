"use client";

import { useActionState, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2 } from "lucide-react";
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
import { initialActionState } from "@/lib/action-state";
import { resetDemoDataAction } from "./demo-data-actions";

export function DemoDataSeeder() {
  const canManage = useCanManageDashboard();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [state, formAction, isPending] = useActionState(
    resetDemoDataAction,
    initialActionState,
  );

  useEffect(() => {
    if (state.status === "success") {
      router.refresh();
    }
  }, [router, state.status]);

  if (!canManage) {
    return null;
  }

  return (
    <>
      <section className="overflow-hidden rounded-lg border border-danger/30 bg-surface">
        <header className="flex flex-col gap-md border-b border-border px-lg py-lg sm:flex-row sm:items-center sm:justify-between lg:px-xl">
          <div>
            <h2 className="font-headline text-headline-sm text-danger">Demo data</h2>
            <p className="mt-xs font-body text-body-sm text-on-surface-muted">
              Reset sample clients, invoices, and payment logs to the clean B2B demo dataset.
              Regular business records are not touched.
            </p>
          </div>
          <Button
            type="button"
            variant="destructive"
            className="h-10 shrink-0 self-start px-lg sm:self-auto"
            disabled={isPending}
            onClick={() => setOpen(true)}
          >
            Reset and seed demo data
          </Button>
        </header>

        {state.status === "success" ? (
          <div
            role="status"
            className="flex items-center gap-sm bg-success-tint px-lg py-md text-on-success-tint lg:px-xl"
          >
            <CheckCircle2 aria-hidden="true" className="size-4 shrink-0" />
            <span className="font-body text-body-sm">{state.message}</span>
          </div>
        ) : null}
        {state.status === "error" || state.status === "warning" ? (
          <div
            role={state.status === "error" ? "alert" : "status"}
            className={
              state.status === "error"
                ? "bg-danger-tint px-lg py-md text-on-danger-tint lg:px-xl"
                : "bg-warning-tint px-lg py-md text-on-warning-tint lg:px-xl"
            }
          >
            <span className="font-body text-body-sm">{state.message}</span>
          </div>
        ) : null}
      </section>

      <DialogRoot open={open} onOpenChange={setOpen}>
        {open ? (
          <DialogContent
            role="alertdialog"
            className="max-w-md p-0"
            aria-describedby="reset-demo-description"
          >
            <form action={formAction}>
              <input type="hidden" name="confirm" value="yes" />
              <div className="px-lg pb-lg pt-lg sm:px-xl sm:pb-xl sm:pt-xl">
                <DialogHeader>
                  <DialogTitle>Reset workspace data?</DialogTitle>
                  <DialogDescription
                    id="reset-demo-description"
                    className="mt-sm font-body text-body-md text-on-surface-secondary"
                  >
                    This permanently replaces the demo invoices, clients, and activity logs with
                    the default demo dataset. Regular business records are preserved.
                  </DialogDescription>
                </DialogHeader>
              </div>
              <DialogFooter className="m-0 flex-col-reverse items-stretch gap-sm border-t border-border bg-surface-secondary px-lg py-lg sm:flex-row sm:items-center sm:justify-end sm:gap-md sm:px-xl">
                <DialogClose asChild>
                  <Button
                    type="button"
                    variant="outline"
                    className="h-10 w-full px-lg sm:w-auto"
                    disabled={isPending}
                  >
                    Cancel
                  </Button>
                </DialogClose>
                <Button
                  type="submit"
                  variant="destructive"
                  className="h-10 w-full px-lg sm:w-auto"
                  disabled={isPending}
                  onClick={() => window.setTimeout(() => setOpen(false), 0)}
                >
                  {isPending ? "Resetting…" : "Reset & seed"}
                </Button>
              </DialogFooter>
            </form>
          </DialogContent>
        ) : null}
      </DialogRoot>
    </>
  );
}
