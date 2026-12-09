import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import LandscapeHint from "@/components/pwa/LandscapeHint";
import PwaRegister from "@/components/pwa/PwaRegister";
import "./globals.css";

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || process.env.RENDER_EXTERNAL_URL || "https://businesssimulator-web.onrender.com";
const description =
  "A 2.5D mini-store business simulator. Run a supermarket as Buyer, Seller and Cashier across scenarios like Starting Capital, Supplier Price Hike, Peak Rush and Low Stock.";

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  applicationName: "Supermarket Tycoon",
  title: "Supermarket Tycoon — Business Simulator",
  description,
  openGraph: {
    title: "Supermarket Tycoon — Business Simulator",
    description,
    url: "/",
    siteName: "Supermarket Tycoon",
    type: "website",
    images: [
      {
        url: "/og-image.png",
        width: 1200,
        height: 630,
        alt: "Supermarket Tycoon mini-store business simulator preview",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "Supermarket Tycoon — Business Simulator",
    description,
    images: ["/og-image.png"],
  },
  manifest: "/manifest.webmanifest",
  icons: {
    icon: [
      { url: "/icon.svg", type: "image/svg+xml" },
      { url: "/icon-192.png", sizes: "192x192", type: "image/png" },
      { url: "/icon-512.png", sizes: "512x512", type: "image/png" },
    ],
    apple: "/apple-touch-icon.png",
  },
  appleWebApp: {
    capable: true,
    statusBarStyle: "black-translucent",
    title: "Supermarket",
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#0a1730",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body className="min-h-screen antialiased">
        <PwaRegister />
        {children}
        <LandscapeHint />
      </body>
    </html>
  );
}
