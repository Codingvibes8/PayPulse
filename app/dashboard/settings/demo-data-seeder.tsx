"use client";

import { useActionState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { useCanManageDashboard } from "@/components/dashboard-permissions";
import { Button } from "@/components/ui/button";
import { initialActionState } from "@/lib/action-state";
import { resetDemoDataAction } from "./demo-data-actions";

export function DemoDataSeeder() {
  const canManage = useCanManageDashboard();
  const router = useRouter();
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
    <section className="rounded-lg border border-border bg-card p-6 shadow-[0_1px_0_0_rgba(26,28,26,0.06)] sm:p-8">
      <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="font-display text-lg font-semibold">Demo data</h2>
          <p className="mt-1 max-w-2xl text-sm leading-6 text-muted-foreground">
            Reset the sample clients and invoices used for sales demos. Regular records are not
            touched; emailed or payment-linked demo invoices are protected from reset.
          </p>
        </div>
        <form
          action={formAction}
          onSubmit={(event) => {
            if (
              !window.confirm(
                "Reset only the PayPulse demo records? Regular business records will be preserved.",
              )
            ) {
              event.preventDefault();
            }
          }}
        >
          <input type="hidden" name="confirm" value="yes" />
          <Button type="submit" variant="outline" disabled={isPending}>
            {isPending ? "Resetting demo data…" : "Reset demo data"}
          </Button>
        </form>
      </div>
      {state.status !== "idle" ? (
        <p
          role={state.status === "error" ? "alert" : "status"}
          className={`mt-4 text-sm ${
            state.status === "error"
              ? "text-destructive"
              : state.status === "warning"
                ? "text-warning"
                : "text-success"
          }`}
        >
          {state.message}
        </p>
      ) : null}
    </section>
  );
}
