import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: {
    default: "Kee Gallery",
    template: "%s · Kee Gallery",
  },
  description:
    "Photographs and the stories behind them. Film photography and photo essays from Memphis, Tennessee.",
  metadataBase: new URL("https://www.kee.gallery"),
  // Shared links show the Kee Gallery card unless a page sets its own image.
  openGraph: {
    siteName: "Kee Gallery",
    type: "website",
    locale: "en_US",
    images: [{ url: "/share-image", width: 1200, height: 630, alt: "Kee Gallery, Memphis, Tennessee" }],
  },
  twitter: { card: "summary_large_image", images: ["/share-image"] },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">{children}</body>
    </html>
  );
}
