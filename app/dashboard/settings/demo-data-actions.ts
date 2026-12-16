"use server";

import { revalidatePath } from "next/cache";
import { db } from "@/db";
import { seedDemoData } from "@/db/seed-demo-data";
import type { ActionState } from "@/lib/action-state";
import { canManageDashboard } from "@/lib/auth";

export async function resetDemoDataAction(
  _previousState: ActionState,
  formData: FormData,
): Promise<ActionState> {
  if (!(await canManageDashboard())) {
    return { status: "error", message: "Your account has read-only access." };
  }

  if (formData.get("confirm") !== "yes") {
    return { status: "error", message: "Confirm the demo data reset before continuing." };
  }

  try {
    await seedDemoData(db);
  } catch (error) {
    console.error(
      "Failed to reset PayPulse demo data.",
      error instanceof Error ? error.message : "Unknown demo seed error.",
    );
    return {
      status: "error",
      message: error instanceof Error ? error.message : "Unable to reset demo data.",
    };
  }

  revalidatePath("/dashboard");
  revalidatePath("/dashboard/invoices");
  revalidatePath("/dashboard/clients");
  revalidatePath("/dashboard/settings");
  return { status: "success", message: "Demo data was reset and populated successfully." };
}
