"use client";

import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useClerk } from "@clerk/nextjs";
import { Dialog } from "radix-ui";
import {
  Building2,
  ChevronRight,
  FileText,
  LayoutDashboard,
  LogOut,
  Menu,
  Plus,
  ReceiptText,
  Search,
  Settings,
  X,
  Zap,
} from "lucide-react";
import { InvoiceStatusBadge } from "@/components/invoice-status-badge";
import { cn } from "@/lib/utils";

export type SearchClient = {
  id: string;
  name: string;
  email: string;
};

export type SearchInvoice = {
  id: string;
  invoiceNumber: string;
  clientName: string;
  status: string;
};

export type ShellUser = {
  name: string;
  email: string;
  initials: string;
  role: "Admin" | "Viewer";
};

type AppShellProps = {
  user: ShellUser;
  companyName: string;
  invoiceCount: number;
  clients: SearchClient[];
  invoices: SearchInvoice[];
  canManage: boolean;
  children: ReactNode;
};

const navItems = [
  { label: "Overview", href: "/dashboard", icon: LayoutDashboard },
  { label: "Invoices", href: "/dashboard/invoices", icon: ReceiptText },
  { label: "Clients", href: "/dashboard/clients", icon: Building2 },
  { label: "Settings", href: "/dashboard/settings", icon: Settings },
] as const;

function isActivePath(pathname: string, href: string) {
  if (href === "/dashboard") {
    return pathname === "/dashboard";
  }
  return pathname === href || pathname.startsWith(`${href}/`);
}

function pageTitleForPath(pathname: string) {
  if (pathname === "/dashboard") return "Overview";
  if (pathname.startsWith("/dashboard/invoices/new")) return "New invoice";
  if (/^\/dashboard\/invoices\/[^/]+\/edit/.test(pathname)) return "Edit invoice";
  if (pathname.startsWith("/dashboard/invoices")) return "Invoices";
  if (pathname.startsWith("/dashboard/clients")) return "Clients";
  if (pathname.startsWith("/dashboard/settings")) return "Settings";
  return "PayPulse";
}

export function AppShell({
  user,
  companyName,
  invoiceCount,
  clients,
  invoices,
  canManage,
  children,
}: AppShellProps) {
  const pathname = usePathname();
  const router = useRouter();
  const { signOut } = useClerk();
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);

  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setPaletteOpen((open) => !open);
      }
    }
    function handleOpenPalette() {
      setPaletteOpen(true);
    }
    window.addEventListener("keydown", handleKeyDown);
    window.addEventListener("paypulse:open-palette", handleOpenPalette);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      window.removeEventListener("paypulse:open-palette", handleOpenPalette);
    };
  }, []);

  const openPalette = useCallback(() => setPaletteOpen(true), []);

  function navigate(href: string) {
    setPaletteOpen(false);
    setDrawerOpen(false);
    router.push(href);
  }

  const sidebarContent = (
    <div className="flex h-full min-h-0 flex-col justify-between overflow-y-auto">
      <div>
        <div className="flex items-center justify-between border-b border-border py-lg pl-lg pr-12 lg:pr-lg">
          <Link href="/dashboard" className="flex min-w-0 items-center gap-md">
            <span className="flex size-8 shrink-0 items-center justify-center rounded bg-primary text-on-primary">
              <Zap aria-hidden="true" className="size-4" />
            </span>
            <span className="min-w-0">
              <span className="block truncate font-title text-title-sm leading-tight text-on-surface">
                PayPulse
              </span>
              <span className="block truncate font-label text-label-sm leading-tight text-on-surface-muted">
                {companyName}
              </span>
            </span>
          </Link>
        </div>

        <div className="px-md pb-sm pt-lg">
          <button
            type="button"
            onClick={openPalette}
            className="flex h-9 w-full items-center justify-between rounded border border-border bg-surface-secondary px-md text-on-surface-secondary transition-colors duration-state-change hover:border-border-strong"
          >
            <span className="flex items-center gap-sm">
              <Search aria-hidden="true" className="size-4" />
              <span className="font-body text-body-sm">Quick search...</span>
            </span>
            <kbd className="rounded-sm border border-border bg-surface px-xs font-mono text-mono-sm text-on-surface-secondary">
              ⌘K
            </kbd>
          </button>
        </div>

        <nav aria-label="Main navigation" className="flex flex-col gap-xs px-md py-sm">
          {navItems.map((item) => {
            const active = isActivePath(pathname, item.href);
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "flex items-center justify-between rounded px-md py-sm transition-colors duration-state-change",
                  active
                    ? "bg-primary-tint text-on-primary-tint"
                    : "text-on-surface-secondary hover:bg-surface-secondary hover:text-on-surface",
                )}
              >
                <span className="flex items-center gap-md">
                  <Icon aria-hidden="true" className="size-4" />
                  <span className="font-label text-label-md">{item.label}</span>
                </span>
                {item.label === "Invoices" && invoiceCount > 0 ? (
                  <span
                    className={cn(
                      "font-mono text-mono-sm tabular-nums",
                      active ? "text-on-primary-tint" : "text-on-surface-muted",
                    )}
                  >
                    {invoiceCount}
                  </span>
                ) : null}
              </Link>
            );
          })}
        </nav>
      </div>

      <div className="border-t border-border p-md">
        <div className="flex items-center justify-between gap-sm rounded p-sm transition-colors duration-state-change hover:bg-surface-secondary">
          <div className="flex min-w-0 items-center gap-md">
            <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-primary-tint font-label text-label-sm text-on-primary-tint">
              {user.initials}
            </span>
            <span className="min-w-0">
              <span className="block truncate font-label text-label-md text-on-surface">
                {user.name}
              </span>
              <span className="block truncate font-body text-body-sm text-on-surface-muted">
                {user.role}
              </span>
            </span>
          </div>
          <button
            type="button"
            aria-label="Sign out"
            title="Sign out"
            onClick={() => void signOut({ redirectUrl: "/sign-in" })}
            className="flex size-8 shrink-0 items-center justify-center rounded text-on-surface-muted transition-colors duration-state-change hover:bg-surface hover:text-on-surface"
          >
            <LogOut aria-hidden="true" className="size-4" />
          </button>
        </div>
      </div>
    </div>
  );

  const mobileTitle = pageTitleForPath(pathname);

  return (
    <div className="min-h-screen bg-background text-foreground lg:flex">
      {/* Persistent desktop sidebar */}
      <aside className="sticky top-0 hidden h-screen w-sidebar shrink-0 border-r border-border bg-surface lg:block">
        {sidebarContent}
      </aside>

      {/* Mobile top header */}
      <header className="sticky top-0 z-30 flex h-14 items-center justify-between gap-sm border-b border-border bg-surface px-md sm:px-lg lg:hidden">
        <div className="flex min-w-0 items-center gap-sm">
          <button
            type="button"
            aria-label="Open menu"
            onClick={() => setDrawerOpen(true)}
            className="-ml-sm flex size-10 shrink-0 items-center justify-center rounded text-on-surface transition-colors duration-state-change hover:bg-surface-secondary"
          >
            <Menu aria-hidden="true" className="size-5" />
          </button>
          <span className="flex size-7 shrink-0 items-center justify-center rounded bg-primary text-on-primary">
            <Zap aria-hidden="true" className="size-3.5" />
          </span>
          <span className="min-w-0 truncate font-title text-title-md text-on-surface">
            {mobileTitle}
          </span>
        </div>
        <div className="flex shrink-0 items-center gap-xs">
          <button
            type="button"
            aria-label="Search"
            onClick={openPalette}
            className="flex size-10 items-center justify-center rounded text-on-surface-secondary transition-colors duration-state-change hover:bg-surface-secondary"
          >
            <Search aria-hidden="true" className="size-5" />
          </button>
          <Link
            href="/dashboard/settings"
            className="flex size-8 items-center justify-center rounded-full bg-primary-tint font-label text-label-sm text-on-primary-tint"
            aria-label={`${user.name} account`}
          >
            {user.initials}
          </Link>
        </div>
      </header>

      <div className="min-w-0 flex-1 pb-[calc(4rem+env(safe-area-inset-bottom))] lg:pb-0">
        {children}
      </div>

      {/* Mobile bottom navigation */}
      <nav
        aria-label="Mobile navigation"
        className="fixed inset-x-0 bottom-0 z-30 grid min-h-16 grid-cols-4 border-t border-border bg-surface pb-[env(safe-area-inset-bottom)] lg:hidden"
      >
        {navItems.map((item) => {
          const active = isActivePath(pathname, item.href);
          const Icon = item.icon;
          return (
            <Link
              key={item.href}
              href={item.href}
              aria-current={active ? "page" : undefined}
              className={cn(
                "flex flex-col items-center justify-center gap-xs transition-colors duration-state-change",
                active ? "text-primary" : "text-on-surface-muted",
              )}
            >
              <Icon aria-hidden="true" className="size-5" />
              <span className="font-label text-label-xs">{item.label}</span>
            </Link>
          );
        })}
      </nav>

      {/* Mobile drawer */}
      <Dialog.Root open={drawerOpen} onOpenChange={setDrawerOpen}>
        <Dialog.Portal>
          <Dialog.Overlay className="fixed inset-0 z-50 bg-on-surface/40 lg:hidden data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0" />
          <Dialog.Content className="fixed inset-y-0 left-0 z-50 w-72 max-w-[85vw] border-r border-border bg-surface shadow-surface outline-none lg:hidden data-[state=closed]:animate-out data-[state=open]:animate-in data-[state=closed]:slide-out-to-left data-[state=open]:slide-in-from-left data-[state=closed]:duration-150 data-[state=open]:duration-200">
            <Dialog.Title className="sr-only">Navigation menu</Dialog.Title>
            <Dialog.Description className="sr-only">
              Navigate the PayPulse workspace.
            </Dialog.Description>
            <button
              type="button"
              aria-label="Close menu"
              onClick={() => setDrawerOpen(false)}
              className="absolute right-sm top-sm z-10 flex size-10 items-center justify-center rounded text-on-surface-muted transition-colors duration-state-change hover:bg-surface-secondary"
            >
              <X aria-hidden="true" className="size-4" />
            </button>
            {sidebarContent}
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>

      <CommandPalette
        key={paletteOpen ? "palette-open" : "palette-closed"}
        open={paletteOpen}
        onOpenChange={setPaletteOpen}
        clients={clients}
        invoices={invoices}
        canManage={canManage}
        onNavigate={navigate}
      />
    </div>
  );
}

type CommandItem = {
  key: string;
  label: string;
  description?: string;
  meta?: string;
  href: string;
  group: "Quick actions" | "Clients" | "Invoices";
  icon?: "action" | "client" | "invoice";
  status?: string;
};

function CommandPalette({
  open,
  onOpenChange,
  clients,
  invoices,
  canManage,
  onNavigate,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  clients: SearchClient[];
  invoices: SearchInvoice[];
  canManage: boolean;
  onNavigate: (href: string) => void;
}) {
  const [query, setQuery] = useState("");
  const [activeIndex, setActiveIndex] = useState(0);

  const items = useMemo<CommandItem[]>(() => {
    const normalized = query.trim().toLowerCase();
    const matches = (...fields: string[]) =>
      normalized.length === 0 ||
      fields.some((field) => field.toLowerCase().includes(normalized));

    const createAction: CommandItem = {
      key: "action:create-invoice",
      label: "Create invoice",
      description: "Start a new draft invoice",
      href: "/dashboard/invoices/new",
      group: "Quick actions",
      icon: "action",
    };
    const allActions: CommandItem[] = [
      ...(canManage ? [createAction] : []),
      {
        key: "action:overview",
        label: "Go to overview",
        description: "Receivables dashboard",
        href: "/dashboard",
        group: "Quick actions",
        icon: "action",
      },
      {
        key: "action:invoices",
        label: "Go to invoices",
        description: "All invoices",
        href: "/dashboard/invoices",
        group: "Quick actions",
        icon: "action",
      },
      {
        key: "action:clients",
        label: "Go to clients",
        description: "Client directory",
        href: "/dashboard/clients",
        group: "Quick actions",
        icon: "action",
      },
      {
        key: "action:settings",
        label: "Go to settings",
        description: "Workspace configuration",
        href: "/dashboard/settings",
        group: "Quick actions",
        icon: "action",
      },
    ];
    const actions = allActions.filter((item) => matches(item.label, item.description ?? ""));

    const clientItems = clients
      .filter((client) => matches(client.name, client.email))
      .map<CommandItem>((client) => ({
        key: `client:${client.id}`,
        label: client.name,
        description: client.email,
        href: `/dashboard/clients?client=${client.id}`,
        group: "Clients",
        icon: "client",
      }));

    const invoiceItems = invoices
      .filter((invoice) =>
        matches(invoice.invoiceNumber, invoice.clientName, invoice.status),
      )
      .map<CommandItem>((invoice) => ({
        key: `invoice:${invoice.id}`,
        label: invoice.invoiceNumber,
        description: invoice.clientName,
        href: `/dashboard/invoices/${invoice.id}`,
        group: "Invoices",
        icon: "invoice",
        status: invoice.status,
      }));

    return [...actions, ...clientItems, ...invoiceItems].slice(0, 40);
  }, [canManage, clients, invoices, query]);

  function handleKeyDown(event: React.KeyboardEvent<HTMLInputElement>) {
    if (event.key === "ArrowDown") {
      event.preventDefault();
      setActiveIndex((index) => (items.length === 0 ? 0 : (index + 1) % items.length));
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      setActiveIndex((index) =>
        items.length === 0 ? 0 : (index - 1 + items.length) % items.length,
      );
    } else if (event.key === "Enter") {
      event.preventDefault();
      const item = items[activeIndex];
      if (item) onNavigate(item.href);
    }
  }

  const groups: CommandItem["group"][] = ["Quick actions", "Clients", "Invoices"];

  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-on-surface/40 data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0" />
        <Dialog.Content
          className="fixed left-1/2 top-[10vh] z-50 w-[calc(100%-1.5rem)] max-w-xl -translate-x-1/2 overflow-hidden rounded-lg border border-border bg-surface text-on-surface shadow-surface outline-none data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0 data-[state=closed]:zoom-out-95 data-[state=open]:zoom-in-95 duration-200 sm:top-[12vh] sm:w-[calc(100%-2rem)]"
          onKeyDown={(event) => {
            if (event.key === "Escape") onOpenChange(false);
          }}
        >
          <Dialog.Title className="sr-only">Command palette</Dialog.Title>
          <Dialog.Description className="sr-only">
            Search clients, invoice numbers, or actions.
          </Dialog.Description>
          <div className="flex items-center gap-md border-b border-border px-lg py-md">
            <Search aria-hidden="true" className="size-4 shrink-0 text-on-surface-muted" />
            <input
              autoFocus
              type="text"
              value={query}
              onChange={(event) => {
                setQuery(event.target.value);
                setActiveIndex(0);
              }}
              onKeyDown={handleKeyDown}
              placeholder="Search clients, invoice numbers, or actions..."
              aria-label="Search clients, invoice numbers, or actions"
              className="min-w-0 flex-1 border-0 bg-transparent font-body text-body-md text-on-surface outline-none placeholder:text-on-surface-muted focus:ring-0"
            />
            <button
              type="button"
              onClick={() => onOpenChange(false)}
              className="rounded-sm border border-border bg-surface-secondary px-sm py-xs font-mono text-mono-sm text-on-surface-secondary transition-colors duration-state-change hover:border-border-strong"
            >
              ESC
            </button>
          </div>
          <div className="scrollbar-subtle max-h-[min(20rem,55vh)] overflow-y-auto p-sm">
            {items.length === 0 ? (
              <p className="px-md py-xl text-center font-body text-body-sm text-on-surface-muted">
                No clients, invoices, or actions match &ldquo;{query}&rdquo;.
              </p>
            ) : (
              groups.map((group) => {
                const groupItems = items
                  .map((item, index) => ({ item, index }))
                  .filter(({ item }) => item.group === group);
                if (groupItems.length === 0) return null;
                return (
                  <div key={group} className="pb-xs">
                    <p className="px-md py-xs font-label text-label-xs uppercase tracking-wide text-on-surface-muted">
                      {group}
                    </p>
                    {groupItems.map(({ item, index }) => {
                      const active = index === activeIndex;
                      return (
                        <button
                          key={item.key}
                          type="button"
                          onMouseEnter={() => setActiveIndex(index)}
                          onClick={() => onNavigate(item.href)}
                          className={cn(
                            "flex w-full items-center justify-between gap-md rounded px-md py-sm text-left transition-colors duration-state-change",
                            active
                              ? "bg-primary-tint text-on-primary-tint"
                              : "text-on-surface hover:bg-surface-secondary",
                          )}
                        >
                          <span className="flex min-w-0 items-center gap-md">
                            {item.icon === "action" ? (
                              item.label.toLowerCase().includes("create") ? (
                                <Plus aria-hidden="true" className="size-4 shrink-0" />
                              ) : (
                                <ChevronRight
                                  aria-hidden="true"
                                  className="size-4 shrink-0 text-on-surface-muted"
                                />
                              )
                            ) : item.icon === "client" ? (
                              <Building2
                                aria-hidden="true"
                                className="size-4 shrink-0 text-on-surface-muted"
                              />
                            ) : (
                              <FileText
                                aria-hidden="true"
                                className={cn(
                                  "size-4 shrink-0",
                                  active ? "text-on-primary-tint" : "text-on-surface-muted",
                                )}
                              />
                            )}
                            <span className="min-w-0">
                              <span
                                className={cn(
                                  "block truncate",
                                  item.icon === "invoice"
                                    ? "font-mono text-mono-sm"
                                    : "font-label text-label-md",
                                )}
                              >
                                {item.label}
                              </span>
                              {item.description ? (
                                <span
                                  className={cn(
                                    "block truncate font-body text-body-sm",
                                    active ? "text-on-primary-tint" : "text-on-surface-muted",
                                  )}
                                >
                                  {item.description}
                                </span>
                              ) : null}
                            </span>
                          </span>
                          {item.status ? (
                            <InvoiceStatusBadge status={item.status} size="sm" />
                          ) : item.meta ? (
                            <span className="font-mono text-mono-sm">{item.meta}</span>
                          ) : null}
                        </button>
                      );
                    })}
                  </div>
                );
              })
            )}
          </div>
          <div className="flex items-center justify-between gap-md border-t border-border bg-surface-secondary px-md py-sm sm:px-lg">
            <span className="font-body text-body-sm text-on-surface-muted">
              {items.length} result{items.length === 1 ? "" : "s"}
            </span>
            <span className="hidden items-center gap-md font-body text-body-sm text-on-surface-muted sm:flex">
              <span>↑↓ to navigate</span>
              <span>↵ to open</span>
            </span>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
