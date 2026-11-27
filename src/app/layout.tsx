import type { Metadata } from "next";
import { Fraunces, Plus_Jakarta_Sans } from "next/font/google";
import { brandConfig } from "@/config/brand";
import { VoiceClientProvider } from "@/components/voice/voice-provider";
import "./globals.css";

const fraunces = Fraunces({
  subsets: ["latin"],
  variable: "--font-fraunces",
  display: "swap",
});

const plusJakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  variable: "--font-plus-jakarta",
  display: "swap",
});

export const metadata: Metadata = {
  title: {
    default: `${brandConfig.name} — Nigerian Dining & Voice Concierge in Lekki Phase 1`,
    template: `%s | ${brandConfig.name}`,
  },
  description: brandConfig.description,
  other: {
    "page-type": "place",
    "site-kind": "other",
    "page-kind": "place",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      data-type="place"
      data-motion="on"
      className={`${fraunces.variable} ${plusJakarta.variable}`}
      suppressHydrationWarning
    >
      <body className="min-h-screen bg-background text-foreground antialiased selection:bg-brand-gold/20 selection:text-brand-emerald">
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[100] focus:rounded-lg focus:bg-brand-emerald focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-brand-cream focus:outline-none focus:ring-2 focus:ring-brand-gold"
        >
          Skip to main content
        </a>
        <VoiceClientProvider>{children}</VoiceClientProvider>
      </body>
    </html>
  );
}
