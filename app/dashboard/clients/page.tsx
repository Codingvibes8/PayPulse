import { and, asc, eq, ilike, or } from "drizzle-orm";
import { db } from "@/db";
import { clients, paymentTermsEnum } from "@/db/schema";
import { ClientDirectory } from "./client-directory";

type ClientsPageProps = {
  searchParams: Promise<{
    q?: string | string[];
    terms?: string | string[];
  }>;
};

export default async function ClientsPage({ searchParams }: ClientsPageProps) {
  const params = await searchParams;
  const rawQuery = Array.isArray(params.q) ? params.q[0] : params.q;
  const rawPaymentTerm = Array.isArray(params.terms) ? params.terms[0] : params.terms;
  const query = (rawQuery ?? "").trim().slice(0, 100);
  const paymentTerm = paymentTermsEnum.enumValues.find((term) => term === rawPaymentTerm);
  const searchPattern = `%${query.replace(/[\\%_]/g, "\\$&")}%`;

  const results = await db
    .select()
    .from(clients)
    .where(
      and(
        query
          ? or(
              ilike(clients.name, searchPattern),
              ilike(clients.email, searchPattern),
              ilike(clients.contactName, searchPattern),
            )
          : undefined,
        paymentTerm ? eq(clients.paymentTerms, paymentTerm) : undefined,
      ),
    )
    .orderBy(asc(clients.name));

  return (
    <main className="min-h-screen bg-background text-foreground">
      <ClientDirectory clients={results} query={query} paymentTerm={paymentTerm} />
    </main>
  );
}
