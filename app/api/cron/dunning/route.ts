import { createHash, timingSafeEqual } from "node:crypto";
import { and, eq, inArray, lt } from "drizzle-orm";
import { connection } from "next/server";
import { db } from "@/db";
import { activityLogs, clients, creditNotes, invoices, workspaceSettings } from "@/db/schema";
import {
  calculateBalanceDueCents,
  DUNNING_REMINDER_WINDOWS,
  getDunningReminderWindow,
} from "@/lib/ar-calculations";
import { sendDunningEmail } from "@/lib/invoice-email";
import { addUtcDays, utcDateString } from "@/lib/utc-date";

function isAuthorized(request: Request, secret: string): boolean {
  const authorization = request.headers.get("authorization") ?? "";
  const supplied = authorization.startsWith("Bearer ") ? authorization.slice(7) : "";

  if (!supplied) {
    return false;
  }

  const expectedDigest = createHash("sha256").update(secret).digest();
  const suppliedDigest = createHash("sha256").update(supplied).digest();
  return timingSafeEqual(expectedDigest, suppliedDigest);
}

export async function GET(request: Request) {
  await connection();
  const secret = process.env.CRON_SECRET;

  if (!secret) {
    console.error("CRON_SECRET is not configured for the dunning route.");
    return Response.json({ error: "Cron endpoint is not configured." }, { status: 500 });
  }

  if (!isAuthorized(request, secret)) {
    return Response.json({ error: "Unauthorized." }, { status: 401 });
  }

  const today = utcDateString(new Date());
  const dueDates = DUNNING_REMINDER_WINDOWS.map((window) =>
    addUtcDays(today, window.dueDateOffset),
  );

  try {
    await db.transaction(async (tx) => {
      const pastDueRows = await tx
        .select({
          id: invoices.id,
          totalCents: invoices.totalCents,
          amountPaidCents: invoices.amountPaidCents,
        })
        .from(invoices)
        .where(
          and(
            inArray(invoices.status, ["SENT", "PARTIAL"]),
            lt(invoices.dueDate, today),
            eq(invoices.isDemo, false),
          ),
        )
        .for("update");

      if (pastDueRows.length === 0) {
        return;
      }

      const credits = await tx
        .select({ invoiceId: creditNotes.invoiceId, amountCents: creditNotes.amountCents })
        .from(creditNotes)
        .where(inArray(creditNotes.invoiceId, pastDueRows.map((row) => row.id)));
      const creditsByInvoice = new Map<string, bigint>();

      for (const credit of credits) {
        creditsByInvoice.set(
          credit.invoiceId,
          (creditsByInvoice.get(credit.invoiceId) ?? BigInt(0)) + BigInt(credit.amountCents),
        );
      }

      const overdueInvoiceIds = pastDueRows
        .filter(
          (invoice) =>
            calculateBalanceDueCents(
              invoice.totalCents,
              invoice.amountPaidCents,
              creditsByInvoice.get(invoice.id) ?? BigInt(0),
            ) > BigInt(0),
        )
        .map((invoice) => invoice.id);

      if (overdueInvoiceIds.length > 0) {
        await tx
          .update(invoices)
          .set({ status: "OVERDUE", updatedAt: new Date() })
          .where(inArray(invoices.id, overdueInvoiceIds));
      }
    });

    const candidates = await db
      .select({ invoiceId: invoices.id, dueDate: invoices.dueDate })
      .from(invoices)
      .where(
        and(
          inArray(invoices.status, ["SENT", "OVERDUE"]),
          inArray(invoices.dueDate, dueDates),
          eq(invoices.isDemo, false),
        ),
      );

    let sent = 0;
    let skipped = 0;
    const failures: string[] = [];

    for (const candidate of candidates) {
      const reminder = getDunningReminderWindow(today, candidate.dueDate);

      if (!reminder) {
        continue;
      }

      try {
        const outcome = await db.transaction(async (tx) => {
          const [invoice] = await tx
            .select()
            .from(invoices)
            .where(eq(invoices.id, candidate.invoiceId))
            .for("update")
            .limit(1);

          if (
            !invoice ||
            invoice.isDemo ||
            (invoice.status !== "SENT" && invoice.status !== "OVERDUE") ||
            invoice.dueDate !== candidate.dueDate
          ) {
            return "skipped" as const;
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
                log.metadata.reminderWindow === reminder.key &&
                log.metadata.dueDate === invoice.dueDate,
            )
          ) {
            return "skipped" as const;
          }

          const [client] = await tx
            .select()
            .from(clients)
            .where(eq(clients.id, invoice.clientId))
            .limit(1);
          const [workspace] = await tx
            .select({ companyName: workspaceSettings.companyName })
            .from(workspaceSettings)
            .where(eq(workspaceSettings.id, 1))
            .limit(1);

          if (!client || !workspace || !invoice.publicToken) {
            throw new Error(`Invoice ${invoice.id} is missing email or public-payment details.`);
          }

          const creditRows = await tx
            .select({ amountCents: creditNotes.amountCents })
            .from(creditNotes)
            .where(eq(creditNotes.invoiceId, invoice.id));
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
            return "skipped" as const;
          }

          if (balanceDueCents > BigInt(Number.MAX_SAFE_INTEGER)) {
            throw new Error(`Invoice ${invoice.id} has a balance outside the supported range.`);
          }

          await sendDunningEmail({
            invoiceId: invoice.id,
            invoiceNumber: invoice.invoiceNumber,
            dueDate: invoice.dueDate,
            reminderWindow: reminder.key,
            reminderLabel: reminder.label,
            currency: invoice.currency,
            balanceDueCents: Number(balanceDueCents),
            clientName: client.name,
            clientEmail: client.email,
            companyName: workspace.companyName,
            publicToken: invoice.publicToken,
          });

          await tx.insert(activityLogs).values({
            invoiceId: invoice.id,
            actor: "system",
            eventType: "DUNNING_SENT",
            metadataJson: {
              reminderWindow: reminder.key,
              reminderDate: today,
              dueDate: invoice.dueDate,
              balanceDueCents: balanceDueCents.toString(),
            },
          });

          return "sent" as const;
        });

        if (outcome === "sent") {
          sent += 1;
        } else {
          skipped += 1;
        }
      } catch (error) {
        console.error(
          `Dunning reminder failed for invoice ${candidate.invoiceId}.`,
          error instanceof Error ? error.message : "Unknown email or database error.",
        );
        failures.push(candidate.invoiceId);
      }
    }

    return Response.json(
      { processed: candidates.length, sent, skipped, failed: failures.length },
      { status: failures.length > 0 ? 500 : 200 },
    );
  } catch (error) {
    console.error(
      "Dunning cron failed.",
      error instanceof Error ? error.message : "Unknown database error.",
    );
    return Response.json({ error: "Unable to process dunning reminders." }, { status: 500 });
  }
}
