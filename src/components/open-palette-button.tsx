"use client";

import { Search } from "lucide-react";

export function OpenPaletteButton({ className }: { className?: string }) {
  return (
    <button
      type="button"
      onClick={() => window.dispatchEvent(new CustomEvent("paypulse:open-palette"))}
      className={
        className ??
        "inline-flex h-10 items-center gap-sm rounded border border-border bg-surface px-md font-label text-label-md text-on-surface-secondary transition-colors duration-state-change hover:bg-surface-secondary"
      }
    >
      <Search aria-hidden="true" className="size-4" />
      <span className="hidden xl:inline">Search</span>
      <kbd className="rounded-sm bg-surface-secondary px-xs font-mono text-mono-sm text-on-surface-secondary">
        ⌘K
      </kbd>
    </button>
  );
}
