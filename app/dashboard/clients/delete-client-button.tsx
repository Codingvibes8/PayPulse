"use client";

import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { initialActionState } from "@/lib/action-state";
import { deleteClientAction } from "./actions";

export function DeleteClientButton({
  clientId,
  clientName,
}: {
  clientId: string;
  clientName: string;
}) {
  const [state, formAction, isPending] = useActionState(
    deleteClientAction,
    initialActionState,
  );

  return (
    <div className="flex flex-col items-end gap-1">
      <form
        action={formAction}
        onSubmit={(event) => {
          if (!window.confirm(`Remove ${clientName} from PayPulse?`)) {
            event.preventDefault();
          }
        }}
      >
        <input type="hidden" name="id" value={clientId} />
        <Button
          type="submit"
          size="sm"
          variant="ghost"
          className="text-muted-foreground hover:text-destructive"
          disabled={isPending}
          aria-label={`Delete ${clientName}`}
        >
          {isPending ? "Removing…" : "Delete"}
        </Button>
      </form>
      {state.status === "error" ? (
        <p role="alert" className="max-w-56 text-right text-xs text-destructive">
          {state.message}
        </p>
      ) : null}
    </div>
  );
}
