import Link from "next/link";
import { ArrowRight, Zap } from "lucide-react";
import { Button } from "@/components/ui/button";

export default function Home() {
  return (
    <main className="flex min-h-dvh items-center justify-center bg-background px-4 py-12 text-foreground sm:px-6 sm:py-16">
      <div className="w-full min-w-0 max-w-xl">
        <div className="flex items-center gap-md">
          <span className="flex size-9 items-center justify-center rounded bg-primary text-on-primary">
            <Zap aria-hidden="true" className="size-4" />
          </span>
          <span className="font-headline text-headline-sm tracking-tight text-on-surface">
            PayPulse
          </span>
        </div>
        <h1 className="mt-2xl font-headline text-display-lg-mobile text-on-surface sm:text-display-lg">
          Invoicing and receivables, without the busywork.
        </h1>
        <p className="mt-lg max-w-lg font-body text-body-lg text-on-surface-muted">
          Send invoices, collect card and ACH payments, and track outstanding balances from
          one focused workspace.
        </p>
        <Button asChild size="lg" className="mt-2xl">
          <Link href="/dashboard">
            Open dashboard
            <ArrowRight aria-hidden="true" className="size-4" />
          </Link>
        </Button>
      </div>
    </main>
  );
}
