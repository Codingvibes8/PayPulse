import type { Metadata } from "next";
import { ClerkProvider } from "@clerk/nextjs";
import { Outfit, Space_Mono, Work_Sans } from "next/font/google";
import "./globals.css";

const outfit = Outfit({
  variable: "--font-outfit",
  subsets: ["latin"],
  display: "swap",
});

const workSans = Work_Sans({
  variable: "--font-work-sans",
  subsets: ["latin"],
  display: "swap",
});

const spaceMono = Space_Mono({
  variable: "--font-space-mono",
  weight: "400",
  subsets: ["latin"],
  display: "swap",
});

export const metadata: Metadata = {
  title: "PayPulse",
  description: "Invoicing and accounts receivable for growing businesses.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <ClerkProvider
      appearance={{
        variables: {
          colorPrimary: "#293711",
          colorPrimaryForeground: "#ffffff",
          colorForeground: "#1a1c1a",
          colorMutedForeground: "#76786d",
          colorMuted: "#f3f4f0",
          colorBackground: "#ffffff",
          colorInput: "#ffffff",
          colorInputForeground: "#1a1c1a",
          colorNeutral: "#1a1c1a",
          colorDanger: "#ba1a1a",
          colorRing: "#3f4e26",
          borderRadius: "8px",
          fontFamily: "var(--font-work-sans), ui-sans-serif, system-ui, sans-serif",
        },
      }}
    >
      <html lang="en" className={`${outfit.variable} ${workSans.variable} ${spaceMono.variable} h-full antialiased`}>
        <body className="flex min-h-full flex-col bg-background text-foreground">
          {children}
        </body>
      </html>
    </ClerkProvider>
  );
}
