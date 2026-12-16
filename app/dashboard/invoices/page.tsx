import { requireDashboardAccess } from "@/lib/auth";
import { getInvoiceListData } from "@/lib/invoice-list-data";
import { InvoiceList } from "./invoice-list";

export default async function InvoicesPage() {
  const [user, data] = await Promise.all([requireDashboardAccess(), getInvoiceListData()]);
  const canManage = user.publicMetadata.role !== "viewer";

  return (
    <InvoiceList
      rows={data.rows}
      clients={data.clients}
      today={data.today}
      canManage={canManage}
    />
  );
}
