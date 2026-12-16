import { eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { clients, creditNotes, invoices, payments } from "@/db/schema";
import { isSupportedCurrency } from "@/lib/invoice-calculations";
import { getStripeClient } from "@/lib/stripe";

type PaymentIntentRouteProps = {
  params: Promise<{ token: string }>;
};

const publicTokenSchema = z.string().regex(/^[A-Za-z0-9_-]{43}$/);
const MAX_STRIPE_AMOUNT_CENTS = 99_999_999;

function jsonResponse(body: object, status = 200): Response {
  return Response.json(body, {
    status,
    headers: {
      "Cache-Control": "private, no-store, max-age=0",
      "X-Content-Type-Options": "nosniff",
    },
  });
}

export async function POST(request: Request, { params }: PaymentIntentRouteProps) {
  const origin = request.headers.get("origin");

  if (origin && origin !== new URL(request.url).origin) {
    return jsonResponse({ error: "Cross-origin requests are not allowed." }, 403);
  }

  const { token } = await params;

  if (!publicTokenSchema.safeParse(token).success) {
    return jsonResponse({ error: "Invoice not found." }, 404);
  }

  try {
    const stripe = getStripeClient();
    const paymentIntentResult = await db.transaction(async (tx) => {
      const [invoice] = await tx
        .select()
        .from(invoices)
        .where(eq(invoices.publicToken, token))
        .for("update")
        .limit(1);

      if (!invoice || invoice.status === "DRAFT" || invoice.status === "VOID") {
        return { error: "Invoice not found.", status: 404 as const };
      }

      if (invoice.isDemo) {
        return {
          error: "Online payment is disabled for demo invoices.",
          status: 409 as const,
        };
      }

      if (!isSupportedCurrency(invoice.currency)) {
        return { error: "This invoice currency cannot be processed online.", status: 409 as const };
      }

      const [client] = await tx
        .select()
        .from(clients)
        .where(eq(clients.id, invoice.clientId))
        .limit(1);

      if (!client) {
        throw new Error("Invoice client is missing.");
      }

      const creditRows = await tx
        .select({ amountCents: creditNotes.amountCents })
        .from(creditNotes)
        .where(eq(creditNotes.invoiceId, invoice.id));
      const creditsCents = creditRows.reduce((total, credit) => total + credit.amountCents, 0);
      const balanceDueCents = Math.max(
        0,
        invoice.totalCents - invoice.amountPaidCents - creditsCents,
      );

      if (balanceDueCents === 0) {
        return { error: "This invoice has no remaining balance.", status: 409 as const };
      }

      if (balanceDueCents > MAX_STRIPE_AMOUNT_CENTS) {
        return {
          error: "The remaining invoice balance exceeds Stripe's online payment limit.",
          status: 409 as const,
        };
      }

      if (invoice.stripePaymentIntentId) {
        const existingIntent = await stripe.paymentIntents.retrieve(
          invoice.stripePaymentIntentId,
        );
        const metadataMatches =
          existingIntent.metadata.paypulse_invoice_id === invoice.id;
        const amountMatches =
          existingIntent.amount === balanceDueCents &&
          existingIntent.currency.toUpperCase() === invoice.currency;

        if (!metadataMatches) {
          return {
            error: "This invoice's online payment could not be verified. Contact the business.",
            status: 409 as const,
          };
        }

        const canReuse =
          amountMatches &&
          (existingIntent.status === "requires_payment_method" ||
            existingIntent.status === "requires_confirmation" ||
            existingIntent.status === "requires_action");

        if (canReuse && existingIntent.client_secret) {
          return {
            clientSecret: existingIntent.client_secret,
            state: "ready" as const,
          };
        }

        if (existingIntent.status === "processing") {
          return { state: "processing" as const };
        }

        if (existingIntent.status === "succeeded") {
          const [payment] = await tx
            .select({ refundedCents: payments.refundedCents })
            .from(payments)
            .where(eq(payments.stripePaymentIntentId, existingIntent.id))
            .limit(1);

          if (!payment || payment.refundedCents === 0) {
            return { state: "processing" as const };
          }
        } else if (
          existingIntent.status === "requires_payment_method" ||
          existingIntent.status === "requires_confirmation" ||
          existingIntent.status === "requires_action"
        ) {
          await stripe.paymentIntents.cancel(existingIntent.id);
        }
      }

      if (invoice.stripePaymentIntentAttempt >= 2_147_483_647) {
        return {
          error: "This invoice has reached its payment attempt limit. Contact the business.",
          status: 409 as const,
        };
      }

      const attempt = invoice.stripePaymentIntentAttempt + 1;
      const allowsBankAccount = invoice.currency === "USD";
      const intent = await stripe.paymentIntents.create(
        {
          amount: balanceDueCents,
          currency: invoice.currency.toLowerCase(),
          allowed_payment_method_types: allowsBankAccount
            ? ["card", "us_bank_account"]
            : ["card"],
          ...(allowsBankAccount
            ? {
                payment_method_options: {
                  us_bank_account: {
                    financial_connections: {
                      permissions: ["payment_method" as const],
                      prefetch: [],
                    },
                  },
                },
              }
            : {}),
          ...(client.stripeCustomerId ? { customer: client.stripeCustomerId } : {}),
          description: `Invoice ${invoice.invoiceNumber}`,
          metadata: {
            paypulse_invoice_id: invoice.id,
            paypulse_balance_due_cents: String(balanceDueCents),
          },
        },
        { idempotencyKey: `paypulse-invoice-${invoice.id}-${attempt}` },
      );

      if (!intent.client_secret) {
        throw new Error("Stripe returned a PaymentIntent without a client secret.");
      }

      const [updatedInvoice] = await tx
        .update(invoices)
        .set({
          stripePaymentIntentId: intent.id,
          stripePaymentIntentAttempt: attempt,
          updatedAt: new Date(),
        })
        .where(eq(invoices.id, invoice.id))
        .returning({ id: invoices.id });

      if (!updatedInvoice) {
        throw new Error("Invoice disappeared while saving its Stripe PaymentIntent.");
      }

      return { clientSecret: intent.client_secret, state: "ready" as const };
    });

    if ("error" in paymentIntentResult) {
      return jsonResponse({ error: paymentIntentResult.error }, paymentIntentResult.status);
    }

    return jsonResponse(paymentIntentResult);
  } catch (error) {
    console.error(
      "Unable to initialize invoice payment.",
      error instanceof Error ? error.message : "Unknown Stripe payment initialization error.",
    );
    return jsonResponse(
      { error: "Online payment is temporarily unavailable. Please try again." },
      503,
    );
  }
}
