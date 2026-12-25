import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Kitaab Calling",
  description: "Tell your book what you remember. Two days later, it calls you back.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
