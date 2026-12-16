import type { Metadata } from "next";
import { ClerkProvider } from "@clerk/nextjs";
import { Inter, JetBrains_Mono } from "next/font/google";
import "./globals.css";

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
  display: "swap",
});

const jetbrainsMono = JetBrains_Mono({
  variable: "--font-jetbrains-mono",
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
          colorPrimary: "#4f46e5",
          colorPrimaryForeground: "#ffffff",
          colorForeground: "#111827",
          colorMutedForeground: "#64748b",
          colorMuted: "#f1f5f9",
          colorBackground: "#ffffff",
          colorInput: "#ffffff",
          colorInputForeground: "#111827",
          colorNeutral: "#111827",
          colorDanger: "#dc2626",
          colorRing: "#4f46e5",
          borderRadius: "8px",
          fontFamily: "var(--font-inter), ui-sans-serif, system-ui, sans-serif",
        },
      }}
    >
      <html
        lang="en"
        className={`${inter.variable} ${jetbrainsMono.variable} h-full antialiased`}
      >
        <body className="flex min-h-full flex-col bg-background text-foreground">
          {children}
        </body>
      </html>
    </ClerkProvider>
  );
}
