import type { Metadata } from "next";
import { Suspense } from "react";
import { currentUser } from "@clerk/nextjs/server";
import { Info, Lock } from "lucide-react";
import { SignOutButton } from "@/components/sign-out-button";

export const metadata: Metadata = {
  title: "Access restricted — PayPulse",
};

async function RestrictedMessage() {
  let email: string | null = null;
  try {
    const user = await currentUser();
    email = user?.primaryEmailAddress?.emailAddress ?? null;
  } catch {
    email = null;
  }

  return (
    <p className="mb-xl font-body text-body-md text-on-surface-muted">
      {email ? (
        <>
          You are signed in as{" "}
          <span className="break-all font-mono text-mono-sm text-on-surface">{email}</span>, which
          is not on the authorized administrator allowlist for this workspace.
        </>
      ) : (
        <>Your account is not on the authorized administrator allowlist for this workspace.</>
      )}
    </p>
  );
}

export default function AccessRestrictedPage() {
  return (
    <main className="flex min-h-dvh items-center justify-center bg-background px-4 py-10 sm:px-6 sm:py-12">
      <section className="w-full min-w-0 max-w-md rounded-lg border border-border bg-surface p-xl sm:p-3xl">
        <div className="mb-xl flex size-11 items-center justify-center rounded border border-danger/20 bg-danger-tint text-danger">
          <Lock aria-hidden="true" className="size-5" />
        </div>

        <h1 className="mb-sm font-headline text-headline-lg text-on-surface">
          Access restricted
        </h1>
        <Suspense
          fallback={
            <p className="mb-xl font-body text-body-md text-on-surface-muted">
              Checking your account against the workspace allowlist...
            </p>
          }
        >
          <RestrictedMessage />
        </Suspense>

        <div className="mb-2xl flex items-start gap-md rounded border border-border bg-surface-secondary p-lg">
          <Info
            aria-hidden="true"
            className="mt-0.5 size-4 shrink-0 text-on-surface-secondary"
          />
          <p className="font-body text-body-sm text-on-surface-secondary">
            No financial records, client ledgers, or invoice data are exposed. Contact your
            workspace owner to request allowlist access.
          </p>
        </div>

        <SignOutButton className="h-11 w-full" />
      </section>
    </main>
  );
}
