"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState, useTransition } from "react";
import {
  BellRing,
  Check,
  Download,
  Eye,
  FilePenLine,
  Link2,
  MoreHorizontal,
  Plus,
  Search,
  SearchX,
} from "lucide-react";
import { InvoiceStatusBadge } from "@/components/invoice-status-badge";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { formatCurrency } from "@/lib/invoice-calculations";
import type { InvoiceListRow } from "@/lib/invoice-list-data";
import {
  sendBulkInvoiceRemindersAction,
  type BulkReminderResult,
} from "./actions";

const PAGE_SIZE = 10;

const STATUS_TABS = [
  { key: "all", label: "All" },
  { key: "draft", label: "Draft" },
  { key: "sent", label: "Sent" },
  { key: "partial", label: "Partial" },
  { key: "paid", label: "Paid" },
  { key: "overdue", label: "Overdue" },
  { key: "void", label: "Void" },
] as const;

type StatusTabKey = (typeof STATUS_TABS)[number]["key"];
type DateRangeKey = "all" | "last-90" | "this-month" | "last-quarter";

const DATE_RANGE_LABELS: Record<DateRangeKey, string> = {
  all: "All time",
  "last-90": "Last 90 days",
  "this-month": "This month",
  "last-quarter": "Last quarter",
};

function addUtcDays(date: string, days: number): string {
  const result = new Date(`${date}T00:00:00.000Z`);
  result.setUTCDate(result.getUTCDate() + days);
  return result.toISOString().slice(0, 10);
}

function getDateRangeBounds(
  range: DateRangeKey,
  today: string,
): { from: string; to: string } | null {
  if (range === "all") return null;
  if (range === "last-90") {
    return { from: addUtcDays(today, -89), to: today };
  }
  if (range === "this-month") {
    return { from: `${today.slice(0, 7)}-01`, to: today };
  }

  const year = Number(today.slice(0, 4));
  const month = Number(today.slice(5, 7));
  const currentQuarterStartMonth = Math.floor((month - 1) / 3) * 3 + 1;
  const previousQuarterStartMonth = currentQuarterStartMonth - 3;
  const startYear = previousQuarterStartMonth <= 0 ? year - 1 : year;
  const startMonth = previousQuarterStartMonth <= 0 ? previousQuarterStartMonth + 12 : previousQuarterStartMonth;
  const endMonth = startMonth + 2;
  const endDay = new Date(Date.UTC(startYear, endMonth, 0)).getUTCDate();
  const pad = (value: number) => String(value).padStart(2, "0");

  return {
    from: `${startYear}-${pad(startMonth)}-01`,
    to: `${startYear}-${pad(endMonth)}-${pad(endDay)}`,
  };
}

function formatDate(value: string): string {
  const date = new Date(`${value}T00:00:00.000Z`);
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "2-digit",
    year: "numeric",
    timeZone: "UTC",
  }).format(date);
}

function csvCell(value: string | number): string {
  const text = String(value);
  return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

function downloadSelectedCsv(rows: InvoiceListRow[]) {
  if (rows.length === 0) return;
  const header = [
    "Invoice",
    "Client",
    "Client email",
    "Status",
    "Issue date",
    "Due date",
    "Currency",
    "Total",
    "Paid",
    "Credits",
    "Balance due",
  ];
  const lines = rows.map((row) =>
    [
      row.invoiceNumber,
      row.clientName,
      row.clientEmail,
      row.status,
      row.issueDate,
      row.dueDate,
      row.currency,
      (row.totalCents / 100).toFixed(2),
      (row.amountPaidCents / 100).toFixed(2),
      (row.creditCents / 100).toFixed(2),
      (row.balanceDueCents / 100).toFixed(2),
    ]
      .map(csvCell)
      .join(","),
  );
  const blob = new Blob([[header.join(","), ...lines].join("\r\n")], {
    type: "text/csv;charset=utf-8",
  });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = `paypulse-invoices-${new Date().toISOString().slice(0, 10)}.csv`;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}

function isRemindable(row: InvoiceListRow): boolean {
  return (
    !row.isDemo &&
    (row.status === "SENT" || row.status === "PARTIAL" || row.status === "OVERDUE") &&
    row.balanceDueCents > 0
  );
}

export function InvoiceList({
  rows,
  clients,
  today,
  canManage,
}: {
  rows: InvoiceListRow[];
  clients: Array<{ id: string; name: string }>;
  today: string;
  canManage: boolean;
}) {
  const router = useRouter();
  const [statusTab, setStatusTab] = useState<StatusTabKey>("all");
  const [search, setSearch] = useState("");
  const [clientFilter, setClientFilter] = useState("all");
  const [dateRange, setDateRange] = useState<DateRangeKey>("all");
  const [selected, setSelected] = useState<Set<string>>(() => new Set());
  const [page, setPage] = useState(1);
  const [menuFor, setMenuFor] = useState<string | null>(null);
  const [notice, setNotice] = useState<{
    tone: BulkReminderResult["status"];
    message: string;
  } | null>(null);
  const [isPending, startTransition] = useTransition();

  const filteredRows = useMemo(() => {
    const query = search.trim().toLowerCase();
    const bounds = getDateRangeBounds(dateRange, today);

    return rows.filter((row) => {
      if (statusTab !== "all" && row.status !== statusTab.toUpperCase()) return false;
      if (clientFilter !== "all" && row.clientId !== clientFilter) return false;
      if (bounds && (row.issueDate < bounds.from || row.issueDate > bounds.to)) return false;
      if (
        query &&
        !row.invoiceNumber.toLowerCase().includes(query) &&
        !row.clientName.toLowerCase().includes(query) &&
        !row.clientEmail.toLowerCase().includes(query)
      ) {
        return false;
      }
      return true;
    });
  }, [clientFilter, dateRange, rows, search, statusTab, today]);

  const totalPages = Math.max(1, Math.ceil(filteredRows.length / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);
  const pageStart = (currentPage - 1) * PAGE_SIZE;
  const visibleRows = filteredRows.slice(pageStart, pageStart + PAGE_SIZE);

  const selectedRows = useMemo(
    () => rows.filter((row) => selected.has(row.id)),
    [rows, selected],
  );
  const remindableSelected = selectedRows.filter(isRemindable);
  const allVisibleSelected =
    visibleRows.length > 0 && visibleRows.every((row) => selected.has(row.id));
  const filtersActive =
    statusTab !== "all" || search.trim() !== "" || clientFilter !== "all" || dateRange !== "all";

  function updateStatusTab(next: StatusTabKey) {
    setStatusTab(next);
    setPage(1);
    setMenuFor(null);
  }

  function toggleRow(id: string) {
    setSelected((previous) => {
      const next = new Set(previous);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  }

  function toggleVisibleRows() {
    setSelected((previous) => {
      const next = new Set(previous);
      if (allVisibleSelected) {
        for (const row of visibleRows) next.delete(row.id);
      } else {
        for (const row of visibleRows) next.add(row.id);
      }
      return next;
    });
  }

  function resetFilters() {
    setStatusTab("all");
    setSearch("");
    setClientFilter("all");
    setDateRange("all");
    setPage(1);
  }

  function runReminders(ids: string[], clearAfter: boolean) {
    if (ids.length === 0 || isPending) return;
    setNotice(null);
    setMenuFor(null);
    startTransition(async () => {
      const result = await sendBulkInvoiceRemindersAction(ids);
      setNotice({ tone: result.status, message: result.message });
      if (clearAfter && result.status !== "error") {
        setSelected(new Set());
      }
      router.refresh();
    });
  }

  return (
    <>
      <header className="sticky top-0 z-20 hidden min-h-16 items-center justify-between gap-lg border-b border-border bg-surface px-lg py-md xl:px-2xl lg:flex">
        <div className="flex min-w-0 items-center gap-md">
          <h1 className="truncate font-headline text-headline-md text-on-surface">Invoices</h1>
          <span className="size-1 shrink-0 rounded-full bg-border-strong" aria-hidden="true" />
          <span className="truncate font-body text-body-sm text-on-surface-muted">
            {rows.length} total invoice{rows.length === 1 ? "" : "s"}
          </span>
        </div>
        {canManage ? (
          <Button asChild>
            <Link href="/dashboard/invoices/new">
              <Plus aria-hidden="true" className="size-4" />
              Create invoice
            </Link>
          </Button>
        ) : null}
      </header>

      <main className="flex flex-col gap-lg p-lg lg:p-2xl">
        {canManage ? (
          <Button asChild className="h-11 w-full lg:hidden">
            <Link href="/dashboard/invoices/new">
              <Plus aria-hidden="true" className="size-4" />
              Create invoice
            </Link>
          </Button>
        ) : null}

        <div className="flex flex-col gap-md lg:flex-row lg:flex-wrap lg:items-center lg:justify-between">
          <div
            className="scrollbar-subtle flex w-full max-w-full items-center gap-xs overflow-x-auto rounded border border-border bg-surface p-xs lg:w-fit lg:flex-wrap"
            role="tablist"
            aria-label="Filter by status"
          >
            {STATUS_TABS.map((tab) => {
              const active = statusTab === tab.key;
              return (
                <button
                  key={tab.key}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => updateStatusTab(tab.key)}
                  className={cn(
                    "shrink-0 whitespace-nowrap rounded-sm px-sm py-sm font-label text-label-md transition-colors duration-state-change focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/30 sm:px-md sm:py-xs",
                    active
                      ? "bg-primary-tint text-on-primary-tint"
                      : "text-on-surface-muted hover:text-on-surface",
                  )}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          <div className="flex flex-col gap-md sm:flex-row sm:flex-wrap sm:items-center">
            <div className="relative flex w-full items-center sm:w-64">
              <Search
                aria-hidden="true"
                className="pointer-events-none absolute left-md size-4 text-on-surface-muted"
              />
              <input
                id="invoice-search"
                type="search"
                value={search}
                onChange={(event) => {
                  setSearch(event.target.value);
                  setPage(1);
                }}
                placeholder="Search invoice # or client..."
                aria-label="Search invoices"
                className="h-10 w-full rounded border border-border bg-surface pl-3xl pr-md font-body text-body-sm text-on-surface outline-none transition-colors duration-state-change placeholder:text-on-surface-muted focus:border-primary focus:ring-2 focus:ring-primary/20"
              />
            </div>
            <select
              aria-label="Filter by client"
              value={clientFilter}
              onChange={(event) => {
                setClientFilter(event.target.value);
                setPage(1);
              }}
              className="h-10 w-full rounded border border-border bg-surface px-md font-body text-body-sm text-on-surface outline-none transition-colors duration-state-change focus:border-primary focus:ring-2 focus:ring-primary/20 sm:w-auto"
            >
              <option value="all">All clients</option>
              {clients.map((client) => (
                <option key={client.id} value={client.id}>
                  {client.name}
                </option>
              ))}
            </select>
            <select
              aria-label="Filter by date range"
              value={dateRange}
              onChange={(event) => {
                setDateRange(event.target.value as DateRangeKey);
                setPage(1);
              }}
              className="h-10 w-full rounded border border-border bg-surface px-md font-body text-body-sm text-on-surface outline-none transition-colors duration-state-change focus:border-primary focus:ring-2 focus:ring-primary/20 sm:w-auto"
            >
              {(Object.keys(DATE_RANGE_LABELS) as DateRangeKey[]).map((range) => (
                <option key={range} value={range}>
                  {DATE_RANGE_LABELS[range]}
                </option>
              ))}
            </select>
          </div>
        </div>

        {notice ? (
          <p
            role={notice.tone === "error" ? "alert" : "status"}
            className={cn(
              "rounded border px-lg py-md font-body text-body-sm",
              notice.tone === "error"
                ? "border-danger/20 bg-danger-tint text-on-danger-tint"
                : notice.tone === "warning"
                  ? "border-warning/20 bg-warning-tint text-on-warning-tint"
                  : "border-success/20 bg-success-tint text-on-success-tint",
            )}
          >
            {notice.message}
          </p>
        ) : null}

        {selectedRows.length > 0 ? (
          <div className="flex flex-wrap items-center justify-between gap-md rounded-lg border border-primary/20 bg-primary-tint px-lg py-md">
            <span className="font-label text-label-md text-on-primary-tint">
              <span className="font-mono tabular-nums">{selectedRows.length}</span> invoice
              {selectedRows.length === 1 ? "" : "s"} selected
            </span>
            <div className="flex w-full flex-wrap items-center gap-sm sm:w-auto">
              {canManage ? (
                <button
                  type="button"
                  disabled={isPending || remindableSelected.length === 0}
                  title={
                    remindableSelected.length === 0
                      ? "Select open, non-demo invoices with an outstanding balance"
                      : undefined
                  }
                  onClick={() =>
                    runReminders(
                      remindableSelected.map((row) => row.id),
                      true,
                    )
                  }
                  className="inline-flex h-9 items-center gap-xs rounded border border-border bg-surface px-md font-label text-label-sm text-on-surface transition-colors duration-state-change hover:bg-surface-secondary disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <BellRing aria-hidden="true" className="size-4" />
                  {isPending ? "Sending…" : "Send reminders"}
                </button>
              ) : null}
              <button
                type="button"
                onClick={() => downloadSelectedCsv(selectedRows)}
                className="inline-flex h-9 items-center gap-xs rounded border border-border bg-surface px-md font-label text-label-sm text-on-surface transition-colors duration-state-change hover:bg-surface-secondary"
              >
                <Download aria-hidden="true" className="size-4" />
                Export selected CSV
              </button>
              <button
                type="button"
                onClick={() => setSelected(new Set())}
                className="inline-flex h-9 items-center rounded px-md font-label text-label-sm text-on-primary-tint transition-colors duration-state-change hover:bg-surface/60"
              >
                Clear
              </button>
            </div>
          </div>
        ) : null}

        {rows.length === 0 ? (
          <section className="rounded-lg border border-border bg-surface p-3xl text-center">
            <span className="mb-md inline-flex size-12 items-center justify-center rounded-full bg-surface-secondary text-on-surface-muted">
              <SearchX aria-hidden="true" className="size-5" />
            </span>
            <h2 className="mb-xs font-title text-title-md text-on-surface">No invoices yet</h2>
            <p className="mb-lg font-body text-body-sm text-on-surface-muted">
              Add a client, then create your first invoice to start tracking receivables.
            </p>
            {canManage ? (
              <Button asChild>
                <Link href="/dashboard/invoices/new">
                  <Plus aria-hidden="true" className="size-4" />
                  Create invoice
                </Link>
              </Button>
            ) : null}
          </section>
        ) : filteredRows.length === 0 ? (
          <section className="rounded-lg border border-border bg-surface p-3xl text-center">
            <span className="mb-md inline-flex size-12 items-center justify-center rounded-full bg-surface-secondary text-on-surface-muted">
              <SearchX aria-hidden="true" className="size-5" />
            </span>
            <h2 className="mb-xs font-title text-title-md text-on-surface">
              No invoices match your filters
            </h2>
            <p className="mb-lg font-body text-body-sm text-on-surface-muted">
              Try clearing your search query or switching to the All status tab.
            </p>
            <button
              type="button"
              onClick={resetFilters}
              className="inline-flex h-9 items-center rounded border border-border bg-surface px-md font-label text-label-md text-on-surface transition-colors duration-state-change hover:bg-surface-secondary"
            >
              Reset filters
            </button>
          </section>
        ) : (
          <div className="overflow-hidden rounded-lg border border-border bg-surface">
            <div className="hidden overflow-x-auto md:block">
              <table className="w-full min-w-[1080px] border-collapse text-left">
                <thead className="border-b border-border bg-surface-secondary">
                  <tr>
                    <th scope="col" className="w-10 px-lg py-md">
                      <input
                        type="checkbox"
                        aria-label="Select all invoices on this page"
                        checked={allVisibleSelected}
                        onChange={toggleVisibleRows}
                        className="size-4 cursor-pointer rounded-sm border-border-strong accent-primary"
                      />
                    </th>
                    {[
                      "Invoice",
                      "Client",
                      "Status",
                      "Issue date",
                      "Due date",
                      "Total",
                      "Paid",
                      "Balance",
                    ].map((label) => (
                      <th
                        key={label}
                        scope="col"
                        className={cn(
                          "whitespace-nowrap px-lg py-md font-label text-label-sm text-on-surface-secondary",
                          (label === "Total" || label === "Paid" || label === "Balance") &&
                            "text-right",
                        )}
                      >
                        {label}
                      </th>
                    ))}
                    <th scope="col" className="w-10 px-md py-md">
                      <span className="sr-only">Actions</span>
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {visibleRows.map((row) => {
                    const isSelected = selected.has(row.id);
                    const isVoid = row.status === "VOID";
                    const isOverdue = row.status === "OVERDUE";
                    const isMenuOpen = menuFor === row.id;
                    return (
                      <tr
                        key={row.id}
                        aria-selected={isSelected}
                        className={cn(
                          "transition-colors duration-state-change hover:bg-surface-secondary",
                          isSelected && "bg-primary-tint/30",
                        )}
                      >
                        <td className="px-lg py-md">
                          <input
                            type="checkbox"
                            aria-label={`Select ${row.invoiceNumber}`}
                            checked={isSelected}
                            onChange={() => toggleRow(row.id)}
                            className="size-4 cursor-pointer rounded-sm border-border-strong accent-primary"
                          />
                        </td>
                        <td className="whitespace-nowrap px-lg py-md">
                          <Link
                            href={`/dashboard/invoices/${row.id}`}
                            className={cn(
                              "font-mono text-mono-sm tabular-nums transition-colors duration-state-change",
                              isVoid
                                ? "text-on-surface-muted line-through"
                                : "text-on-surface hover:text-primary",
                            )}
                          >
                            {row.invoiceNumber}
                          </Link>
                          {row.isDemo ? (
                            <span className="ml-sm rounded-sm bg-surface-secondary px-xs py-0.5 font-label text-label-xs text-on-surface-secondary">
                              Sample
                            </span>
                          ) : null}
                          {row.creditCents > 0 ? (
                            <span className="ml-sm rounded-sm bg-warning-tint px-xs py-0.5 font-label text-label-xs text-on-warning-tint">
                              Credited
                            </span>
                          ) : null}
                        </td>
                        <td className="whitespace-nowrap px-lg py-md">
                          <Link
                            href={`/dashboard/clients?client=${row.clientId}`}
                            className={cn(
                              "font-body text-body-sm transition-colors duration-state-change hover:text-primary",
                              isVoid ? "text-on-surface-muted" : "text-on-surface",
                            )}
                          >
                            {row.clientName}
                          </Link>
                        </td>
                        <td className="whitespace-nowrap px-lg py-md">
                          <InvoiceStatusBadge status={row.status} />
                        </td>
                        <td className="whitespace-nowrap px-lg py-md font-mono text-mono-sm tabular-nums text-on-surface-muted">
                          {formatDate(row.issueDate)}
                        </td>
                        <td
                          className={cn(
                            "whitespace-nowrap px-lg py-md font-mono text-mono-sm tabular-nums",
                            isOverdue ? "text-overdue" : "text-on-surface-muted",
                          )}
                        >
                          {formatDate(row.dueDate)}
                        </td>
                        <td
                          className={cn(
                            "whitespace-nowrap px-lg py-md text-right font-mono text-mono-sm tabular-nums",
                            isVoid ? "text-on-surface-muted" : "text-on-surface",
                          )}
                        >
                          {formatCurrency(row.totalCents, row.currency)}
                        </td>
                        <td
                          className={cn(
                            "whitespace-nowrap px-lg py-md text-right font-mono text-mono-sm tabular-nums",
                            row.amountPaidCents > 0 && !isVoid
                              ? "text-success"
                              : "text-on-surface-muted",
                          )}
                        >
                          {formatCurrency(row.amountPaidCents, row.currency)}
                        </td>
                        <td
                          className={cn(
                            "whitespace-nowrap px-lg py-md text-right font-mono text-mono-sm tabular-nums",
                            isVoid
                              ? "text-on-surface-muted"
                              : isOverdue && row.balanceDueCents > 0
                                ? "text-overdue"
                                : row.balanceDueCents === 0
                                  ? "text-on-surface-muted"
                                  : "text-on-surface",
                          )}
                        >
                          {formatCurrency(row.balanceDueCents, row.currency)}
                        </td>
                        <td className="relative px-md py-md text-right">
                          <button
                            type="button"
                            aria-label={`Actions for ${row.invoiceNumber}`}
                            aria-haspopup="menu"
                            aria-expanded={isMenuOpen}
                            onClick={() => setMenuFor(isMenuOpen ? null : row.id)}
                            className="inline-flex size-8 items-center justify-center rounded text-on-surface-muted transition-colors duration-state-change hover:bg-surface hover:text-on-surface focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/30"
                          >
                            <MoreHorizontal aria-hidden="true" className="size-4" />
                          </button>
                          {isMenuOpen ? (
                            <>
                              <button
                                type="button"
                                aria-label="Close actions menu"
                                className="fixed inset-0 z-30 cursor-default"
                                onClick={() => setMenuFor(null)}
                              />
                              <div
                                role="menu"
                                className="absolute right-lg top-12 z-40 w-52 rounded-md border border-border bg-surface p-xs text-left shadow-md"
                              >
                                <Link
                                  role="menuitem"
                                  href={`/dashboard/invoices/${row.id}`}
                                  onClick={() => setMenuFor(null)}
                                  className="flex items-center gap-sm rounded-sm px-md py-sm font-label text-label-md text-on-surface transition-colors duration-state-change hover:bg-surface-secondary"
                                >
                                  <Eye aria-hidden="true" className="size-4 text-on-surface-muted" />
                                  View invoice
                                </Link>
                                {canManage && row.status === "DRAFT" && !row.isDemo ? (
                                  <Link
                                    role="menuitem"
                                    href={`/dashboard/invoices/${row.id}/edit`}
                                    onClick={() => setMenuFor(null)}
                                    className="flex items-center gap-sm rounded-sm px-md py-sm font-label text-label-md text-on-surface transition-colors duration-state-change hover:bg-surface-secondary"
                                  >
                                    <FilePenLine
                                      aria-hidden="true"
                                      className="size-4 text-on-surface-muted"
                                    />
                                    Edit draft
                                  </Link>
                                ) : null}
                                {row.payPath ? (
                                  <button
                                    role="menuitem"
                                    type="button"
                                    onClick={() => {
                                      setMenuFor(null);
                                      void navigator.clipboard
                                        ?.writeText(`${window.location.origin}${row.payPath}`)
                                        .then(() =>
                                          setNotice({
                                            tone: "success",
                                            message: `Payment link for ${row.invoiceNumber} copied.`,
                                          }),
                                        )
                                        .catch(() =>
                                          setNotice({
                                            tone: "warning",
                                            message: "Unable to copy the payment link.",
                                          }),
                                        );
                                    }}
                                    className="flex w-full items-center gap-sm rounded-sm px-md py-sm font-label text-label-md text-on-surface transition-colors duration-state-change hover:bg-surface-secondary"
                                  >
                                    <Link2
                                      aria-hidden="true"
                                      className="size-4 text-on-surface-muted"
                                    />
                                    Copy payment link
                                  </button>
                                ) : null}
                                {canManage && isRemindable(row) ? (
                                  <button
                                    role="menuitem"
                                    type="button"
                                    disabled={isPending}
                                    onClick={() => runReminders([row.id], false)}
                                    className="flex w-full items-center gap-sm rounded-sm px-md py-sm font-label text-label-md text-on-surface transition-colors duration-state-change hover:bg-surface-secondary disabled:opacity-50"
                                  >
                                    <BellRing
                                      aria-hidden="true"
                                      className="size-4 text-on-surface-muted"
                                    />
                                    Send reminder
                                  </button>
                                ) : null}
                                {!row.isDemo && row.status === "PAID" ? (
                                  <p className="flex items-center gap-sm px-md py-sm font-body text-body-sm text-success">
                                    <Check aria-hidden="true" className="size-4" />
                                    Settled in full
                                  </p>
                                ) : null}
                              </div>
                            </>
                          ) : null}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <div className="divide-y divide-border md:hidden">
              {visibleRows.map((row) => {
                const isSelected = selected.has(row.id);
                const isVoid = row.status === "VOID";
                const isOverdue = row.status === "OVERDUE";
                return (
                  <article
                    key={row.id}
                    className={cn(
                      "flex flex-col gap-sm p-lg transition-colors duration-state-change",
                      isSelected && "bg-primary-tint/30",
                    )}
                  >
                    <div className="flex items-center justify-between gap-md">
                      <Link
                        href={`/dashboard/invoices/${row.id}`}
                        className={cn(
                          "font-mono text-mono-md tabular-nums",
                          isVoid
                            ? "text-on-surface-muted line-through"
                            : "text-on-surface",
                        )}
                      >
                        {row.invoiceNumber}
                      </Link>
                      <InvoiceStatusBadge status={row.status} />
                    </div>
                    <div className="flex items-baseline justify-between gap-md">
                      <Link
                        href={`/dashboard/clients?client=${row.clientId}`}
                        className={cn(
                          "min-w-0 truncate font-body text-body-md",
                          isVoid ? "text-on-surface-muted" : "text-on-surface-secondary",
                        )}
                      >
                        {row.clientName}
                      </Link>
                      <span
                        className={cn(
                          "shrink-0 font-mono text-mono-md tabular-nums",
                          isVoid
                            ? "text-on-surface-muted"
                            : isOverdue && row.balanceDueCents > 0
                              ? "text-overdue"
                              : "text-on-surface",
                        )}
                      >
                        {formatCurrency(row.balanceDueCents, row.currency)}
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-md">
                      <p
                        className={cn(
                          "min-w-0 font-body text-body-sm",
                          isOverdue ? "text-overdue" : "text-on-surface-muted",
                        )}
                      >
                        {row.amountPaidCents > 0 &&
                        row.status !== "PAID" &&
                        !isVoid
                          ? `${formatCurrency(row.amountPaidCents, row.currency)} paid · `
                          : ""}
                        Due {formatDate(row.dueDate)}
                      </p>
                      <div className="flex items-center gap-sm">
                        {isRemindable(row) && canManage ? (
                          <button
                            type="button"
                            disabled={isPending}
                            onClick={() => runReminders([row.id], false)}
                            aria-label={`Send reminder for ${row.invoiceNumber}`}
                            className="inline-flex size-9 items-center justify-center rounded border border-border bg-surface text-on-surface-secondary transition-colors duration-state-change hover:bg-surface-secondary disabled:opacity-50"
                          >
                            <BellRing aria-hidden="true" className="size-4" />
                          </button>
                        ) : null}
                        <label className="flex size-9 cursor-pointer items-center justify-center rounded border border-border bg-surface">
                          <input
                            type="checkbox"
                            aria-label={`Select ${row.invoiceNumber}`}
                            checked={isSelected}
                            onChange={() => toggleRow(row.id)}
                            className="size-4 cursor-pointer rounded-sm border-border-strong accent-primary"
                          />
                        </label>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>

            <footer className="flex flex-wrap items-center justify-between gap-md border-t border-border bg-surface px-lg py-md">
              <p className="font-body text-body-sm text-on-surface-muted">
                Showing{" "}
                <span className="font-mono tabular-nums">{pageStart + 1}</span>–
                <span className="font-mono tabular-nums">
                  {Math.min(pageStart + PAGE_SIZE, filteredRows.length)}
                </span>{" "}
                of <span className="font-mono tabular-nums">{filteredRows.length}</span> invoice
                {filteredRows.length === 1 ? "" : "s"}
                {filtersActive ? " (filtered)" : ""}
              </p>
              <div className="flex items-center gap-sm">
                <button
                  type="button"
                  disabled={currentPage <= 1}
                  onClick={() => setPage((previous) => Math.max(1, previous - 1))}
                  className="inline-flex h-8 items-center rounded border border-border bg-surface px-md font-label text-label-sm text-on-surface transition-colors duration-state-change hover:bg-surface-secondary disabled:cursor-not-allowed disabled:opacity-50"
                >
                  Previous
                </button>
                <span className="font-mono text-mono-sm tabular-nums text-on-surface-muted">
                  {currentPage} / {totalPages}
                </span>
                <button
                  type="button"
                  disabled={currentPage >= totalPages}
                  onClick={() => setPage((previous) => Math.min(totalPages, previous + 1))}
                  className="inline-flex h-8 items-center rounded border border-border bg-surface px-md font-label text-label-sm text-on-surface transition-colors duration-state-change hover:bg-surface-secondary disabled:cursor-not-allowed disabled:opacity-50"
                >
                  Next
                </button>
              </div>
            </footer>
          </div>
        )}
      </main>
    </>
  );
}
