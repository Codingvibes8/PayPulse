import { eq } from "drizzle-orm";
import Stripe from "stripe";
import { z } from "zod";
import { db } from "@/db";
import {
  activityLogs,
  clients,
  creditNotes,
  invoices,
  payments,
  stripeEvents,
  workspaceSettings,
} from "@/db/schema";
import { sendPaymentReceiptEmail } from "@/lib/invoice-email";
import { getStripeClient } from "@/lib/stripe";

type PaymentMethod = "CARD" | "ACH";

function paymentIntentIdFromCharge(charge: Stripe.Charge): string | null {
  if (typeof charge.payment_intent === "string") {
    return charge.payment_intent;
  }

  return charge.payment_intent?.id ?? null;
}

function paymentMethodFromIntent(intent: Stripe.PaymentIntent): PaymentMethod {
  if (intent.payment_method_types.includes("us_bank_account")) {
    return "ACH";
  }

  if (intent.payment_method_types.includes("card")) {
    return "CARD";
  }

  throw new Error(`Unsupported Stripe payment method for PaymentIntent ${intent.id}.`);
}

function paymentMethodFromCharge(
  charge: Stripe.Charge,
  intent: Stripe.PaymentIntent,
): PaymentMethod {
  const chargeMethod = charge.payment_method_details?.type;

  if (chargeMethod === "us_bank_account") {
    return "ACH";
  }

  if (chargeMethod === "card") {
    return "CARD";
  }

  return paymentMethodFromIntent(intent);
}

async function findInvoiceId(
  event: Stripe.Event,
  stripe: Stripe,
): Promise<{ invoiceId: string; paymentIntentId: string } | null> {
  if (event.type === "payment_intent.succeeded") {
    const intent = event.data.object;
    const metadataInvoiceId = z.string().uuid().safeParse(intent.metadata.paypulse_invoice_id);
    if (metadataInvoiceId.success) {
      return {
        invoiceId: metadataInvoiceId.data,
        paymentIntentId: intent.id,
      };
    }

    const [invoice] = await db
      .select({ invoiceId: invoices.id })
      .from(invoices)
      .where(eq(invoices.stripePaymentIntentId, intent.id))
      .limit(1);
    return invoice ? { invoiceId: invoice.invoiceId, paymentIntentId: intent.id } : null;
  }

  if (event.type !== "charge.refunded") {
    return null;
  }

  const charge = event.data.object;
  const paymentIntentId = paymentIntentIdFromCharge(charge);

  if (!paymentIntentId) {
    return null;
  }

  const [existingPayment] = await db
    .select({ invoiceId: payments.invoiceId })
    .from(payments)
    .where(eq(payments.stripePaymentIntentId, paymentIntentId))
    .limit(1);

  if (existingPayment) {
    return { invoiceId: existingPayment.invoiceId, paymentIntentId };
  }

  const intent = await stripe.paymentIntents.retrieve(paymentIntentId);
  const metadataInvoiceId = z.string().uuid().safeParse(intent.metadata.paypulse_invoice_id);

  if (metadataInvoiceId.success) {
    return { invoiceId: metadataInvoiceId.data, paymentIntentId };
  }

  const [invoice] = await db
    .select({ invoiceId: invoices.id })
    .from(invoices)
    .where(eq(invoices.stripePaymentIntentId, paymentIntentId))
    .limit(1);
  return invoice ? { invoiceId: invoice.invoiceId, paymentIntentId } : null;
}

function getUpdatedInvoiceStatus(
  currentStatus: (typeof invoices.$inferSelect)["status"],
  dueDate: string,
  totalCents: number,
  amountPaidCents: number,
  creditTotalCents: number,
): (typeof invoices.$inferSelect)["status"] {
  if (currentStatus === "VOID") {
    return currentStatus;
  }

  const balanceDueCents = totalCents - amountPaidCents - creditTotalCents;
  if (balanceDueCents <= 0) {
    return "PAID";
  }
  if (amountPaidCents > 0) {
    return "PARTIAL";
  }

  return dueDate < new Date().toISOString().slice(0, 10) ? "OVERDUE" : "SENT";
}

async function deliverReceipt(paymentIntentId: string): Promise<void> {
  const [receipt] = await db
    .select({
      payment: payments,
      invoiceNumber: invoices.invoiceNumber,
      currency: invoices.currency,
      clientName: clients.name,
      clientEmail: clients.email,
      companyName: workspaceSettings.companyName,
    })
    .from(payments)
    .innerJoin(invoices, eq(invoices.id, payments.invoiceId))
    .innerJoin(clients, eq(clients.id, invoices.clientId))
    .leftJoin(workspaceSettings, eq(workspaceSettings.id, 1))
    .where(eq(payments.stripePaymentIntentId, paymentIntentId))
    .limit(1);

  if (!receipt) {
    throw new Error(`Payment record not found for receipt: ${paymentIntentId}.`);
  }

  if (receipt.payment.receiptEmailSentAt) {
    return;
  }

  if (receipt.payment.method === "MANUAL") {
    throw new Error(`Stripe PaymentIntent ${paymentIntentId} is linked to a manual payment.`);
  }

  if (!receipt.companyName) {
    throw new Error("Workspace settings are required to send payment receipts.");
  }

  await sendPaymentReceiptEmail({
    paymentIntentId,
    invoiceNumber: receipt.invoiceNumber,
    currency: receipt.currency,
    amountCents: receipt.payment.amountCents,
    paymentMethod: receipt.payment.method,
    clientName: receipt.clientName,
    clientEmail: receipt.clientEmail,
    companyName: receipt.companyName,
  });

  await db
    .update(payments)
    .set({ receiptEmailSentAt: new Date() })
    .where(eq(payments.id, receipt.payment.id));
}

export async function POST(request: Request) {
  const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET;
  const signature = request.headers.get("stripe-signature");

  if (!webhookSecret) {
    console.error("STRIPE_WEBHOOK_SECRET is not configured.");
    return Response.json({ error: "Webhook is not configured." }, { status: 500 });
  }

  if (!signature) {
    return Response.json({ error: "Missing Stripe signature." }, { status: 400 });
  }

  let stripe: Stripe;

  try {
    stripe = getStripeClient();
  } catch (error) {
    console.error(
      "Stripe client is not configured for webhook processing.",
      error instanceof Error ? error.message : "Unknown Stripe configuration error.",
    );
    return Response.json({ error: "Webhook is not configured." }, { status: 500 });
  }

  let event: Stripe.Event;
  try {
    const rawBody = await request.text();
    event = stripe.webhooks.constructEvent(rawBody, signature, webhookSecret);
  } catch (error) {
    console.error(
      "Stripe webhook signature verification failed.",
      error instanceof Error ? error.message : "Unknown webhook verification error.",
    );
    return Response.json({ error: "Invalid Stripe webhook signature." }, { status: 400 });
  }

  try {
    const resolvedPayment = await findInvoiceId(event, stripe);
    const result = await db.transaction(async (tx) => {
      const [insertedEvent] = await tx
        .insert(stripeEvents)
        .values({ eventId: event.id, type: event.type })
        .onConflictDoNothing()
        .returning({ eventId: stripeEvents.eventId });

      if (!insertedEvent) {
        return { duplicate: true };
      }

      if (!resolvedPayment) {
        return { duplicate: false };
      }

      const [invoice] = await tx
        .select()
        .from(invoices)
        .where(eq(invoices.id, resolvedPayment.invoiceId))
        .for("update")
        .limit(1);

      if (!invoice) {
        throw new Error(`Invoice ${resolvedPayment.invoiceId} was not found for Stripe payment.`);
      }

      const [existingPayment] = await tx
        .select()
        .from(payments)
        .where(eq(payments.stripePaymentIntentId, resolvedPayment.paymentIntentId))
        .for("update")
        .limit(1);

      if (existingPayment && existingPayment.invoiceId !== invoice.id) {
        throw new Error(
          `PaymentIntent ${resolvedPayment.paymentIntentId} is linked to multiple invoices.`,
        );
      }

      let grossAmountCents: number;
      let refundedCents = existingPayment?.refundedCents ?? 0;
      const previousRefundedCents = refundedCents;
      let method: PaymentMethod;

      if (event.type === "payment_intent.succeeded") {
        const intent = event.data.object;
        grossAmountCents = intent.amount_received || intent.amount;
        method = paymentMethodFromIntent(intent);
      } else if (event.type === "charge.refunded") {
        const charge = event.data.object;
        const intent = await stripe.paymentIntents.retrieve(resolvedPayment.paymentIntentId);
        grossAmountCents = charge.amount_captured || charge.amount;
        refundedCents = Math.max(refundedCents, charge.amount_refunded);
        method = paymentMethodFromCharge(charge, intent);
      } else {
        return { duplicate: false };
      }

      if (
        !Number.isSafeInteger(grossAmountCents) ||
        grossAmountCents <= 0 ||
        !Number.isSafeInteger(refundedCents) ||
        refundedCents < 0 ||
        refundedCents > grossAmountCents
      ) {
        throw new Error(`Stripe returned invalid payment amounts for ${resolvedPayment.paymentIntentId}.`);
      }

      const previousNetCents = existingPayment
        ? existingPayment.amountCents - existingPayment.refundedCents
        : 0;
      const nextNetCents = grossAmountCents - refundedCents;

      if (existingPayment) {
        if (existingPayment.amountCents !== grossAmountCents) {
          throw new Error(`Payment amount changed for ${resolvedPayment.paymentIntentId}.`);
        }

        if (refundedCents !== existingPayment.refundedCents) {
          await tx
            .update(payments)
            .set({ refundedCents, method })
            .where(eq(payments.id, existingPayment.id));
        }
      } else {
        await tx.insert(payments).values({
          invoiceId: invoice.id,
          stripePaymentIntentId: resolvedPayment.paymentIntentId,
          amountCents: grossAmountCents,
          refundedCents,
          method,
        });
      }

      const paidDeltaCents = nextNetCents - previousNetCents;
      const updatedAmountPaidCents = invoice.amountPaidCents + paidDeltaCents;

      if (!Number.isSafeInteger(updatedAmountPaidCents) || updatedAmountPaidCents < 0) {
        throw new Error(`Payment would produce an invalid invoice balance for ${invoice.id}.`);
      }

      const creditRows = await tx
        .select({ amountCents: creditNotes.amountCents })
        .from(creditNotes)
        .where(eq(creditNotes.invoiceId, invoice.id));
      const creditTotalCents = creditRows.reduce((total, credit) => total + credit.amountCents, 0);
      const nextStatus = getUpdatedInvoiceStatus(
        invoice.status,
        invoice.dueDate,
        invoice.totalCents,
        updatedAmountPaidCents,
        creditTotalCents,
      );

      await tx
        .update(invoices)
        .set({
          amountPaidCents: updatedAmountPaidCents,
          status: nextStatus,
          updatedAt: new Date(),
        })
        .where(eq(invoices.id, invoice.id));

      if (event.type === "payment_intent.succeeded") {
        await tx.insert(activityLogs).values({
          invoiceId: invoice.id,
          actor: "system",
          eventType: "PAYMENT_RECEIVED",
          metadataJson: {
            paymentIntentId: resolvedPayment.paymentIntentId,
            amountCents: grossAmountCents,
            netAmountCents: nextNetCents,
            method,
          },
        });
      } else if (refundedCents > previousRefundedCents) {
        await tx.insert(activityLogs).values({
          invoiceId: invoice.id,
          actor: "system",
          eventType: "PAYMENT_REFUNDED",
          metadataJson: {
            paymentIntentId: resolvedPayment.paymentIntentId,
            refundedCents: refundedCents - previousRefundedCents,
            cumulativeRefundedCents: refundedCents,
          },
        });
      }

      return {
        duplicate: false,
        shouldSendReceipt: event.type === "payment_intent.succeeded",
      };
    });

    if (
      ("shouldSendReceipt" in result && result.shouldSendReceipt) ||
      (result.duplicate && event.type === "payment_intent.succeeded")
    ) {
      const intent = event.data.object as Stripe.PaymentIntent;
      await deliverReceipt(intent.id);
    }

    return Response.json({ received: true, duplicate: result.duplicate });
  } catch (error) {
    console.error(
      "Stripe webhook processing failed.",
      error instanceof Error ? error.message : "Unknown webhook processing error.",
    );
    return Response.json({ error: "Webhook processing failed." }, { status: 500 });
  }
}
