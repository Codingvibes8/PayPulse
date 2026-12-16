import Link from "next/link";
import { Download, TrendingUp } from "lucide-react";
import { Button } from "@/components/ui/button";
import { getArDashboardData } from "@/lib/ar-dashboard-data";
import { AR_AGING_BUCKETS } from "@/lib/ar-calculations";
import { formatCurrency } from "@/lib/invoice-calculations";
import { AgingChart, type AgingChartSeries } from "./aging-chart";

function metricValue(
  currencies: Awaited<ReturnType<typeof getArDashboardData>>["currencies"],
  select: (summary: (typeof currencies)[number]) => bigint,
) {
  return currencies.map((summary) => ({
    currency: summary.currency,
    value: select(summary),
  }));
}

function MetricCard({
  label,
  description,
  values,
}: {
  label: string;
  description: string;
  values: Array<{ currency: string; value: bigint }>;
}) {
  return (
    <section className="rounded-lg border border-border bg-card p-5 shadow-[0_1px_0_0_rgba(26,28,26,0.06)]">
      <h2 className="text-sm font-medium text-muted-foreground">{label}</h2>
      <div className="mt-4 space-y-1">
        {values.map(({ currency, value }) => (
          <p key={currency} className="font-display text-2xl font-semibold tracking-tight tabular-nums">
            <span className="sr-only">{currency} </span>
            {formatCurrency(value, currency)}
          </p>
        ))}
      </div>
      <p className="mt-3 text-xs leading-5 text-muted-foreground">{description}</p>
    </section>
  );
}

export default async function DashboardPage() {
  const data = await getArDashboardData();
  const chartSeries: AgingChartSeries[] = data.currencies.map((summary) => {
    return {
      currency: summary.currency,
      points: AR_AGING_BUCKETS.map((bucket) => ({
        bucket,
        value:
          summary.outstandingCents === BigInt(0)
            ? 0
            : Number(
                (summary.aging[bucket] * BigInt(10_000)) / summary.outstandingCents,
              ),
        amountCents: summary.aging[bucket].toString(),
      })),
    };
  });
  const averageDays = data.averageDaysToPay === null ? "—" : data.averageDaysToPay.toFixed(1);

  return (
    <main className="min-h-screen bg-background px-6 py-10 text-foreground sm:px-10">
      <div className="mx-auto w-full max-w-7xl">
        <div className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="font-mono text-xs uppercase tracking-[0.18em] text-muted-foreground">
              PayPulse · Overview
            </p>
            <h1 className="mt-3 font-display text-3xl font-semibold tracking-tight">
              Receivables overview
            </h1>
            <p className="mt-2 text-sm text-muted-foreground">
              Accounts receivable as of {data.asOfDate}. Balances are grouped by invoice currency.
            </p>
          </div>
          <Button asChild variant="outline">
            <Link href="/api/dashboard/aging.csv">
              <Download aria-hidden="true" className="size-4" />
              Export CSV
            </Link>
          </Button>
        </div>

        <div className="mt-8 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <MetricCard
            label="Outstanding AR"
            description="Open invoice balances, net of payments and credit notes."
            values={metricValue(data.currencies, (summary) => summary.outstandingCents)}
          />
          <MetricCard
            label="Overdue balance"
            description="Outstanding balances past their due date."
            values={metricValue(data.currencies, (summary) => summary.overdueCents)}
          />
          <MetricCard
            label="Collected this month"
            description="Payments received less refunds recorded this month."
            values={metricValue(data.currencies, (summary) => summary.collectedThisMonthCents)}
          />
          <section className="rounded-lg border border-border bg-card p-5 shadow-[0_1px_0_0_rgba(26,28,26,0.06)]">
            <h2 className="text-sm font-medium text-muted-foreground">Average days to pay</h2>
            <p className="mt-4 font-display text-2xl font-semibold tracking-tight tabular-nums">
              {averageDays}
              {data.averageDaysToPay !== null ? (
                <span className="ml-1 text-sm font-medium text-muted-foreground">days</span>
              ) : null}
            </p>
            <p className="mt-3 flex items-center gap-1 text-xs leading-5 text-muted-foreground">
              <TrendingUp aria-hidden="true" className="size-3.5" />
              Average issue-to-final-payment time for paid invoices with payment records.
            </p>
          </section>
        </div>

        <section className="mt-8 rounded-lg border border-border bg-card p-5 shadow-[0_1px_0_0_rgba(26,28,26,0.06)] sm:p-7">
          <div className="mb-6">
            <h2 className="font-display text-lg font-semibold">Accounts receivable aging</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Current, 1–30, 31–60, and 61+ days past due. Each currency is shown separately.
            </p>
          </div>
          <AgingChart series={chartSeries} />
        </section>

        <p className="mt-4 text-xs text-muted-foreground">
          Amounts remain in their invoice currencies; no exchange-rate conversion is applied.
          Demo fixtures are included in the totals and identified in the CSV export.
        </p>
      </div>
    </main>
  );
}
