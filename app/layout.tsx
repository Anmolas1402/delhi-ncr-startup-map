import type { Metadata } from "next";
import "leaflet/dist/leaflet.css";
import "leaflet.markercluster/dist/MarkerCluster.css";
import "./globals.css";

const url = "https://delhincrstartupmap.com";

export const metadata: Metadata = {
  metadataBase: new URL(url),
  title: {
    default: "Delhi NCR Startup Map — Startups in Gurugram, Noida & Delhi",
    template: "%s — Delhi NCR Startup Map",
  },
  description:
    "260+ startups and VC firms across Gurugram, Noida and Delhi, on an interactive map.",
  openGraph: {
    title: "Delhi NCR Startup Map",
    description:
      "260+ startups and VC firms across Gurugram, Noida and Delhi, on an interactive map.",
    url,
    siteName: "Delhi NCR Startup Map",
    type: "website",
  },
  twitter: { card: "summary_large_image" },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="bg-white text-neutral-900 antialiased">{children}</body>
    </html>
  );
}
