import "server-only";

import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { activityLogs, clients, creditNotes, invoices, workspaceSettings } from "@/db/schema";
import { calculateBalanceDueCents } from "@/lib/ar-calculations";
import { sendDunningEmail } from "@/lib/invoice-email";
import { utcDateString } from "@/lib/utc-date";

export class InvoiceReminderError extends Error {}

export type ManualReminderResult = {
  outcome: "sent" | "skipped";
  message: string;
};

const DAY_MS = 86_400_000;

function daysBetweenUtcDates(fromDate: string, toDate: string): number {
  const from = Date.parse(`${fromDate}T00:00:00.000Z`);
  const to = Date.parse(`${toDate}T00:00:00.000Z`);
  return Math.round((to - from) / DAY_MS);
}

function reminderLabelFor(today: string, dueDate: string): string {
  const daysUntilDue = daysBetweenUtcDates(today, dueDate);

  if (daysUntilDue === 0) return "is due today";
  if (daysUntilDue > 0) {
    return `is due in ${daysUntilDue} day${daysUntilDue === 1 ? "" : "s"}`;
  }
  const daysOverdue = Math.abs(daysUntilDue);
  return `is ${daysOverdue} day${daysOverdue === 1 ? "" : "s"} overdue`;
}

export async function sendManualInvoiceReminder(
  invoiceId: string,
  actor: string,
): Promise<ManualReminderResult> {
  const today = utcDateString(new Date());
  const reminderWindow = `manual-${today}`;

  return db.transaction(async (tx) => {
    const [invoice] = await tx
      .select()
      .from(invoices)
      .where(eq(invoices.id, invoiceId))
      .for("update")
      .limit(1);

    if (!invoice) {
      throw new InvoiceReminderError("This invoice no longer exists.");
    }

    if (invoice.isDemo) {
      throw new InvoiceReminderError(
        "Sample invoices are read-only and cannot send reminders.",
      );
    }

    if (invoice.status !== "SENT" && invoice.status !== "PARTIAL" && invoice.status !== "OVERDUE") {
      throw new InvoiceReminderError("Only open invoices can receive payment reminders.");
    }

    const [client, workspace, creditRows] = await Promise.all([
      tx.select().from(clients).where(eq(clients.id, invoice.clientId)).limit(1),
      tx
        .select({ companyName: workspaceSettings.companyName })
        .from(workspaceSettings)
        .where(eq(workspaceSettings.id, 1))
        .limit(1),
      tx
        .select({ amountCents: creditNotes.amountCents })
        .from(creditNotes)
        .where(eq(creditNotes.invoiceId, invoice.id)),
    ]);

    const clientRecord = client[0];
    const workspaceRecord = workspace[0];

    if (!clientRecord || !workspaceRecord || !invoice.publicToken) {
      throw new InvoiceReminderError(
        "This invoice is missing email or payment-link details and cannot send reminders.",
      );
    }

    const creditTotalCents = creditRows.reduce(
      (total, credit) => total + BigInt(credit.amountCents),
      BigInt(0),
    );
    const balanceDueCents = calculateBalanceDueCents(
      invoice.totalCents,
      invoice.amountPaidCents,
      creditTotalCents,
    );

    if (balanceDueCents <= BigInt(0)) {
      throw new InvoiceReminderError("This invoice has no outstanding balance to remind about.");
    }

    if (balanceDueCents > BigInt(Number.MAX_SAFE_INTEGER)) {
      throw new InvoiceReminderError("This invoice balance is outside the supported range.");
    }

    const existingLogs = await tx
      .select({ metadata: activityLogs.metadataJson })
      .from(activityLogs)
      .where(
        and(
          eq(activityLogs.invoiceId, invoice.id),
          eq(activityLogs.eventType, "DUNNING_SENT"),
        ),
      );

    if (
      existingLogs.some(
        (log) =>
          log.metadata.reminderWindow === reminderWindow ||
          (log.metadata.reminderDate === today && log.metadata.manual === true),
      )
    ) {
      return {
        outcome: "skipped" as const,
        message: "A reminder was already sent for this invoice today.",
      };
    }

    await sendDunningEmail({
      invoiceId: invoice.id,
      invoiceNumber: invoice.invoiceNumber,
      dueDate: invoice.dueDate,
      reminderWindow,
      reminderLabel: reminderLabelFor(today, invoice.dueDate),
      currency: invoice.currency,
      balanceDueCents: Number(balanceDueCents),
      clientName: clientRecord.name,
      clientEmail: clientRecord.email,
      companyName: workspaceRecord.companyName,
      publicToken: invoice.publicToken,
    });

    await tx.insert(activityLogs).values({
      invoiceId: invoice.id,
      actor,
      eventType: "DUNNING_SENT",
      metadataJson: {
        reminderWindow,
        reminderDate: today,
        dueDate: invoice.dueDate,
        balanceDueCents: balanceDueCents.toString(),
        manual: true,
      },
    });

    return {
      outcome: "sent" as const,
      message: `Payment reminder sent for ${invoice.invoiceNumber}.`,
    };
  });
}
