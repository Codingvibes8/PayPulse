import Link from "next/link";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";

export function InvoiceSetupNotice({
  title,
  description,
  href,
  action,
}: {
  title: string;
  description: string;
  href: string;
  action: string;
}) {
  return (
    <main className="min-h-screen bg-background px-6 py-10 text-foreground sm:px-10">
      <div className="mx-auto w-full max-w-3xl">
        <Link
          href="/dashboard/invoices"
          className="inline-flex items-center gap-2 text-sm text-muted-foreground transition-colors hover:text-foreground"
        >
          <ArrowLeft aria-hidden="true" className="size-4" />
          Invoices
        </Link>
        <section className="mt-8 rounded-lg border border-border bg-card p-6 sm:p-8">
          <p className="font-mono text-xs uppercase tracking-[0.18em] text-muted-foreground">Setup required</p>
          <h1 className="mt-3 font-display text-2xl font-semibold tracking-tight">{title}</h1>
          <p className="mt-2 max-w-xl text-sm leading-6 text-muted-foreground">{description}</p>
          <Button asChild className="mt-6">
            <Link href={href}>
              {action}
              <ArrowRight aria-hidden="true" className="size-4" />
            </Link>
          </Button>
        </section>
      </div>
    </main>
  );
}
