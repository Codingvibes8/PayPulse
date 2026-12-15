import type { ReactNode } from "react";
import { Suspense } from "react";
import { requireDashboardAccess } from "@/lib/auth";

async function ProtectedDashboard({ children }: { children: ReactNode }) {
  await requireDashboardAccess();

  return <>{children}</>;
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
