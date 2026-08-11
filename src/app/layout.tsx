import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "RedlineDoc — Document Compare + Clause Extractor",
  description:
    "Deterministic word-level document diff, clause extraction, and redline PDF export. Compare two contract versions instantly.",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
