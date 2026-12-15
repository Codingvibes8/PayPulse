export default function DashboardPage() {
  return (
    <main className="min-h-screen bg-background px-6 py-12 text-foreground sm:px-10">
      <div className="mx-auto w-full max-w-6xl">
        <p className="font-mono text-xs uppercase tracking-[0.18em] text-muted-foreground">
          PayPulse · Overview
        </p>
        <h1 className="mt-4 font-display text-3xl font-semibold tracking-tight">Dashboard setup</h1>
        <p className="mt-3 max-w-xl text-sm leading-6 text-muted-foreground">
          Authentication, access controls, and the financial data foundation are ready. The dashboard
          metrics will appear as the next project milestones are completed.
        </p>
      </div>
    </main>
  );
}
