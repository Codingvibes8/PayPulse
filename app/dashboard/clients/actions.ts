"use server";

import { randomUUID } from "node:crypto";
import { and, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db } from "@/db";
import { clients, invoices } from "@/db/schema";
import type { ActionState } from "@/lib/action-state";
import { canManageDashboard } from "@/lib/auth";
import { syncStripeCustomer } from "@/lib/stripe";

const optionalText = (maxLength: number) =>
  z.preprocess(
    (value) => (typeof value === "string" && value.trim() === "" ? null : value),
    z.string().trim().max(maxLength).nullable(),
  );

const clientFormSchema = z.object({
  id: z.union([z.literal(""), z.string().uuid()]),
  name: z.string().trim().min(1, "Enter a client name.").max(160),
  contactName: optionalText(160),
  email: z.string().trim().email("Enter a valid email address.").max(254).transform((value) => value.toLowerCase()),
  billingAddress: optionalText(2000),
  taxId: optionalText(100),
  paymentTerms: z.enum(["NET_7", "NET_15", "NET_30"]),
});

const clientIdSchema = z.string().uuid();

class DemoClientError extends Error {}

function readClientForm(formData: FormData) {
  return clientFormSchema.safeParse({
    id: formData.get("id"),
    name: formData.get("name"),
    contactName: formData.get("contactName"),
    email: formData.get("email"),
    billingAddress: formData.get("billingAddress"),
    taxId: formData.get("taxId"),
    paymentTerms: formData.get("paymentTerms"),
  });
}

async function saveClientRecord(id: string, values: z.output<typeof clientFormSchema>) {
  const fields = {
    name: values.name,
    contactName: values.contactName,
    email: values.email,
    billingAddress: values.billingAddress,
    taxId: values.taxId,
    paymentTerms: values.paymentTerms,
    stripeSyncStatus: "PENDING" as const,
  };

  if (values.id) {
    const [existing] = await db
      .select({ id: clients.id, isDemo: clients.isDemo })
      .from(clients)
      .where(eq(clients.id, id))
      .limit(1);

    if (!existing) {
      return null;
    }

    if (existing.isDemo) {
      throw new DemoClientError("Demo clients are read-only and cannot be changed.");
    }

    const [updated] = await db
      .update(clients)
      .set(fields)
      .where(and(eq(clients.id, id), eq(clients.isDemo, false)))
      .returning();
    return updated ?? null;
  }

  const [created] = await db.insert(clients).values({ id, ...fields }).returning();
  return created ?? null;
}

async function syncAndPersistStripeId(client: typeof clients.$inferSelect) {
  const stripeCustomerId = await syncStripeCustomer(client);
  const [updated] = await db
    .update(clients)
    .set({ stripeCustomerId, stripeSyncStatus: "SYNCED" })
    .where(and(eq(clients.id, client.id), eq(clients.isDemo, false)))
    .returning({ id: clients.id });

  if (!updated) {
    throw new Error("Client record disappeared before Stripe synchronization could be saved.");
  }
}

export async function saveClientAction(
  _previousState: ActionState,
  formData: FormData,
): Promise<ActionState> {
  if (!(await canManageDashboard())) {
    return { status: "error", message: "Your account has read-only access." };
  }

  const parsed = readClientForm(formData);

  if (!parsed.success) {
    return { status: "error", message: parsed.error.issues[0]?.message ?? "Check the client details." };
  }

  const id = parsed.data.id || randomUUID();
  let client: typeof clients.$inferSelect | null;

  try {
    client = await saveClientRecord(id, parsed.data);
  } catch (error) {
    if (error instanceof DemoClientError) {
      return { status: "error", message: error.message };
    }

    console.error("Failed to save client in PayPulse.", error instanceof Error ? error.message : "Unknown database error.");
    return { status: "error", message: "Unable to save the client. Try again." };
  }

  if (!client) {
    return { status: "error", message: "This client no longer exists. Refresh and try again." };
  }

  try {
    await syncAndPersistStripeId(client);
  } catch (error) {
    console.error(
      "Stripe customer synchronization failed.",
      error instanceof Error ? error.message : "Unknown Stripe synchronization error.",
    );
    revalidatePath("/dashboard/clients");
    return {
      status: "warning",
      message: "Client saved in PayPulse, but Stripe sync failed. Edit and save again to retry.",
    };
  }

  revalidatePath("/dashboard/clients");
  return { status: "success", message: "Client saved and synced with Stripe." };
}

export async function deleteClientAction(
  _previousState: ActionState,
  formData: FormData,
): Promise<ActionState> {
  if (!(await canManageDashboard())) {
    return { status: "error", message: "Your account has read-only access." };
  }

  const parsedId = clientIdSchema.safeParse(formData.get("id"));

  if (!parsedId.success) {
    return { status: "error", message: "The client ID is invalid. Refresh and try again." };
  }

  let client: { isDemo: boolean } | undefined;

  try {
    [client] = await db
      .select({ isDemo: clients.isDemo })
      .from(clients)
      .where(eq(clients.id, parsedId.data))
      .limit(1);
  } catch (error) {
    console.error(
      "Failed to verify client demo status before deletion.",
      error instanceof Error ? error.message : "Unknown database error.",
    );
    return { status: "error", message: "Unable to verify this client. Try again." };
  }

  if (!client) {
    return { status: "error", message: "This client no longer exists." };
  }

  if (client.isDemo) {
    return { status: "error", message: "Demo clients are read-only and cannot be deleted." };
  }

  let linkedInvoice: { id: string } | undefined;

  try {
    [linkedInvoice] = await db
      .select({ id: invoices.id })
      .from(invoices)
      .where(eq(invoices.clientId, parsedId.data))
      .limit(1);
  } catch (error) {
    console.error(
      "Failed to verify client invoice history before deletion.",
      error instanceof Error ? error.message : "Unknown database error.",
    );
    return { status: "error", message: "Unable to verify invoice history. Try again." };
  }

  if (linkedInvoice) {
    return {
      status: "error",
      message: "This client has invoices and cannot be deleted. Keep it to preserve invoice history.",
    };
  }

  try {
    const [deleted] = await db
      .delete(clients)
      .where(and(eq(clients.id, parsedId.data), eq(clients.isDemo, false)))
      .returning({ id: clients.id });

    if (!deleted) {
      return { status: "error", message: "This client no longer exists." };
    }
  } catch (error) {
    console.error("Failed to delete client.", error instanceof Error ? error.message : "Unknown database error.");
    return {
      status: "error",
      message: "Unable to delete the client. It may have invoices; refresh and try again.",
    };
  }

  revalidatePath("/dashboard/clients");
  return { status: "success", message: "Client removed from PayPulse. Its Stripe customer was retained." };
}
