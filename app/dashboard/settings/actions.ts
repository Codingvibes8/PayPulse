"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db } from "@/db";
import { workspaceSettings } from "@/db/schema";
import type { ActionState } from "@/lib/action-state";
import { canManageDashboard } from "@/lib/auth";
import { isSupportedCurrency } from "@/lib/invoice-calculations";

const optionalText = (maxLength: number) =>
  z.preprocess(
    (value) => (typeof value === "string" && value.trim() === "" ? null : value),
    z.string().trim().max(maxLength).nullable(),
  );

const logoUrlSchema = z.preprocess(
  (value) => (typeof value === "string" && value.trim() === "" ? null : value),
  z
    .string()
    .url("Enter a valid logo URL.")
    .max(2048)
    .refine((value) => value.toLowerCase().startsWith("https://"), "Logo URLs must use HTTPS.")
    .nullable(),
);

const workspaceSettingsFormSchema = z.object({
  companyName: z.string().trim().min(1, "Enter your company name.").max(160),
  logoUrl: logoUrlSchema,
  address: optionalText(2000),
  taxId: optionalText(100),
  defaultCurrency: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^[A-Z]{3}$/, "Enter a three-letter currency code, such as USD.")
    .refine(
      isSupportedCurrency,
      "Use a supported currency with two minor-unit digits, such as USD, EUR, or CAD.",
    ),
  invoicePrefix: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^[A-Z0-9][A-Z0-9-]{0,9}$/, "Use 1–10 letters, numbers, or hyphens for the invoice prefix."),
  nextInvoiceNumber: z.coerce
    .number()
    .int("Invoice number must be a whole number.")
    .min(1, "Invoice number must be at least 1.")
    .max(2_147_483_647, "Invoice number is too large."),
});

export async function saveWorkspaceSettingsAction(
  _previousState: ActionState,
  formData: FormData,
): Promise<ActionState> {
  if (!(await canManageDashboard())) {
    return { status: "error", message: "Your account has read-only access." };
  }

  const parsed = workspaceSettingsFormSchema.safeParse({
    companyName: formData.get("companyName"),
    logoUrl: formData.get("logoUrl"),
    address: formData.get("address"),
    taxId: formData.get("taxId"),
    defaultCurrency: formData.get("defaultCurrency"),
    invoicePrefix: formData.get("invoicePrefix"),
    nextInvoiceNumber: formData.get("nextInvoiceNumber"),
  });

  if (!parsed.success) {
    return {
      status: "error",
      message: parsed.error.issues[0]?.message ?? "Check your workspace settings.",
    };
  }

  const values = parsed.data;

  try {
    await db
      .insert(workspaceSettings)
      .values({ id: 1, ...values })
      .onConflictDoUpdate({
        target: workspaceSettings.id,
        set: values,
      });
  } catch (error) {
    console.error(
      "Failed to save workspace settings.",
      error instanceof Error ? error.message : "Unknown database error.",
    );
    return { status: "error", message: "Unable to save settings. Try again." };
  }

  revalidatePath("/dashboard/settings");
  revalidatePath("/dashboard");
  return { status: "success", message: "Workspace settings saved." };
}
