"use client";

import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { formatCurrency } from "@/lib/invoice-calculations";

export type AgingChartPoint = {
  bucket: string;
  value: number;
  amountCents: string;
};

export type AgingChartSeries = {
  currency: string;
  points: AgingChartPoint[];
};

const bucketColors = [
  "var(--chart-1)",
  "var(--chart-2)",
  "var(--chart-3)",
  "var(--chart-4)",
];

export function AgingChart({ series }: { series: AgingChartSeries[] }) {
  if (series.length === 0) {
    return (
      <p className="rounded-md border border-dashed border-border px-4 py-10 text-center text-sm text-muted-foreground">
        No receivables are available to age.
      </p>
    );
  }

  return (
    <div className="space-y-8">
      {series.map(({ currency, points }) => (
        <section key={currency} aria-labelledby={`aging-${currency}`}>
          <div className="mb-3 flex items-baseline justify-between gap-3">
            <h3 id={`aging-${currency}`} className="text-sm font-semibold">
              {currency}
            </h3>
            <p className="text-xs text-muted-foreground">Share of outstanding balance</p>
          </div>
          <div className="h-64 w-full" role="img" aria-label={`${currency} accounts receivable aging chart`}>
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={points}
                margin={{ top: 8, right: 12, bottom: 4, left: -12 }}
                accessibilityLayer
              >
                <CartesianGrid vertical={false} stroke="var(--border)" strokeDasharray="3 3" />
                <XAxis
                  dataKey="bucket"
                  axisLine={false}
                  tickLine={false}
                  tick={{ fill: "var(--muted-foreground)", fontSize: 11 }}
                />
                <YAxis
                  domain={[0, 10_000]}
                  tickFormatter={(value: number) => `${Math.round(value / 100)}%`}
                  axisLine={false}
                  tickLine={false}
                  tick={{ fill: "var(--muted-foreground)", fontSize: 11 }}
                />
                <Tooltip
                  formatter={(_value, _name, item) => [
                    formatCurrency(BigInt(item.payload.amountCents), currency),
                    "Outstanding",
                  ]}
                  contentStyle={{
                    background: "var(--card)",
                    border: "1px solid var(--border)",
                    borderRadius: "var(--radius)",
                    color: "var(--foreground)",
                  }}
                  labelStyle={{ color: "var(--foreground)", fontWeight: 600 }}
                />
                <Bar dataKey="value" name="Share" radius={[4, 4, 0, 0]} maxBarSize={56}>
                  {points.map((point, index) => (
                    <Cell key={point.bucket} fill={bucketColors[index % bucketColors.length]} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
          <ul className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
            {points.map((point, index) => (
              <li key={point.bucket} className="flex items-center justify-between gap-3 text-xs">
                <span className="flex items-center gap-2 text-muted-foreground">
                  <span
                    aria-hidden="true"
                    className="size-2.5 rounded-sm"
                    style={{ backgroundColor: bucketColors[index % bucketColors.length] }}
                  />
                  {point.bucket}
                </span>
                <span className="font-medium tabular-nums">
                  {formatCurrency(BigInt(point.amountCents), currency)}
                </span>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
