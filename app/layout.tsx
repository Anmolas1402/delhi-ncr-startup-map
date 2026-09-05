import type { Metadata, Viewport } from "next";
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

/** Tells the browser to paint form controls, scrollbars and the URL bar to
 *  match. Without it the scrollbar stays white against a dark page. */
export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#ffffff" },
    { media: "(prefers-color-scheme: dark)", color: "#131316" },
  ],
};

/**
 * Runs before the first paint, so a dark-mode visitor never sees a white flash.
 * It has to be inline and blocking: any bundle would load after the browser
 * has already painted the light page, and the flash is exactly what makes a
 * dark mode feel bolted on.
 *
 * Deliberately tiny and dependency-free — it is parsed on every page load.
 */
const setTheme = `try{var t=localStorage.getItem("ncr-theme");if(!t)t=matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light";document.documentElement.dataset.theme=t}catch(e){}`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: setTheme }} />
      </head>
      <body className="bg-white text-neutral-900 antialiased">{children}</body>
    </html>
  );
}
