import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "StockScout — Competitor Research",
  description: "Research competitors on Adobe Stock with advanced filters and sorting",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
