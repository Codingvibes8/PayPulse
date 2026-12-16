"use client";

import { useActionState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { Trash2 } from "lucide-react";
import { initialActionState } from "@/lib/action-state";
import { deleteClientAction } from "./actions";

export function DeleteClientButton({
  clientId,
  clientName,
  onDeleted,
}: {
  clientId: string;
  clientName: string;
  onDeleted?: () => void;
}) {
  const router = useRouter();
  const [state, formAction, isPending] = useActionState(
    deleteClientAction,
    initialActionState,
  );

  useEffect(() => {
    if (state.status === "success") {
      router.refresh();
      onDeleted?.();
    }
  }, [onDeleted, router, state.status]);

  return (
    <div className="flex min-w-0 flex-col gap-xs">
      <form
        action={formAction}
        onSubmit={(event) => {
          if (!window.confirm(`Remove ${clientName} from PayPulse?`)) {
            event.preventDefault();
          }
        }}
      >
        <input type="hidden" name="id" value={clientId} />
        <button
          type="submit"
          disabled={isPending}
          aria-label={`Delete ${clientName}`}
          className="inline-flex h-10 items-center gap-xs rounded px-sm font-label text-label-md text-on-surface-muted transition-colors duration-state-change hover:bg-danger-tint hover:text-danger focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-danger/30 disabled:pointer-events-none disabled:opacity-50"
        >
          <Trash2 aria-hidden="true" className="size-4" />
          {isPending ? "Removing…" : "Delete client"}
        </button>
      </form>
      {state.status === "error" ? (
        <p role="alert" className="max-w-56 font-body text-body-sm text-danger">
          {state.message}
        </p>
      ) : null}
    </div>
  );
}
