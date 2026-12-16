import { getArDashboardData } from "@/lib/ar-dashboard-data";
import { formatCentsInput } from "@/lib/invoice-calculations";
import { requireDashboardAccess } from "@/lib/auth";

function csvCell(value: string): string {
  const formulaSafeValue = /^[\t\r=+\-@]/.test(value) ? `'${value}` : value;
  return `"${formulaSafeValue.replace(/"/g, '""')}"`;
}

export async function GET() {
  await requireDashboardAccess();

  try {
    const report = await getArDashboardData();
    const rows = [
      [
        "invoice_number",
        "client",
        "status",
        "currency",
        "issue_date",
        "due_date",
        "days_past_due",
        "aging_bucket",
        "invoice_total",
        "amount_paid",
        "credit_notes",
        "balance_due",
        "demo_data",
      ],
      ...report.invoices.map((invoice) => [
        invoice.invoiceNumber,
        invoice.clientName,
        invoice.status,
        invoice.currency,
        invoice.issueDate,
        invoice.dueDate,
        String(invoice.daysPastDue),
        invoice.agingBucket,
        formatCentsInput(invoice.totalCents),
        formatCentsInput(invoice.paidCents),
        formatCentsInput(invoice.creditsCents),
        formatCentsInput(invoice.balanceDueCents),
        invoice.isDemo ? "yes" : "no",
      ]),
    ];
    const csv = `\uFEFF${rows.map((row) => row.map(csvCell).join(",")).join("\r\n")}`;

    return new Response(csv, {
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="paypulse-ar-aging-${report.asOfDate}.csv"`,
        "Cache-Control": "private, no-store, max-age=0",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (error) {
    console.error(
      "Failed to export AR aging CSV.",
      error instanceof Error ? error.message : "Unknown export error.",
    );
    return Response.json({ error: "Unable to export AR aging data." }, { status: 500 });
  }
}
