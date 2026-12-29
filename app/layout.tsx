import type { Metadata, Viewport } from "next";
import { Anek_Devanagari, Anek_Latin, Literata } from "next/font/google";
import "./globals.css";

const latin = Anek_Latin({ subsets: ["latin"], axes: ["wdth"], variable: "--font-latin" });
const devanagari = Anek_Devanagari({ subsets: ["devanagari"], variable: "--font-devanagari", preload: false });
/** Only for words that come from a book's page. */
const page = Literata({ subsets: ["latin"], variable: "--font-page" });

export const metadata: Metadata = {
  title: "Kitaab Calling",
  description: "Tell your book what you remember. Two days later, it calls you back.",
  openGraph: { title: "Kitaab Calling: books that call you back", type: "website" },
  twitter: { card: "summary_large_image" },
};

export const viewport: Viewport = { themeColor: "#125238" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${latin.variable} ${devanagari.variable} ${page.variable}`}>
      <body>{children}</body>
    </html>
  );
}
