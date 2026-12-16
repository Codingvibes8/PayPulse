"use client";

import Link from "next/link";
import { Download, Plus, Search } from "lucide-react";
import { useCanManageDashboard } from "@/components/dashboard-permissions";
import { Button } from "@/components/ui/button";

export function OverviewActions() {
  const canManage = useCanManageDashboard();

  return (
    <>
      <Button variant="outline" asChild className="hidden sm:inline-flex">
        <Link href="/api/dashboard/aging.csv">
          <Download aria-hidden="true" className="size-4" />
          Export CSV
        </Link>
      </Button>
      {canManage ? (
        <Button asChild className="hidden lg:inline-flex">
          <Link href="/dashboard/invoices/new">
            <Plus aria-hidden="true" className="size-4" />
            Create invoice
          </Link>
        </Button>
      ) : null}
    </>
  );
}

export function MobileOverviewActions() {
  const canManage = useCanManageDashboard();

  return (
    <div className="flex flex-col gap-md lg:hidden">
      {canManage ? (
        <Button asChild className="h-11 w-full">
          <Link href="/dashboard/invoices/new">
            <Plus aria-hidden="true" className="size-4" />
            Create invoice
          </Link>
        </Button>
      ) : null}
      <div className="flex gap-md">
        <Button variant="outline" asChild className="h-10 flex-1">
          <Link href="/api/dashboard/aging.csv">
            <Download aria-hidden="true" className="size-4" />
            Export CSV
          </Link>
        </Button>
      </div>
    </div>
  );
}

export function OverviewSearchButton() {
  return (
    <button
      type="button"
      onClick={() => window.dispatchEvent(new CustomEvent("paypulse:open-palette"))}
      aria-label="Open search"
      className="inline-flex h-10 items-center gap-sm rounded border border-border bg-surface px-md font-label text-label-md text-on-surface-secondary transition-colors duration-state-change hover:bg-surface-secondary"
    >
      <Search aria-hidden="true" className="size-4" />
      <span className="hidden xl:inline">Search</span>
      <kbd className="hidden rounded-sm bg-surface-secondary px-xs font-mono text-mono-sm text-on-surface-secondary xl:inline">
        ⌘K
      </kbd>
    </button>
  );
}
