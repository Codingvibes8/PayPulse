import { z } from "zod";
import { renderInvoicePdf, type InvoicePdfDetails } from "./invoice-pdf";
import { getInvoiceDetails } from "@/lib/invoice-data";
import { isSupportedCurrency } from "@/lib/invoice-calculations";
import { requireDashboardAccess } from "@/lib/auth";

type InvoicePdfRouteProps = {
  params: Promise<{ id: string }>;
};

export async function GET(_request: Request, { params }: InvoicePdfRouteProps) {
  await requireDashboardAccess();
  const { id } = await params;

  if (!z.string().uuid().safeParse(id).success) {
    return new Response("Invoice not found.", { status: 404 });
  }

  try {
    const details = await getInvoiceDetails(id);

    if (!details) {
      return new Response("Invoice not found.", { status: 404 });
    }

    if (!details.workspace) {
      return new Response("Workspace settings are missing.", { status: 409 });
    }

    if (!isSupportedCurrency(details.invoice.currency)) {
      return new Response("Invoice currency is unsupported.", { status: 409 });
    }

    const pdfDetails: InvoicePdfDetails = { ...details, workspace: details.workspace };
    const pdf = await renderInvoicePdf(pdfDetails);
    const filename = details.invoice.invoiceNumber.replace(/[^A-Z0-9._-]/gi, "_");

    return new Response(new Uint8Array(pdf), {
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="${filename}.pdf"`,
        "Content-Length": String(pdf.byteLength),
        "Cache-Control": "private, no-store, max-age=0",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (error) {
    console.error(
      "Failed to render invoice PDF.",
      error instanceof Error ? error.message : "Unknown PDF rendering error.",
    );
    return new Response("Unable to generate invoice PDF.", { status: 500 });
  }
}
