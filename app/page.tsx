import Link from "next/link";
import { Button } from "@/components/ui/button";

export default function Home() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-background px-6 py-16 text-foreground">
      <div className="w-full max-w-2xl">
        <p className="font-mono text-xs uppercase tracking-[0.18em] text-muted-foreground">
          PayPulse · Receivables
        </p>
        <h1 className="mt-6 font-display text-5xl font-semibold tracking-tight sm:text-6xl">
          Get paid on time.
        </h1>
        <p className="mt-5 max-w-lg text-lg leading-8 text-muted-foreground">
          Invoicing and accounts receivable, built for the way your business works.
        </p>
        <Button asChild size="lg" className="mt-8">
          <Link href="/dashboard">Open dashboard</Link>
        </Button>
      </div>
    </main>
  );
}
