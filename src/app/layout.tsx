import type { Metadata } from "next";
import { Archivo, Geist_Mono, Michroma } from "next/font/google";
import { Toaster } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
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
