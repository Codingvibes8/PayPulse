"use client";

import { Elements, PaymentElement, useElements, useStripe } from "@stripe/react-stripe-js";
import { loadStripe } from "@stripe/stripe-js";
import { Lock, Loader2 } from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";

type PaymentFormProps = {
  token: string;
  publishableKey: string;
  amountLabel: string;
};

type PaymentInitialization =
  | { state: "ready"; clientSecret: string }
  | { state: "processing" }
  | { error: string };

const paymentElementOptions = {
  layout: "tabs" as const,
};

const stripeAppearance = {
  theme: "stripe" as const,
  variables: {
    colorPrimary: "#4F46E5",
    colorBackground: "#FFFFFF",
    colorText: "#111827",
    colorTextSecondary: "#475569",
    colorTextPlaceholder: "#64748B",
    colorDanger: "#DC2626",
    colorIcon: "#64748B",
    colorIconHover: "#111827",
    fontFamily: "Inter, ui-sans-serif, system-ui, -apple-system, sans-serif",
    fontSizeBase: "14px",
    borderRadius: "8px",
    spacingUnit: "4px",
  },
  rules: {
    ".Input": {
      border: "1px solid #E2E8F0",
      boxShadow: "none",
      backgroundColor: "#FFFFFF",
      color: "#111827",
    },
    ".Input:focus": {
      border: "1px solid #4F46E5",
      boxShadow: "0 0 0 2px rgba(79, 70, 229, 0.2)",
    },
    ".Input--invalid": {
      border: "1px solid #DC2626",
      boxShadow: "0 0 0 2px rgba(220, 38, 38, 0.15)",
    },
    ".Label": {
      fontWeight: "500",
      color: "#111827",
      fontSize: "13px",
    },
    ".Tab": {
      border: "1px solid #E2E8F0",
      boxShadow: "none",
      backgroundColor: "#F8FAFC",
      color: "#475569",
    },
    ".Tab:hover": {
      backgroundColor: "#F1F5F9",
      color: "#111827",
    },
    ".Tab--selected": {
      border: "1px solid #4F46E5",
      backgroundColor: "#EEF2FF",
      color: "#3730A3",
    },
    ".TabLabel": {
      fontWeight: "500",
    },
    ".Block": {
      backgroundColor: "#F8FAFC",
      border: "1px solid #E2E8F0",
      boxShadow: "none",
    },
  },
};

function PaymentConfirmationForm({ amountLabel }: { amountLabel: string }) {
  const stripe = useStripe();
  const elements = useElements();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMessage(null);

    if (!stripe || !elements) {
      return;
    }

    setIsSubmitting(true);
    try {
      const { error } = await stripe.confirmPayment({
        elements,
        confirmParams: { return_url: window.location.href },
        redirect: "if_required",
      });

      if (error) {
        setErrorMessage(error.message ?? "Payment could not be completed.");
      } else {
        window.location.reload();
      }
    } catch (error) {
      setErrorMessage(
        error instanceof Error ? error.message : "Payment could not be completed.",
      );
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-md">
      <PaymentElement options={paymentElementOptions} />
      {errorMessage ? (
        <p
          role="alert"
          className="rounded border border-danger/20 bg-danger-tint px-md py-sm font-body text-body-sm text-on-danger-tint"
        >
          {errorMessage}
        </p>
      ) : null}
      <Button
        type="submit"
        disabled={!stripe || isSubmitting}
        className="h-12 w-full"
      >
        {isSubmitting ? (
          <>
            <Loader2 aria-hidden="true" className="size-4 animate-spin" />
            Processing…
          </>
        ) : (
          <>
            <Lock aria-hidden="true" className="size-4" />
            Pay {amountLabel}
          </>
        )}
      </Button>
    </form>
  );
}

export function PaymentForm({ token, publishableKey, amountLabel }: PaymentFormProps) {
  const [initialization, setInitialization] = useState<PaymentInitialization | null>(null);
  const [stripePromise] = useState(() => loadStripe(publishableKey));

  useEffect(() => {
    let active = true;

    void fetch(`/api/pay/${encodeURIComponent(token)}/payment-intent`, {
      method: "POST",
      cache: "no-store",
    })
      .then(async (response) => {
        const result: PaymentInitialization = await response.json();

        if (!response.ok && !("error" in result)) {
          throw new Error("Unable to initialize online payment.");
        }

        return result;
      })
      .then((result) => {
        if (active) {
          setInitialization(result);
        }
      })
      .catch((error: unknown) => {
        if (active) {
          setInitialization({
            error:
              error instanceof Error
                ? error.message
                : "Online payment is temporarily unavailable.",
          });
        }
      });

    return () => {
      active = false;
    };
  }, [token]);

  if (!initialization) {
    return (
      <p
        role="status"
        className="flex items-center justify-center gap-sm rounded border border-border bg-surface-secondary px-md py-lg font-body text-body-sm text-on-surface-secondary"
      >
        <Loader2 aria-hidden="true" className="size-4 animate-spin text-on-surface-muted" />
        Preparing secure payment…
      </p>
    );
  }

  if ("error" in initialization) {
    return (
      <p
        role="alert"
        className="rounded border border-danger/20 bg-danger-tint px-md py-sm font-body text-body-sm text-on-danger-tint"
      >
        {initialization.error}
      </p>
    );
  }

  if (initialization.state === "processing") {
    return (
      <p
        role="status"
        className="rounded border border-border bg-surface-secondary px-md py-md font-body text-body-sm text-on-surface-secondary"
      >
        We&apos;re confirming your payment. This page will show the updated balance as soon as
        the payment is settled.
      </p>
    );
  }

  return (
    <Elements
      stripe={stripePromise}
      options={{ clientSecret: initialization.clientSecret, appearance: stripeAppearance }}
    >
      <PaymentConfirmationForm amountLabel={amountLabel} />
    </Elements>
  );
}
