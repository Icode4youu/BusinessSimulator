import type { Metadata } from "next";
import type { ReactNode } from "react";
import "./globals.css";

export const metadata: Metadata = {
  title: "Supermarket Tycoon — Business Simulator",
  description:
    "A 2.5D mini-store business simulator. Run a supermarket as Buyer, Seller and Cashier across scenarios like Starting Capital, Supplier Price Hike, Peak Rush and Low Stock.",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body className="min-h-screen antialiased">{children}</body>
    </html>
  );
}
