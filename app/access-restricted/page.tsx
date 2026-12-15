import Link from "next/link";

export default function AccessRestrictedPage() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-background px-6 py-16 text-foreground">
      <section className="w-full max-w-md rounded-lg border border-border bg-card p-8 shadow-[0_1px_0_0_rgba(26,28,26,0.06)]">
        <p className="font-mono text-xs uppercase tracking-[0.18em] text-muted-foreground">
          PayPulse
        </p>
        <h1 className="mt-5 font-display text-2xl font-semibold">Access restricted</h1>
        <p className="mt-3 text-sm leading-6 text-muted-foreground">
          This account is not authorized to access the dashboard. Contact your workspace administrator
          if you think you should have access.
        </p>
        <Link
          href="/"
          className="mt-6 inline-flex h-10 items-center justify-center rounded-md border border-border px-4 text-sm font-medium transition-colors hover:bg-muted"
        >
          Return home
        </Link>
      </section>
    </main>
  );
}
