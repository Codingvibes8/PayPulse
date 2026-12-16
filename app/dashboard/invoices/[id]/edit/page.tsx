import { asc, eq } from "drizzle-orm";
import { notFound } from "next/navigation";
import { z } from "zod";
import { db } from "@/db";
import { clients, invoiceItems, invoices, workspaceSettings } from "@/db/schema";
import { isSupportedCurrency } from "@/lib/invoice-calculations";
import { InvoiceBuilder } from "../../invoice-builder";
import { InvoiceSetupNotice } from "../../invoice-setup-notice";

type EditInvoicePageProps = {
  params: Promise<{ id: string }>;
};

export default async function EditInvoicePage({ params }: EditInvoicePageProps) {
  const { id } = await params;
  const parsedId = z.string().uuid().safeParse(id);

  if (!parsedId.success) {
    notFound();
  }

  const [invoice] = await db.select().from(invoices).where(eq(invoices.id, id)).limit(1);

  if (!invoice || invoice.status !== "DRAFT") {
    notFound();
  }

  const [settings] = await db.select().from(workspaceSettings).limit(1);

  if (!settings) {
    return (
      <InvoiceSetupNotice
        title="Workspace settings are missing"
        description="Complete the workspace setup before editing this draft invoice."
        href="/dashboard/settings"
        action="Open settings"
      />
    );
  }

  if (!isSupportedCurrency(invoice.currency)) {
    return (
      <InvoiceSetupNotice
        title="Invoice currency is unsupported"
        description="This draft uses a currency that cannot be displayed with the current invoice format."
        href="/dashboard/settings"
        action="Review settings"
      />
    );
  }

  const [clientRows, items] = await Promise.all([
    db
      .select()
      .from(clients)
      .where(eq(clients.isDemo, false))
      .orderBy(asc(clients.name)),
    db
      .select()
      .from(invoiceItems)
      .where(eq(invoiceItems.invoiceId, invoice.id))
      .orderBy(asc(invoiceItems.position)),
  ]);

  if (clientRows.length === 0) {
    return (
      <InvoiceSetupNotice
        title="No clients available"
        description="Add a client before editing this draft invoice."
        href="/dashboard/clients"
        action="Manage clients"
      />
    );
  }

  return (
    <InvoiceBuilder
      clients={clientRows}
      settings={settings}
      invoice={invoice}
      initialItems={items}
    />
  );
}
