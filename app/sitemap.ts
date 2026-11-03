import { SITE } from "@/lib/site";
import type { MetadataRoute } from "next";
import { companies } from "@/lib/data";

// Generated once at build: the static export has no server to answer it.
export const dynamic = "force-static";

const base = SITE.url;

export default function sitemap(): MetadataRoute.Sitemap {
  return [
    { url: base, priority: 1 },
    { url: `${base}/jobs`, priority: 0.9 },
    { url: `${base}/advertise`, priority: 0.5 },
    { url: `${base}/submit`, priority: 0.5 },
    ...companies.map((c) => ({ url: `${base}/company/${c.slug}`, priority: 0.8 })),
  ];
}
