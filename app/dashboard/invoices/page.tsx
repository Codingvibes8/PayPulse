import Link from "next/link";
import { Button } from "@/components/ui/button";

export default function InvoicesPage() {
  return (
    <main className="min-h-screen bg-background px-6 py-10 text-foreground sm:px-10">
      <div className="mx-auto w-full max-w-6xl">
        <p className="font-mono text-xs uppercase tracking-[0.18em] text-muted-foreground">
          Receivables
        </p>
        <h1 className="mt-3 font-display text-3xl font-semibold tracking-tight">Invoices</h1>
        <p className="mt-2 max-w-xl text-sm leading-6 text-muted-foreground">
          Invoice creation and tracking will be available in the next project milestone.
        </p>
        <Button asChild variant="outline" className="mt-6">
          <Link href="/dashboard/clients">Manage clients</Link>
        </Button>
      </div>
    </main>
  );
}
