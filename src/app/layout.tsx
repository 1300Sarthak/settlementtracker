import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import { Nav } from "@/components/Nav";
import { LegalDisclaimer } from "@/components/Disclaimer";

const geistSans = Geist({ variable: "--font-geist-sans", subsets: ["latin"] });
const geistMono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin"] });

export const metadata: Metadata = {
  title: "SettlementFinder",
  description:
    "Find legitimate class-action and government settlements you may qualify for — deadlines, proof requirements, payouts, and official filing links.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}>
      <body className="min-h-full flex flex-col">
        <Nav />
        <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6">{children}</main>
        <footer className="border-t border-border bg-card">
          <div className="mx-auto max-w-6xl px-4 py-4">
            <LegalDisclaimer />
            <p className="mt-2 text-center text-xs text-muted-foreground">
              SettlementFinder organizes public settlement information. It is not a law firm and
              does not provide legal advice.
            </p>
          </div>
        </footer>
      </body>
    </html>
  );
}
