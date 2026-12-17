import type { Metadata } from "next";
import { Archivo, Geist_Mono, Michroma } from "next/font/google";
import { Toaster } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { publicEnv } from "@/lib/env.public";
import "./globals.css";

// Michroma: free (OFL) stand-in for Preon. Wide, squared, techno display face like the HOVEST wordmark.
const michroma = Michroma({
  variable: "--font-michroma",
  weight: "400",
  subsets: ["latin"],
  display: "swap",
});

// Archivo: variable weight + width. Heavy italic for product names, regular for body copy.
const archivo = Archivo({
  variable: "--font-archivo",
  subsets: ["latin"],
  style: ["normal", "italic"],
  axes: ["wdth"],
  display: "swap",
});

// Geist Mono: order references, SKUs, prices in the admin.
const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: {
    default: "HOVEST | Wear Your Narrative",
    template: "%s | HOVEST",
  },
  description:
    "HOVEST streetwear: premium heavyweight hoodies, tees and caps. Wear your narrative.",
  // Makes relative image and canonical URLs absolute. Set NEXT_PUBLIC_SITE_URL in production.
  metadataBase: new URL(publicEnv.NEXT_PUBLIC_SITE_URL),
  openGraph: {
    type: "website",
    siteName: "HOVEST",
    locale: "fr_DZ",
    images: [{ url: "/brand/photos/r5sith59q6qr.webp", width: 1200, height: 1500, alt: "HOVEST streetwear" }],
  },
  twitter: { card: "summary_large_image" },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${michroma.variable} ${archivo.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">
        <TooltipProvider>{children}</TooltipProvider>
        <Toaster position="top-center" richColors />
      </body>
    </html>
  );
}
