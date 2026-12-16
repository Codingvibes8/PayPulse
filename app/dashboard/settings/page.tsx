import { db } from "@/db";
import { workspaceSettings } from "@/db/schema";
import { DemoDataSeeder } from "./demo-data-seeder";
import { SettingsForm } from "./settings-form";

export default async function SettingsPage() {
  const [workspace] = await db.select().from(workspaceSettings).limit(1);
  const stripeSecretKey = process.env.STRIPE_SECRET_KEY ?? "";

  return (
    <SettingsForm
      settings={workspace}
      emailConfigured={Boolean(process.env.RESEND_API_KEY)}
      stripeConfigured={Boolean(stripeSecretKey)}
      stripeLiveMode={stripeSecretKey.startsWith("sk_live_")}
    >
      <DemoDataSeeder />
    </SettingsForm>
  );
}
