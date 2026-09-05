import type { Metadata } from "next";
import { SITE } from "@/lib/site";
import "leaflet/dist/leaflet.css";
import "leaflet.markercluster/dist/MarkerCluster.css";
import "./globals.css";

const url = "https://delhincrstartupmap.com";

export const metadata: Metadata = {
  metadataBase: new URL(url),
  title: {
    default: `${SITE.name} — Jobs at startups in Gurugram, Noida & Delhi`,
    template: `%s — ${SITE.name}`,
  },
  description:
    "Every open role at companies hiring across Delhi NCR, rebuilt every morning. Filter by field, level and pay, or browse them on a map.",
  openGraph: {
    title: SITE.name,
    description:
      "Every open role at companies hiring across Delhi NCR, rebuilt every morning.",
    url,
    siteName: SITE.name,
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
