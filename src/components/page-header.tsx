import type { ReactNode } from "react";

export function PageHeader({
  title,
  subtitle,
  actions,
}: {
  title: string;
  subtitle?: string;
  actions?: ReactNode;
}) {
  return (
    <header className="sticky top-0 z-20 hidden min-h-16 items-center justify-between gap-lg border-b border-border bg-surface px-lg py-md xl:px-2xl lg:flex">
      <div className="flex min-w-0 flex-1 items-center gap-md">
        <h1 className="truncate font-headline text-headline-md text-on-surface">{title}</h1>
        {subtitle ? (
          <>
            <span className="size-1 shrink-0 rounded-full bg-border-strong" aria-hidden="true" />
            <span className="truncate font-body text-body-sm text-on-surface-muted">
              {subtitle}
            </span>
          </>
        ) : null}
      </div>
      {actions ? (
        <div className="flex shrink-0 flex-wrap items-center justify-end gap-sm lg:gap-md">
          {actions}
        </div>
      ) : null}
    </header>
  );
}
