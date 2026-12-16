import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { SignIn } from "@clerk/nextjs";
import { ShieldCheck, Zap } from "lucide-react";

export const metadata: Metadata = {
  title: "Sign in — PayPulse",
};

const appearance = {
  elements: {
    rootBox: "w-full min-w-0",
    cardBox: "w-full min-w-0 shadow-none",
    card: "w-full min-w-0 border-0 bg-transparent p-0 shadow-none",
    headerTitle: "font-headline text-headline-lg text-on-surface",
    headerSubtitle: "font-body text-body-md text-on-surface-muted",
    main: "gap-lg",
    form: "gap-md",
    formFields: "gap-md",
    socialButtonsBlockButton:
      "h-11 rounded border border-border bg-surface font-label text-label-lg text-on-surface transition-colors hover:bg-surface-secondary",
    socialButtonsBlockButtonText: "font-label text-label-lg text-on-surface",
    dividerLine: "bg-border",
    dividerText: "font-body text-body-sm text-on-surface-muted",
    formFieldLabel: "font-label text-label-md text-on-surface",
    formFieldInput:
      "h-11 rounded border border-border bg-surface px-md font-body text-body-md text-on-surface outline-none focus:border-primary focus:ring-2 focus:ring-primary/20",
    formButtonPrimary:
      "h-11 rounded bg-primary font-label text-label-lg text-on-primary shadow-none transition-colors hover:bg-primary-hover",
    formButtonReset: "font-label text-label-md text-primary",
    footer: "bg-transparent",
    footerAction: "bg-transparent",
    footerActionText: "font-body text-body-sm text-on-surface-muted",
    footerActionLink: "font-label text-label-sm text-primary hover:text-primary-hover",
    identityPreview: "rounded border border-border bg-surface-secondary",
    identityPreviewText: "font-body text-body-md text-on-surface",
    identityPreviewEditButton: "text-primary",
    formFieldErrorText: "font-body text-body-sm text-danger",
    alert: "rounded border border-danger/20 bg-danger-tint",
    alertText: "font-body text-body-sm text-on-danger-tint",
    otpCodeFieldInput: "rounded border border-border bg-surface text-on-surface",
  },
};

export default function SignInPage() {
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center bg-background px-4 py-10 sm:px-6 sm:py-12">
      <div className="w-full min-w-0 max-w-md">
        <div className="mb-2xl flex items-center justify-center gap-md">
          <span className="flex size-9 items-center justify-center rounded bg-primary text-on-primary">
            <Zap aria-hidden="true" className="size-4" />
          </span>
          <span className="font-headline text-headline-sm tracking-tight text-on-surface">
            PayPulse
          </span>
        </div>

        <section className="min-w-0 rounded-lg border border-border bg-surface p-xl sm:p-3xl">
          <div className="mb-2xl">
            <h1 className="font-headline text-headline-lg text-on-surface">
              Sign in to your workspace
            </h1>
            <p className="mt-xs font-body text-body-md text-on-surface-muted">
              Enter your authorized administrator email to access your receivables.
            </p>
          </div>

          <Suspense
            fallback={
              <div className="space-y-md">
                <div className="h-11 animate-pulse rounded bg-surface-secondary" />
                <div className="h-11 animate-pulse rounded bg-surface-secondary" />
                <div className="h-11 animate-pulse rounded bg-surface-secondary" />
              </div>
            }
          >
            <SignIn appearance={appearance} />
          </Suspense>

          <div className="mt-2xl flex items-start gap-md border-t border-border pt-xl">
            <ShieldCheck
              aria-hidden="true"
              className="mt-xs size-4 shrink-0 text-on-surface-muted"
            />
            <p className="font-body text-body-sm text-on-surface-muted">
              Protected by Clerk passkey &amp; allowlist verification. Sessions are
              encrypted and scoped to authorized finance administrators.
            </p>
          </div>
        </section>

        <p className="mt-lg text-center font-body text-body-sm text-on-surface-muted">
          Need an account?{" "}
          <Link
            href="/sign-up"
            className="font-label text-label-sm text-primary transition-colors hover:text-primary-hover"
          >
            Request access
          </Link>
        </p>
      </div>
    </main>
  );
}
