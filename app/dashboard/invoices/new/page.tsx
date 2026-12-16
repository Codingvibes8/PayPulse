import { asc, eq } from "drizzle-orm";
import { db } from "@/db";
import { clients, workspaceSettings } from "@/db/schema";
import { isSupportedCurrency } from "@/lib/invoice-calculations";
import { InvoiceBuilder } from "../invoice-builder";
import { InvoiceSetupNotice } from "../invoice-setup-notice";

type NewInvoicePageProps = {
  searchParams: Promise<{ clientId?: string | string[] }>;
};

export default async function NewInvoicePage({ searchParams }: NewInvoicePageProps) {
  const params = await searchParams;
  const rawClientId = Array.isArray(params.clientId) ? params.clientId[0] : params.clientId;
  const [settings] = await db.select().from(workspaceSettings).limit(1);

  if (!settings) {
    return (
      <InvoiceSetupNotice
        title="Set up your workspace"
        description="Add your business identity and invoice defaults before creating an invoice."
        href="/dashboard/settings"
        action="Open settings"
      />
    );
  }

  if (!isSupportedCurrency(settings.defaultCurrency)) {
    return (
      <InvoiceSetupNotice
        title="Update your default currency"
        description="Invoices currently require a valid three-letter currency that uses two minor-unit digits. Update the default currency in settings."
        href="/dashboard/settings"
        action="Update settings"
      />
    );
  }

  const clientRows = await db
    .select()
    .from(clients)
    .where(eq(clients.isDemo, false))
    .orderBy(asc(clients.name));

  if (clientRows.length === 0) {
    return (
      <InvoiceSetupNotice
        title="Add a client first"
        description="Every invoice must belong to a client. Add the billing contact, then return here to build an invoice."
        href="/dashboard/clients"
        action="Manage clients"
      />
    );
  }

  const initialClientId = clientRows.some((client) => client.id === rawClientId)
    ? rawClientId
    : undefined;

  return (
    <InvoiceBuilder
      clients={clientRows}
      settings={settings}
      initialClientId={initialClientId}
    />
  );
}
