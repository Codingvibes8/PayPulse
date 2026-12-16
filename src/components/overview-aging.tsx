"use client";

import { useState } from "react";
import { formatCurrency } from "@/lib/invoice-calculations";
import { cn } from "@/lib/utils";

export type AgingBucketKey = "Current" | "1–30 days" | "31–60 days" | "61+ days";

export type AgingInvoiceRef = {
  id: string;
  invoiceNumber: string;
  clientName: string;
  balanceDueCents: string;
  daysPastDue: number;
};

export type AgingBucketData = {
  bucket: AgingBucketKey;
  amountCents: string;
  percent: number;
  barClass: string;
  dotClass: string;
  shortLabel: string;
};

export type AgingCurrencySeries = {
  currency: string;
  outstandingCents: string;
  buckets: AgingBucketData[];
  invoices: Array<AgingInvoiceRef & { agingBucket: AgingBucketKey }>;
};

const DEFAULT_BUCKET_ORDER: AgingBucketKey[] = [
  "Current",
  "1–30 days",
  "31–60 days",
  "61+ days",
];

export function OverviewAging({ series }: { series: AgingCurrencySeries[] }) {
  if (series.length === 0) {
    return (
      <p className="rounded border border-dashed border-border px-4 py-10 text-center font-body text-body-sm text-on-surface-muted">
        No receivables are available to age.
      </p>
    );
  }

  return (
    <div className="space-y-xl">
      {series.map((currencySeries) => (
        <CurrencyAging key={currencySeries.currency} series={currencySeries} />
      ))}
    </div>
  );
}

function CurrencyAging({ series }: { series: AgingCurrencySeries }) {
  const firstNonZero =
    DEFAULT_BUCKET_ORDER.find((bucket) => {
      const entry = series.buckets.find((item) => item.bucket === bucket);
      return entry ? BigInt(entry.amountCents) > BigInt(0) : false;
    }) ?? "Current";
  const [selected, setSelected] = useState<AgingBucketKey>(firstNonZero);

  const selectedBucket =
    series.buckets.find((bucket) => bucket.bucket === selected) ?? series.buckets[0];
  const selectedInvoices = series.invoices
    .filter((invoice) => invoice.agingBucket === selectedBucket.bucket)
    .sort((left, right) => right.daysPastDue - left.daysPastDue);

  const outstanding = BigInt(series.outstandingCents);

  return (
    <div>
      {series.buckets.length > 0 ? (
        <div className="mb-xl flex flex-wrap items-center gap-x-lg gap-y-sm">
          {series.buckets.map((bucket) => (
            <button
              key={bucket.bucket}
              type="button"
              onClick={() => setSelected(bucket.bucket)}
              className={cn(
                "flex items-center gap-xs rounded-sm px-xs py-0.5 font-label text-label-sm transition-colors duration-state-change",
                selected === bucket.bucket
                  ? "text-on-surface"
                  : "text-on-surface-muted hover:text-on-surface",
              )}
            >
              <span
                className={cn("size-2.5 rounded-sm", bucket.barClass)}
                aria-hidden="true"
              />
              {bucket.bucket === "61+ days" ? "60+" : bucket.bucket} (
              {formatCurrency(BigInt(bucket.amountCents), series.currency)})
            </button>
          ))}
        </div>
      ) : null}

      {outstanding === BigInt(0) ? (
        <div className="flex h-10 w-full items-center justify-center rounded border border-border bg-surface-secondary font-body text-body-sm text-on-surface-muted">
          No outstanding receivables
        </div>
      ) : (
        <div
          className="mb-lg flex h-10 w-full overflow-hidden rounded border border-border bg-surface-secondary"
          role="img"
          aria-label={`AR aging distribution for ${series.currency}`}
        >
          {series.buckets.map((bucket) => {
            if (BigInt(bucket.amountCents) === BigInt(0)) return null;
            const isSelected = selected === bucket.bucket;
            return (
              <button
                key={bucket.bucket}
                type="button"
                onClick={() => setSelected(bucket.bucket)}
                style={{ width: `${bucket.percent}%` }}
                className={cn(
                  "h-full border-r border-surface transition-opacity duration-state-change last:border-r-0 hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary",
                  bucket.barClass,
                  isSelected && "ring-2 ring-inset ring-on-surface",
                )}
                title={`${bucket.bucket}: ${formatCurrency(BigInt(bucket.amountCents), series.currency)}`}
                aria-label={`${bucket.bucket}: ${formatCurrency(BigInt(bucket.amountCents), series.currency)}`}
                aria-pressed={isSelected}
              />
            );
          })}
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-md rounded border border-border bg-surface-secondary p-md">
        <div className="flex min-w-0 items-start gap-md">
          <span
            className={cn("mt-1 size-3 shrink-0 rounded-sm", selectedBucket.dotClass)}
            aria-hidden="true"
          />
          <div className="min-w-0">
            <p className="font-title text-title-sm text-on-surface">
              {selectedBucket.bucket === "Current"
                ? "Current"
                : `${selectedBucket.bucket.replace(" days", "").replace("+", "+")} past due`}{" "}
              · {selectedBucket.percent.toFixed(0)}% of total AR
            </p>
            <p className="mt-xs font-body text-body-sm text-on-surface-secondary">
              {selectedInvoices.length === 0 ? (
                "No outstanding invoices in this bucket."
              ) : (
                <>
                  Includes{" "}
                  {selectedInvoices.slice(0, 2).map((invoice, index) => (
                    <span key={invoice.id}>
                      {index > 0 ? " and " : ""}
                      <span className="font-mono text-mono-sm text-on-surface">
                        {invoice.invoiceNumber}
                      </span>{" "}
                      ({invoice.clientName},{" "}
                      {formatCurrency(BigInt(invoice.balanceDueCents), series.currency)}{" "}
                      remaining)
                    </span>
                  ))}
                  {selectedInvoices.length > 2
                    ? ` and ${selectedInvoices.length - 2} more invoice${
                        selectedInvoices.length - 2 === 1 ? "" : "s"
                      }.`
                    : "."}
                </>
              )}
            </p>
          </div>
        </div>
        <span className="font-mono text-mono-md tabular-nums text-on-surface">
          {formatCurrency(BigInt(selectedBucket.amountCents), series.currency)}
        </span>
      </div>
    </div>
  );
}
