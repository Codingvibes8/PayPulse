import type { Metadata } from "next";
import { ClerkProvider } from "@clerk/nextjs";
import { Outfit, Space_Mono, Work_Sans } from "next/font/google";
import "./globals.css";

const outfit = Outfit({
  variable: "--font-outfit-local",
  subsets: ["latin"],
});

const workSans = Work_Sans({
  variable: "--font-work-sans-local",
  subsets: ["latin"],
});

const spaceMono = Space_Mono({
  variable: "--font-space-mono-local",
  subsets: ["latin"],
  weight: ["400", "700"],
});

export const metadata: Metadata = {
  title: "PayPulse",
  description: "Invoicing and accounts receivable for growing businesses.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <ClerkProvider>
      <html
        lang="en"
        className={`${outfit.variable} ${workSans.variable} ${spaceMono.variable} h-full antialiased`}
      >
        <body className="flex min-h-full flex-col">{children}</body>
      </html>
    </ClerkProvider>
  );
}
