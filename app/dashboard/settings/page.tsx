import { db } from "@/db";
import { workspaceSettings } from "@/db/schema";
import { DemoDataSeeder } from "./demo-data-seeder";
import { SettingsForm } from "./settings-form";

export default async function SettingsPage() {
  const [workspace] = await db.select().from(workspaceSettings).limit(1);

  return (
    <main className="min-h-screen bg-background px-6 py-10 text-foreground sm:px-10">
      <div className="mx-auto w-full max-w-4xl">
        <p className="font-mono text-xs uppercase tracking-[0.18em] text-muted-foreground">
          Workspace
        </p>
        <h1 className="mt-3 font-display text-3xl font-semibold tracking-tight">
          {workspace ? "Settings" : "Set up your workspace"}
        </h1>
        <p className="mt-2 max-w-2xl text-sm leading-6 text-muted-foreground">
          {workspace
            ? "Manage the business details and invoice defaults used throughout PayPulse."
            : "Add your business details and invoice defaults to get PayPulse ready for your first client."}
        </p>
        {!workspace ? (
          <div className="mt-6 rounded-md border border-outline-variant bg-surface-container-low px-4 py-3 text-sm text-on-surface-variant">
            Workspace setup is not complete. Save these settings to start creating invoices.
          </div>
        ) : null}
        <div className="mt-8">
          <SettingsForm settings={workspace} />
        </div>
        <div className="mt-6">
          <DemoDataSeeder />
        </div>
      </div>
    </main>
  );
}
