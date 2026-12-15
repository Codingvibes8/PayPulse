import {
  Document,
  Page,
  StyleSheet,
  Text,
  View,
} from "@react-pdf/renderer";
import { renderToBuffer } from "@react-pdf/renderer";
import type { getInvoiceDetails } from "@/lib/invoice-data";
import {
  calculateInvoice,
  formatCentsInput,
  formatCurrency,
  formatQuantityForDisplay,
} from "@/lib/invoice-calculations";

type Details = NonNullable<Awaited<ReturnType<typeof getInvoiceDetails>>>;
type Workspace = NonNullable<Details["workspace"]>;

export type InvoicePdfDetails = Pick<
  Details,
  "invoice" | "client" | "items" | "credits" | "creditTotalCents" | "balanceDueCents"
> & { workspace: Workspace };

const styles = StyleSheet.create({
  page: {
    paddingTop: 42,
    paddingBottom: 46,
    paddingHorizontal: 44,
    fontFamily: "Helvetica",
    fontSize: 9,
    color: "#161a1d",
  },
  top: {
    flexDirection: "row",
    justifyContent: "space-between",
    borderBottomWidth: 1,
    borderBottomColor: "#d8dee3",
    paddingBottom: 20,
  },
  companyName: { fontSize: 17, fontFamily: "Helvetica-Bold" },
  muted: { color: "#65717b", lineHeight: 1.5 },
  invoiceLabel: { fontSize: 8, color: "#65717b", letterSpacing: 1.5 },
  invoiceNumber: { marginTop: 6, fontSize: 16, fontFamily: "Helvetica-Bold" },
  status: {
    marginTop: 8,
    alignSelf: "flex-end",
    color: "#435461",
    backgroundColor: "#eef2f4",
    paddingVertical: 4,
    paddingHorizontal: 8,
    fontSize: 8,
  },
  details: {
    flexDirection: "row",
    justifyContent: "space-between",
    paddingVertical: 19,
    borderBottomWidth: 1,
    borderBottomColor: "#d8dee3",
  },
  sectionLabel: { fontSize: 7, color: "#82909a", letterSpacing: 1.2 },
  clientName: { marginTop: 7, fontFamily: "Helvetica-Bold", fontSize: 10 },
  dateGrid: { flexDirection: "row", gap: 24 },
  dateLabel: { marginTop: 3, fontSize: 8 },
  table: { marginTop: 18 },
  tableHeader: {
    flexDirection: "row",
    backgroundColor: "#f3f5f6",
    paddingVertical: 8,
    paddingHorizontal: 6,
    color: "#65717b",
    fontSize: 7,
  },
  row: {
    flexDirection: "row",
    paddingVertical: 9,
    paddingHorizontal: 6,
    borderBottomWidth: 1,
    borderBottomColor: "#edf0f2",
    lineHeight: 1.4,
  },
  description: { flex: 4 },
  quantity: { flex: 1, textAlign: "right" },
  rate: { flex: 1.6, textAlign: "right" },
  amount: { flex: 1.8, textAlign: "right" },
  totals: { marginTop: 20, marginLeft: "auto", width: 220, gap: 7 },
  totalRow: { flexDirection: "row", justifyContent: "space-between" },
  totalLabel: { color: "#65717b" },
  total: {
    borderTopWidth: 1,
    borderTopColor: "#d8dee3",
    paddingTop: 8,
    marginTop: 2,
    fontFamily: "Helvetica-Bold",
    fontSize: 11,
  },
  notes: {
    marginTop: 22,
    borderTopWidth: 1,
    borderTopColor: "#d8dee3",
    paddingTop: 13,
    lineHeight: 1.5,
  },
  footer: {
    position: "absolute",
    bottom: 24,
    left: 44,
    right: 44,
    color: "#82909a",
    fontSize: 7,
    borderTopWidth: 1,
    borderTopColor: "#edf0f2",
    paddingTop: 8,
  },
});

export function InvoicePdf({ details }: { details: InvoicePdfDetails }) {
  const { invoice, client, workspace, items, credits, creditTotalCents, balanceDueCents } =
    details;
  const calculated = calculateInvoice({
    items: items.map((item) => ({
      description: item.description,
      quantity: item.quantity,
      unitPrice: formatCentsInput(item.unitPriceCents),
      taxRate: (item.taxRateBps / 100).toFixed(2),
    })),
    discount: "0",
  });

  if (!calculated.success) {
    throw new Error(`Unable to calculate invoice line totals: ${calculated.message}`);
  }

  return (
    <Document title={`Invoice ${invoice.invoiceNumber}`} author={workspace.companyName}>
      <Page size="A4" style={styles.page}>
        <View style={styles.top}>
          <View>
            <Text style={styles.companyName}>{workspace.companyName}</Text>
            {workspace.address ? <Text style={[styles.muted, { marginTop: 6 }]}>{workspace.address}</Text> : null}
            {workspace.taxId ? <Text style={[styles.muted, { marginTop: 3 }]}>Tax ID: {workspace.taxId}</Text> : null}
          </View>
          <View style={{ alignItems: "flex-end" }}>
            <Text style={styles.invoiceLabel}>INVOICE</Text>
            <Text style={styles.invoiceNumber}>{invoice.invoiceNumber}</Text>
            <Text style={styles.status}>{invoice.status}</Text>
          </View>
        </View>

        <View style={styles.details}>
          <View style={{ width: "55%" }}>
            <Text style={styles.sectionLabel}>BILLED TO</Text>
            <Text style={styles.clientName}>{client.name}</Text>
            {client.contactName ? <Text style={[styles.muted, { marginTop: 3 }]}>{client.contactName}</Text> : null}
            <Text style={[styles.muted, { marginTop: 3 }]}>{client.email}</Text>
            {client.billingAddress ? <Text style={[styles.muted, { marginTop: 3 }]}>{client.billingAddress}</Text> : null}
            {client.taxId ? <Text style={[styles.muted, { marginTop: 3 }]}>Tax ID: {client.taxId}</Text> : null}
          </View>
          <View style={styles.dateGrid}>
            <View>
              <Text style={styles.sectionLabel}>ISSUED</Text>
              <Text style={styles.dateLabel}>{invoice.issueDate}</Text>
            </View>
            <View>
              <Text style={styles.sectionLabel}>DUE</Text>
              <Text style={styles.dateLabel}>{invoice.dueDate}</Text>
            </View>
          </View>
        </View>

        {invoice.poNumber ? (
          <Text style={[styles.muted, { marginTop: 12 }]}>Purchase order: {invoice.poNumber}</Text>
        ) : null}

        <View style={styles.table}>
          <View style={styles.tableHeader}>
            <Text style={styles.description}>DESCRIPTION</Text>
            <Text style={styles.quantity}>QTY</Text>
            <Text style={styles.rate}>UNIT PRICE</Text>
            <Text style={styles.amount}>AMOUNT</Text>
          </View>
          {items.map((item, index) => {
            const line = calculated.items[index];
            return (
              <View key={item.id} style={styles.row} wrap={false}>
                <Text style={styles.description}>{item.description}</Text>
                <Text style={styles.quantity}>{formatQuantityForDisplay(item.quantity)}</Text>
                <Text style={styles.rate}>{formatCurrency(item.unitPriceCents, invoice.currency)}</Text>
                <Text style={styles.amount}>
                  {formatCurrency(line.subtotalCents + line.taxCents, invoice.currency)}
                </Text>
              </View>
            );
          })}
        </View>

        <View style={styles.totals}>
          <View style={styles.totalRow}>
            <Text style={styles.totalLabel}>Subtotal</Text>
            <Text>{formatCurrency(invoice.subtotalCents, invoice.currency)}</Text>
          </View>
          <View style={styles.totalRow}>
            <Text style={styles.totalLabel}>Tax</Text>
            <Text>{formatCurrency(invoice.taxCents, invoice.currency)}</Text>
          </View>
          {invoice.discountCents > 0 ? (
            <View style={styles.totalRow}>
              <Text style={styles.totalLabel}>Discount</Text>
              <Text>{formatCurrency(-invoice.discountCents, invoice.currency)}</Text>
            </View>
          ) : null}
          <View style={styles.totalRow}>
            <Text style={styles.totalLabel}>Invoice total</Text>
            <Text>{formatCurrency(invoice.totalCents, invoice.currency)}</Text>
          </View>
          {invoice.amountPaidCents > 0 ? (
            <View style={styles.totalRow}>
              <Text style={styles.totalLabel}>Payments</Text>
              <Text>{formatCurrency(-invoice.amountPaidCents, invoice.currency)}</Text>
            </View>
          ) : null}
          {credits.length ? (
            <View style={styles.totalRow}>
              <Text style={styles.totalLabel}>Credits issued</Text>
              <Text>{formatCurrency(-creditTotalCents, invoice.currency)}</Text>
            </View>
          ) : null}
          <View style={[styles.totalRow, styles.total]}>
            <Text>Balance due</Text>
            <Text>{formatCurrency(balanceDueCents, invoice.currency)}</Text>
          </View>
        </View>

        {credits.length ? (
          <View style={styles.notes}>
            <Text style={styles.sectionLabel}>CREDIT NOTES</Text>
            {credits.map((credit) => (
              <Text key={credit.id} style={[styles.muted, { marginTop: 4 }]}>
                {credit.reason} — {formatCurrency(credit.amountCents, invoice.currency)}
              </Text>
            ))}
          </View>
        ) : null}
        {invoice.notes ? (
          <View style={styles.notes}>
            <Text style={styles.sectionLabel}>NOTES</Text>
            <Text style={[styles.muted, { marginTop: 5 }]}>{invoice.notes}</Text>
          </View>
        ) : null}

        <Text style={styles.footer}>{workspace.companyName} · Thank you for your business.</Text>
      </Page>
    </Document>
  );
}

export async function renderInvoicePdf(details: InvoicePdfDetails) {
  return renderToBuffer(<InvoicePdf details={details} />);
}
