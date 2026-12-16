import type { ReactNode } from "react";
import { Suspense } from "react";
import { desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { clients, invoices, workspaceSettings } from "@/db/schema";
import { AppShell, type SearchClient, type SearchInvoice } from "@/components/app-shell";
import { DashboardPermissionsProvider } from "@/components/dashboard-permissions";
import { requireDashboardAccess } from "@/lib/auth";

function initialsFor(name: string, email: string) {
  const parts = name
    .replace(/[^a-zA-Z\s]/g, " ")
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
  }
  if (parts.length === 1 && parts[0].length >= 2) {
    return parts[0].slice(0, 2).toUpperCase();
  }
  return email.slice(0, 2).toUpperCase();
}

async function ProtectedDashboard({ children }: { children: ReactNode }) {
  const user = await requireDashboardAccess();
  const canManage = user.publicMetadata.role !== "viewer";

  const [settingsRows, clientRows, invoiceRows] = await Promise.all([
    db
      .select({ companyName: workspaceSettings.companyName })
      .from(workspaceSettings)
      .limit(1),
    db
      .select({ id: clients.id, name: clients.name, email: clients.email })
      .from(clients)
      .orderBy(clients.name),
    db
      .select({
        id: invoices.id,
        invoiceNumber: invoices.invoiceNumber,
        status: invoices.status,
        clientName: clients.name,
      })
      .from(invoices)
      .innerJoin(clients, eq(invoices.clientId, clients.id))
      .orderBy(desc(invoices.createdAt)),
  ]);

  const fullName =
    [user.firstName, user.lastName].filter(Boolean).join(" ") ||
    user.primaryEmailAddress?.emailAddress ||
    "Workspace member";
  const email = user.primaryEmailAddress?.emailAddress ?? "";

  const searchClients: SearchClient[] = clientRows;
  const searchInvoices: SearchInvoice[] = invoiceRows;

  return (
    <DashboardPermissionsProvider canManage={canManage}>
      <AppShell
        user={{
          name: fullName,
          email,
          initials: initialsFor(fullName, email),
          role: canManage ? "Admin" : "Viewer",
        }}
        companyName={settingsRows[0]?.companyName ?? "Workspace"}
        invoiceCount={invoiceRows.length}
        clients={searchClients}
        invoices={searchInvoices}
        canManage={canManage}
      >
        {children}
      </AppShell>
    </DashboardPermissionsProvider>
  );
}

export default function DashboardLayout({ children }: { children: ReactNode }) {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-dvh bg-background">
          <div className="hidden w-sidebar shrink-0 border-r border-border bg-surface lg:block" />
          <div className="min-w-0 flex-1 p-lg lg:p-2xl">
            <div className="h-8 w-56 animate-pulse rounded bg-surface-secondary" />
            <div className="mt-xl grid gap-lg sm:grid-cols-2 xl:grid-cols-4">
              {[0, 1, 2, 3].map((index) => (
                <div
                  key={index}
                  className="h-36 animate-pulse rounded-lg border border-border bg-surface"
                />
              ))}
            </div>
          </div>
        </div>
      }
    >
      <ProtectedDashboard>{children}</ProtectedDashboard>
    </Suspense>
  );
}
