import type { ReactNode } from "react";
import { Suspense } from "react";
import Link from "next/link";
import { FileText, LayoutDashboard, Settings2, Users } from "lucide-react";
import { DashboardPermissionsProvider } from "@/components/dashboard-permissions";
import { requireDashboardAccess } from "@/lib/auth";

async function ProtectedDashboard({ children }: { children: ReactNode }) {
  const user = await requireDashboardAccess();
  const canManage = user.publicMetadata.role !== "viewer";

  return (
    <div className="min-h-screen bg-background text-foreground md:flex">
      <aside className="border-b border-border bg-surface-container-low md:min-h-screen md:w-60 md:flex-none md:border-r md:border-b-0">
        <div className="flex items-center justify-between px-5 py-4 md:block md:py-7">
          <Link href="/dashboard" className="font-display text-xl font-semibold tracking-tight">
            PayPulse
          </Link>
          <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-muted-foreground md:mt-1 md:block">
            Receivables
          </span>
        </div>
        <nav aria-label="Dashboard" className="flex gap-1 overflow-x-auto px-3 pb-3 md:flex-col md:px-3">
          <Link href="/dashboard" className="flex shrink-0 items-center gap-3 rounded-md px-3 py-2 text-sm text-muted-foreground transition-colors hover:bg-accent hover:text-foreground">
            <LayoutDashboard aria-hidden="true" className="size-4" />
            Overview
          </Link>
          <Link href="/dashboard/invoices" className="flex shrink-0 items-center gap-3 rounded-md px-3 py-2 text-sm text-muted-foreground transition-colors hover:bg-accent hover:text-foreground">
            <FileText aria-hidden="true" className="size-4" />
            Invoices
          </Link>
          <Link href="/dashboard/clients" className="flex shrink-0 items-center gap-3 rounded-md px-3 py-2 text-sm text-muted-foreground transition-colors hover:bg-accent hover:text-foreground">
            <Users aria-hidden="true" className="size-4" />
            Clients
          </Link>
          <Link href="/dashboard/settings" className="flex shrink-0 items-center gap-3 rounded-md px-3 py-2 text-sm text-muted-foreground transition-colors hover:bg-accent hover:text-foreground">
            <Settings2 aria-hidden="true" className="size-4" />
            Settings
          </Link>
        </nav>
        <p className="hidden px-6 pt-5 text-xs text-muted-foreground md:block">
          {canManage ? "Workspace admin" : "Read-only access"}
        </p>
      </aside>
      <DashboardPermissionsProvider canManage={canManage}>
        <div className="min-w-0 flex-1">{children}</div>
      </DashboardPermissionsProvider>
    </div>
  );
}

export default function DashboardLayout({ children }: { children: ReactNode }) {
  return (
    <Suspense
      fallback={
        <main className="min-h-screen bg-background px-6 py-12 sm:px-10">
          <div className="mx-auto h-8 w-56 animate-pulse rounded bg-muted" />
        </main>
      }
    >
      <ProtectedDashboard>{children}</ProtectedDashboard>
    </Suspense>
  );
}
