import { config as loadEnv } from "dotenv";
import { neonConfig, Pool } from "@neondatabase/serverless";
import { drizzle } from "drizzle-orm/neon-serverless";
import ws from "ws";
import * as schema from "@/db/schema";
import { seedDemoData } from "@/db/seed-demo-data";

loadEnv({ path: ".env.local" });
loadEnv();

const databaseUrl = process.env.DATABASE_URL;

if (!databaseUrl) {
  throw new Error("DATABASE_URL is required to seed demo data.");
}

neonConfig.webSocketConstructor = ws;

const pool = new Pool({
  connectionString: databaseUrl,
  max: 1,
  idleTimeoutMillis: 10_000,
  connectionTimeoutMillis: 10_000,
});
const database = drizzle({ client: pool, schema });

try {
  await seedDemoData(database);
  console.log("Demo clients, invoices, payments, credits, and activity history were reset.");
} finally {
  await pool.end();
}
