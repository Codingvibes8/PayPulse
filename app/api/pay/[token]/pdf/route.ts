import {
  renderInvoicePdf,
  type InvoicePdfDetails,
} from "../../../invoices/[id]/pdf/invoice-pdf";
import { getPublicInvoiceDetails } from "@/lib/invoice-data";
import { isSupportedCurrency } from "@/lib/invoice-calculations";
import { z } from "zod";

type PublicPdfRouteProps = {
  params: Promise<{ token: string }>;
};

const publicTokenSchema = z.string().regex(/^[A-Za-z0-9_-]{43}$/);

export async function GET(_request: Request, { params }: PublicPdfRouteProps) {
  const { token } = await params;

  if (!publicTokenSchema.safeParse(token).success) {
    return new Response("Invoice not found.", { status: 404 });
  }

  try {
    const details = await getPublicInvoiceDetails(token);

    if (!details || !details.workspace) {
      return new Response("Invoice not found.", { status: 404 });
    }

    if (!isSupportedCurrency(details.invoice.currency)) {
      return new Response("Invoice currency is unsupported.", { status: 409 });
    }

    const pdfDetails: InvoicePdfDetails = {
      ...details,
      workspace: details.workspace,
    };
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
      "Failed to render public invoice PDF.",
      error instanceof Error ? error.message : "Unknown PDF rendering error.",
    );
    return new Response("Unable to generate invoice PDF.", { status: 500 });
  }
}
