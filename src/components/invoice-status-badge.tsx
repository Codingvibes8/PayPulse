import { cn } from "@/lib/utils";

export const INVOICE_STATUS_LABELS: Record<string, string> = {
  DRAFT: "Draft",
  SENT: "Sent",
  PARTIAL: "Partial",
  PAID: "Paid",
  OVERDUE: "Overdue",
  VOID: "Void",
};

const statusStyles: Record<string, { pill: string; dot: string }> = {
  DRAFT: { pill: "bg-draft-tint text-on-draft-tint", dot: "bg-draft" },
  SENT: { pill: "bg-primary-tint text-on-primary-tint", dot: "bg-sent" },
  PARTIAL: { pill: "bg-partial-tint text-on-partial-tint", dot: "bg-partial" },
  PAID: { pill: "bg-success-tint text-on-success-tint", dot: "bg-paid" },
  OVERDUE: { pill: "bg-overdue-tint text-on-overdue-tint", dot: "bg-overdue" },
  VOID: { pill: "bg-draft-tint text-on-draft-tint", dot: "bg-draft" },
};

export function statusLabel(status: string): string {
  return INVOICE_STATUS_LABELS[status] ?? status;
}

export function InvoiceStatusBadge({
  status,
  className,
  size = "md",
}: {
  status: string;
  className?: string;
  size?: "sm" | "md";
}) {
  const style = statusStyles[status] ?? statusStyles.DRAFT;

  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center gap-xs rounded-pill font-label text-label-sm whitespace-nowrap",
        size === "sm" ? "px-sm py-0.5" : "px-md py-xs",
        style.pill,
        className,
      )}
    >
      <span className={cn("size-1.5 rounded-full", style.dot)} aria-hidden="true" />
      {statusLabel(status)}
    </span>
  );
}
