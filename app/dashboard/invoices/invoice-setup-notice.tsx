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
    <main className="min-h-screen bg-background p-lg text-foreground lg:p-2xl">
      <div className="mx-auto w-full max-w-2xl">
        <Link
          href="/dashboard/invoices"
          className="inline-flex items-center gap-sm font-label text-label-md text-on-surface-muted transition-colors duration-state-change hover:text-on-surface"
        >
          <ArrowLeft aria-hidden="true" className="size-4" />
          Invoices
        </Link>
        <section className="mt-lg rounded-lg border border-border bg-surface p-xl lg:p-3xl">
          <p className="font-label text-label-xs uppercase tracking-wider text-primary">
            Setup required
          </p>
          <h1 className="mt-sm font-headline text-headline-lg text-on-surface">{title}</h1>
          <p className="mt-sm max-w-xl font-body text-body-md text-on-surface-secondary">
            {description}
          </p>
          <Button asChild className="mt-xl">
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
