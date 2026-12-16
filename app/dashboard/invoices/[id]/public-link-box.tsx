"use client";

import { useState } from "react";
import { Check, Copy } from "lucide-react";

export function PublicLinkBox({ url }: { url: string }) {
  const [copied, setCopied] = useState(false);

  async function copy() {
    const value = /^https?:\/\//i.test(url) ? url : `${window.location.origin}${url}`;
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  }

  return (
    <div className="flex flex-wrap items-center justify-between gap-md rounded border border-border bg-surface-secondary p-md">
      <div className="min-w-0 flex-1">
        <p className="font-label text-label-sm text-on-surface-secondary">
          Public payment portal link
        </p>
        <p className="truncate font-mono text-mono-sm text-on-surface">{url}</p>
      </div>
      <button
        type="button"
        onClick={() => void copy()}
        className="inline-flex h-9 w-full shrink-0 items-center justify-center gap-xs rounded border border-border bg-surface px-md font-label text-label-sm text-on-surface transition-colors duration-state-change hover:bg-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/30 sm:w-auto"
      >
        {copied ? (
          <Check aria-hidden="true" className="size-4 text-success" />
        ) : (
          <Copy aria-hidden="true" className="size-4" />
        )}
        {copied ? "Copied" : "Copy link"}
      </button>
    </div>
  );
}
