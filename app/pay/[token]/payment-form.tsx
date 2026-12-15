"use client";

import { Elements, PaymentElement, useElements, useStripe } from "@stripe/react-stripe-js";
import { loadStripe } from "@stripe/stripe-js";
import { useEffect, useState, type FormEvent } from "react";

type PaymentFormProps = {
  token: string;
  publishableKey: string;
};

type PaymentInitialization =
  | { state: "ready"; clientSecret: string }
  | { state: "processing" }
  | { error: string };

const paymentElementOptions = {
  layout: "tabs" as const,
};

function PaymentConfirmationForm() {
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
    <form onSubmit={handleSubmit} className="space-y-5">
      <PaymentElement options={paymentElementOptions} />
      {errorMessage ? (
        <p role="alert" className="text-sm text-red-700">
          {errorMessage}
        </p>
      ) : null}
      <button
        type="submit"
        disabled={!stripe || isSubmitting}
        className="w-full rounded-md bg-slate-950 px-4 py-3 text-sm font-semibold text-white transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-50"
      >
        {isSubmitting ? "Processing..." : "Pay invoice"}
      </button>
      <p className="text-xs leading-5 text-slate-500">
        Payments are processed securely by Stripe. Bank account payments, when available, may
        take several business days to settle.
      </p>
    </form>
  );
}

export function PaymentForm({ token, publishableKey }: PaymentFormProps) {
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
      <p role="status" className="text-sm text-slate-600">
        Preparing secure payment...
      </p>
    );
  }

  if ("error" in initialization) {
    return (
      <p role="alert" className="text-sm text-red-700">
        {initialization.error}
      </p>
    );
  }

  if (initialization.state === "processing") {
    return (
      <p role="status" className="text-sm leading-6 text-slate-600">
        We&apos;re confirming your payment. This page will show the updated balance as soon as
        the payment is settled.
      </p>
    );
  }

  return (
    <Elements
      stripe={stripePromise}
      options={{ clientSecret: initialization.clientSecret, appearance: { theme: "stripe" } }}
    >
      <PaymentConfirmationForm />
    </Elements>
  );
}
