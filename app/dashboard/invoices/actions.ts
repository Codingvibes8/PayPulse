"use server";

import { randomBytes, randomUUID } from "node:crypto";
import { and, eq, isNull } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db } from "@/db";
import {
  activityLogs,
  clients,
  creditNotes,
  invoiceItems,
  invoices,
  workspaceSettings,
} from "@/db/schema";
import type { ActionState } from "@/lib/action-state";
import { requireDashboardAccess } from "@/lib/auth";
import {
  calculateInvoice,
  isSupportedCurrency,
  parseCurrencyToCents,
  type InvoiceLineInput,
} from "@/lib/invoice-calculations";
import { sendInvoiceEmail } from "@/lib/invoice-email";
import { InvoiceReminderError, sendManualInvoiceReminder } from "@/lib/invoice-reminders";

const optionalText = (maxLength: number) =>
  z.preprocess(
    (value) => (typeof value === "string" && value.trim() === "" ? null : value),
    z.string().trim().max(maxLength).nullable(),
  );

const invoiceFormSchema = z.object({
  id: z.union([z.literal(""), z.string().uuid()]),
  clientId: z.string().uuid("Choose a client."),
  issueDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Enter a valid issue date."),
  dueDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Enter a valid due date."),
  poNumber: optionalText(100),
  notes: optionalText(5000),
  discount: z.string().max(20),
  items: z.string().min(2).max(100_000),
  intent: z.enum(["draft", "send"]),
});

const invoiceLineSchema = z
  .object({
    description: z.string().trim().min(1).max(500),
    quantity: z.string().trim().min(1).max(20),
    unitPrice: z.string().trim().min(1).max(20),
    taxRate: z.string().trim().max(10),
  })
  .strict();

const invoiceIdSchema = z.string().uuid();
const creditNoteSchema = z.object({
  invoiceId: z.string().uuid(),
  amount: z.string().trim().min(1).max(20),
  reason: z.string().trim().min(1, "Enter a reason for the credit note.").max(1000),
});
const voidInvoiceSchema = z.object({
  invoiceId: z.string().uuid(),
  reason: z
    .string()
    .trim()
    .min(1, "Enter a reason for voiding this invoice.")
    .max(500, "Keep the void reason under 500 characters."),
});

class InvoiceActionError extends Error {}

function isRealDate(value: string): boolean {
  const date = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(date.valueOf()) && date.toISOString().slice(0, 10) === value;
}

function actorEmail(user: Awaited<ReturnType<typeof requireDashboardAccess>>): string {
  const email = user.primaryEmailAddress?.emailAddress;

  if (!email) {
    throw new Error("The authenticated dashboard user has no primary email address.");
  }

  return email.toLowerCase();
}

function firstIssue(error: z.ZodError, fallback: string): string {
  return error.issues[0]?.message ?? fallback;
}

async function deliverInvoiceEmail(invoiceId: string): Promise<ActionState> {
  try {
    const [record] = await db
      .select({
        invoice: invoices,
        client: clients,
        companyName: workspaceSettings.companyName,
      })
      .from(invoices)
      .innerJoin(clients, eq(invoices.clientId, clients.id))
      .leftJoin(workspaceSettings, eq(workspaceSettings.id, 1))
      .where(eq(invoices.id, invoiceId))
      .limit(1);

    if (!record || record.invoice.status === "DRAFT" || !record.invoice.publicToken) {
      return { status: "error", message: "This invoice is not finalized and cannot be emailed." };
    }

    if (record.invoice.isDemo) {
      return { status: "error", message: "Demo invoices cannot be emailed to clients." };
    }

    if (record.invoice.emailSentAt) {
      return {
        status: "success",
        message: "This invoice has already been emailed.",
        invoiceId,
      };
    }

    if (!record.companyName) {
      return {
        status: "error",
        message: "Workspace settings are missing. Complete settings before emailing invoices.",
        invoiceId,
      };
    }

    await sendInvoiceEmail({
      invoiceId,
      invoiceNumber: record.invoice.invoiceNumber,
      currency: record.invoice.currency,
      totalCents: record.invoice.totalCents,
      clientName: record.client.name,
      clientEmail: record.client.email,
      companyName: record.companyName,
      publicToken: record.invoice.publicToken,
    });

    await db
      .update(invoices)
      .set({ emailSentAt: new Date(), updatedAt: new Date() })
      .where(and(eq(invoices.id, invoiceId), isNull(invoices.emailSentAt)));

    revalidatePath(`/dashboard/invoices/${invoiceId}`);
    return { status: "success", message: "Invoice emailed to the client.", invoiceId };
  } catch (error) {
    console.error(
      "Invoice email delivery failed.",
      error instanceof Error ? error.message : "Unknown email delivery error.",
    );
    revalidatePath(`/dashboard/invoices/${invoiceId}`);
    return {
      status: "warning",
      message: "Invoice finalized, but email delivery could not be confirmed. Check email settings and retry.",
      invoiceId,
    };
  }
}

export async function saveInvoiceAction(
  _previousState: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const user = await requireDashboardAccess();

  if (user.publicMetadata.role === "viewer") {
    return { status: "error", message: "Your account has read-only access." };
  }

  const parsed = invoiceFormSchema.safeParse({
    id: formData.get("id"),
    clientId: formData.get("clientId"),
    issueDate: formData.get("issueDate"),
    dueDate: formData.get("dueDate"),
    poNumber: formData.get("poNumber"),
    notes: formData.get("notes"),
    discount: formData.get("discount"),
    items: formData.get("items"),
    intent: formData.get("intent"),
  });

  if (!parsed.success) {
    return { status: "error", message: firstIssue(parsed.error, "Check the invoice details.") };
  }

  if (!isRealDate(parsed.data.issueDate) || !isRealDate(parsed.data.dueDate)) {
    return { status: "error", message: "Enter valid issue and due dates." };
  }

  if (parsed.data.dueDate < parsed.data.issueDate) {
    return { status: "error", message: "The due date cannot be before the issue date." };
  }

  let rawItems: unknown;

  try {
    rawItems = JSON.parse(parsed.data.items);
  } catch {
    return { status: "error", message: "The invoice line items are invalid. Review the items and try again." };
  }

  const validatedItems = z.array(invoiceLineSchema).min(1).max(100).safeParse(rawItems);

  if (!validatedItems.success) {
    return { status: "error", message: firstIssue(validatedItems.error, "Check the invoice line items.") };
  }

  const items: InvoiceLineInput[] = validatedItems.data;
  const calculation = calculateInvoice({ items, discount: parsed.data.discount });

  if (!calculation.success) {
    return { status: "error", message: calculation.message };
  }

  const id = parsed.data.id || randomUUID();
  const shouldSend = parsed.data.intent === "send";
  const token = shouldSend ? randomBytes(32).toString("base64url") : null;
  const actor = actorEmail(user);

  let result: {
    invoiceId: string;
    invoiceNumber: string;
    currency: string;
    totalCents: number;
    clientName: string;
    clientEmail: string;
    companyName: string;
  };

  try {
    result = await db.transaction(async (tx) => {
      const [settings] = await tx
        .select()
        .from(workspaceSettings)
        .where(eq(workspaceSettings.id, 1))
        .for("update")
        .limit(1);

      if (!settings) {
        throw new InvoiceActionError("Complete workspace settings before creating invoices.");
      }

      const [client] = await tx
        .select()
        .from(clients)
        .where(eq(clients.id, parsed.data.clientId))
        .limit(1);

      if (!client) {
        throw new InvoiceActionError("The selected client no longer exists. Refresh and try again.");
      }

      if (client.isDemo) {
        throw new InvoiceActionError("Demo clients cannot be used for new invoices.");
      }

      const [existing] = parsed.data.id
        ? await tx
            .select()
            .from(invoices)
            .where(eq(invoices.id, parsed.data.id))
            .for("update")
            .limit(1)
        : [];

      if (parsed.data.id && !existing) {
        throw new InvoiceActionError("This invoice no longer exists. Refresh and try again.");
      }

      if (existing?.isDemo) {
        throw new InvoiceActionError("Demo invoices are read-only and cannot be edited.");
      }

      if (existing && existing.status !== "DRAFT") {
        throw new InvoiceActionError("Finalized invoices are locked and cannot be edited.");
      }

      const invoiceNumber =
        existing?.invoiceNumber ??
        `${settings.invoicePrefix}-${String(settings.nextInvoiceNumber).padStart(4, "0")}`;
      const currency = existing?.currency ?? settings.defaultCurrency;

      if (!isSupportedCurrency(currency)) {
        throw new InvoiceActionError(
          "The invoice currency must be a supported three-letter currency with two minor-unit digits.",
        );
      }

      if (!existing) {
        if (settings.nextInvoiceNumber >= 2_147_483_647) {
          throw new InvoiceActionError("The invoice sequence is exhausted. Update the next invoice number in settings.");
        }

        await tx
          .update(workspaceSettings)
          .set({ nextInvoiceNumber: settings.nextInvoiceNumber + 1 })
          .where(eq(workspaceSettings.id, 1));
      }

      const invoiceValues = {
        clientId: client.id,
        issueDate: parsed.data.issueDate,
        dueDate: parsed.data.dueDate,
        currency,
        poNumber: parsed.data.poNumber,
        notes: parsed.data.notes,
        subtotalCents: calculation.subtotalCents,
        taxCents: calculation.taxCents,
        discountCents: calculation.discountCents,
        totalCents: calculation.totalCents,
        updatedAt: new Date(),
        ...(shouldSend ? { status: "SENT" as const, publicToken: token } : {}),
      };

      let savedInvoice: typeof invoices.$inferSelect;

      if (existing) {
        const [updated] = await tx
          .update(invoices)
          .set(invoiceValues)
          .where(eq(invoices.id, existing.id))
          .returning();

        if (!updated) {
          throw new InvoiceActionError("Unable to update the draft invoice. Refresh and try again.");
        }

        savedInvoice = updated;
        await tx.delete(invoiceItems).where(eq(invoiceItems.invoiceId, existing.id));
      } else {
        const [created] = await tx
          .insert(invoices)
          .values({
            id,
            invoiceNumber,
            status: shouldSend ? "SENT" : "DRAFT",
            publicToken: token,
            ...invoiceValues,
          })
          .returning();

        if (!created) {
          throw new Error("Invoice insert returned no record.");
        }

        savedInvoice = created;
      }

      await tx.insert(invoiceItems).values(
        calculation.items.map((item, position) => ({
          invoiceId: savedInvoice.id,
          position,
          description: item.description,
          quantity: item.quantity,
          unitPriceCents: item.unitPriceCents,
          taxRateBps: item.taxRateBps,
        })),
      );

      if (!existing) {
        await tx.insert(activityLogs).values({
          invoiceId: savedInvoice.id,
          actor,
          eventType: "CREATED",
          metadataJson: { invoiceNumber, totalCents: calculation.totalCents },
        });
      }

      if (shouldSend) {
        await tx.insert(activityLogs).values({
          invoiceId: savedInvoice.id,
          actor,
          eventType: "SENT",
          metadataJson: { invoiceNumber, totalCents: calculation.totalCents },
        });
      }

      return {
        invoiceId: savedInvoice.id,
        invoiceNumber,
        currency,
        totalCents: calculation.totalCents,
        clientName: client.name,
        clientEmail: client.email,
        companyName: settings.companyName,
      };
    });
  } catch (error) {
    if (error instanceof InvoiceActionError) {
      return { status: "error", message: error.message };
    }

    console.error(
      "Invoice transaction failed.",
      error instanceof Error ? error.message : "Unknown database error.",
    );
    return { status: "error", message: "Unable to save the invoice. Try again." };
  }

  revalidatePath("/dashboard/invoices");
  revalidatePath(`/dashboard/invoices/${result.invoiceId}`);

  if (!shouldSend) {
    return {
      status: "success",
      message: `Draft ${result.invoiceNumber} saved.`,
      invoiceId: result.invoiceId,
    };
  }

  const emailResult = await deliverInvoiceEmail(result.invoiceId);

  return {
    ...emailResult,
    message:
      emailResult.status === "warning"
        ? emailResult.message
        : `Invoice ${result.invoiceNumber} finalized and emailed.`,
  };
}

export async function retryInvoiceEmailAction(
  _previousState: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const user = await requireDashboardAccess();

  if (user.publicMetadata.role === "viewer") {
    return { status: "error", message: "Your account has read-only access." };
  }

  const parsedId = invoiceIdSchema.safeParse(formData.get("invoiceId"));

  if (!parsedId.success) {
    return { status: "error", message: "The invoice ID is invalid. Refresh and try again." };
  }

  return deliverInvoiceEmail(parsedId.data);
}

export async function createCreditNoteAction(
  _previousState: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const user = await requireDashboardAccess();

  if (user.publicMetadata.role === "viewer") {
    return { status: "error", message: "Your account has read-only access." };
  }

  const parsed = creditNoteSchema.safeParse({
    invoiceId: formData.get("invoiceId"),
    amount: formData.get("amount"),
    reason: formData.get("reason"),
  });

  if (!parsed.success) {
    return { status: "error", message: firstIssue(parsed.error, "Check the credit note details.") };
  }

  const amountCents = parseCurrencyToCents(parsed.data.amount);

  if (amountCents === null || amountCents <= 0) {
    return { status: "error", message: "Enter a credit amount greater than zero with at most two decimals." };
  }

  let creditNoteId: string;

  try {
    creditNoteId = await db.transaction(async (tx) => {
      const [invoice] = await tx
        .select()
        .from(invoices)
        .where(eq(invoices.id, parsed.data.invoiceId))
        .for("update")
        .limit(1);

      if (!invoice) {
        throw new InvoiceActionError("This invoice no longer exists.");
      }

      if (invoice.status === "DRAFT" || invoice.status === "VOID") {
        throw new InvoiceActionError("Credit notes can only be issued for finalized invoices.");
      }

      const existingCredits = await tx
        .select({ amountCents: creditNotes.amountCents })
        .from(creditNotes)
        .where(eq(creditNotes.invoiceId, invoice.id));
      const creditedCents = existingCredits.reduce((sum, credit) => sum + credit.amountCents, 0);

      if (amountCents > invoice.totalCents - creditedCents) {
        throw new InvoiceActionError("The credit exceeds the remaining creditable invoice amount.");
      }

      const [created] = await tx
        .insert(creditNotes)
        .values({
          invoiceId: invoice.id,
          amountCents,
          reason: parsed.data.reason,
        })
        .returning({ id: creditNotes.id });

      if (!created) {
        throw new Error("Credit note insert returned no record.");
      }

      await tx.insert(activityLogs).values({
        invoiceId: invoice.id,
        actor: actorEmail(user),
        eventType: "CREDIT_NOTE_ISSUED",
        metadataJson: { amountCents, reason: parsed.data.reason },
      });

      return created.id;
    });
  } catch (error) {
    if (error instanceof InvoiceActionError) {
      return { status: "error", message: error.message };
    }

    console.error(
      "Credit note transaction failed.",
      error instanceof Error ? error.message : "Unknown database error.",
    );
    return { status: "error", message: "Unable to issue the credit note. Try again." };
  }

  revalidatePath(`/dashboard/invoices/${parsed.data.invoiceId}`);
  revalidatePath("/dashboard/invoices");
  return {
    status: "success",
    message: "Credit note issued and recorded in the invoice activity timeline.",
    invoiceId: creditNoteId,
  };
}

export async function sendInvoiceReminderAction(
  _previousState: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const user = await requireDashboardAccess();

  if (user.publicMetadata.role === "viewer") {
    return { status: "error", message: "Your account has read-only access." };
  }

  const parsedId = invoiceIdSchema.safeParse(formData.get("invoiceId"));

  if (!parsedId.success) {
    return { status: "error", message: "The invoice ID is invalid. Refresh and try again." };
  }

  try {
    const result = await sendManualInvoiceReminder(parsedId.data, actorEmail(user));
    revalidatePath(`/dashboard/invoices/${parsedId.data}`);
    revalidatePath("/dashboard/invoices");
    return {
      status: result.outcome === "sent" ? "success" : "warning",
      message: result.message,
      invoiceId: parsedId.data,
    };
  } catch (error) {
    if (error instanceof InvoiceReminderError) {
      return { status: "error", message: error.message };
    }

    console.error(
      "Manual payment reminder failed.",
      error instanceof Error ? error.message : "Unknown email or database error.",
    );
    revalidatePath(`/dashboard/invoices/${parsedId.data}`);
    return {
      status: "warning",
      message: "The payment reminder could not be delivered. Check email settings and try again.",
      invoiceId: parsedId.data,
    };
  }
}

export type BulkReminderResult = {
  status: "success" | "warning" | "error";
  message: string;
  sent: number;
  skipped: number;
  failed: number;
};

export async function sendBulkInvoiceRemindersAction(
  invoiceIds: string[],
): Promise<BulkReminderResult> {
  const user = await requireDashboardAccess();

  if (user.publicMetadata.role === "viewer") {
    return {
      status: "error",
      message: "Your account has read-only access.",
      sent: 0,
      skipped: 0,
      failed: 0,
    };
  }

  const parsedIds = z
    .array(invoiceIdSchema)
    .min(1, "Select at least one invoice.")
    .max(50, "Select up to 50 invoices at a time.")
    .safeParse(Array.from(new Set(invoiceIds)));

  if (!parsedIds.success) {
    return {
      status: "error",
      message: firstIssue(parsedIds.error, "Select between 1 and 50 invoices."),
      sent: 0,
      skipped: 0,
      failed: 0,
    };
  }

  const actor = actorEmail(user);
  let sent = 0;
  let skipped = 0;
  let failed = 0;
  let lastError: string | null = null;

  for (const invoiceId of parsedIds.data) {
    try {
      const result = await sendManualInvoiceReminder(invoiceId, actor);
      if (result.outcome === "sent") {
        sent += 1;
      } else {
        skipped += 1;
      }
    } catch (error) {
      failed += 1;
      lastError =
        error instanceof InvoiceReminderError
          ? error.message
          : "The reminder email could not be delivered.";
      if (!(error instanceof InvoiceReminderError)) {
        console.error(
          "Bulk payment reminder failed.",
          error instanceof Error ? error.message : "Unknown email or database error.",
        );
      }
    }
  }

  revalidatePath("/dashboard/invoices");
  revalidatePath("/dashboard");

  if (sent === 0 && failed > 0) {
    return {
      status: "error",
      message: lastError ?? "No reminders were sent.",
      sent,
      skipped,
      failed,
    };
  }

  const parts = [`${sent} reminder${sent === 1 ? "" : "s"} sent`];
  if (skipped > 0) parts.push(`${skipped} skipped`);
  if (failed > 0) parts.push(`${failed} failed`);

  return {
    status: failed > 0 ? "warning" : "success",
    message: `${parts.join(", ")}.`,
    sent,
    skipped,
    failed,
  };
}

export async function voidInvoiceAction(
  _previousState: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const user = await requireDashboardAccess();

  if (user.publicMetadata.role === "viewer") {
    return { status: "error", message: "Your account has read-only access." };
  }

  const parsed = voidInvoiceSchema.safeParse({
    invoiceId: formData.get("invoiceId"),
    reason: formData.get("reason"),
  });

  if (!parsed.success) {
    return { status: "error", message: firstIssue(parsed.error, "Check the void reason.") };
  }

  try {
    await db.transaction(async (tx) => {
      const [invoice] = await tx
        .select()
        .from(invoices)
        .where(eq(invoices.id, parsed.data.invoiceId))
        .for("update")
        .limit(1);

      if (!invoice) {
        throw new InvoiceActionError("This invoice no longer exists.");
      }

      if (invoice.isDemo) {
        throw new InvoiceActionError("Sample invoices are read-only and cannot be voided.");
      }

      if (invoice.status === "VOID") {
        throw new InvoiceActionError("This invoice has already been voided.");
      }

      if (invoice.status === "PAID") {
        throw new InvoiceActionError(
          "Paid invoices cannot be voided. Issue a credit note to adjust a paid invoice.",
        );
      }

      const creditRows = await tx
        .select({ amountCents: creditNotes.amountCents })
        .from(creditNotes)
        .where(eq(creditNotes.invoiceId, invoice.id));
      const creditTotalCents = creditRows.reduce(
        (total, credit) => total + BigInt(credit.amountCents),
        BigInt(0),
      );
      const remainingCents = Math.max(
        0,
        invoice.totalCents - invoice.amountPaidCents - Number(creditTotalCents),
      );

      await tx
        .update(invoices)
        .set({
          status: "VOID",
          voidReason: parsed.data.reason,
          updatedAt: new Date(),
        })
        .where(eq(invoices.id, invoice.id));

      await tx.insert(activityLogs).values({
        invoiceId: invoice.id,
        actor: actorEmail(user),
        eventType: "VOIDED",
        metadataJson: {
          invoiceNumber: invoice.invoiceNumber,
          reason: parsed.data.reason,
          previousStatus: invoice.status,
          remainingBalanceCents: remainingCents,
        },
      });
    });
  } catch (error) {
    if (error instanceof InvoiceActionError) {
      return { status: "error", message: error.message };
    }

    console.error(
      "Void invoice transaction failed.",
      error instanceof Error ? error.message : "Unknown database error.",
    );
    return { status: "error", message: "Unable to void the invoice. Try again." };
  }

  revalidatePath(`/dashboard/invoices/${parsed.data.invoiceId}`);
  revalidatePath("/dashboard/invoices");
  revalidatePath("/dashboard");
  return {
    status: "success",
    message: "Invoice voided. Payment records and history were preserved.",
    invoiceId: parsed.data.invoiceId,
  };
}
