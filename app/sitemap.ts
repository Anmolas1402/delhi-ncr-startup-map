import type { MetadataRoute } from "next";
import { companies } from "@/lib/data";

const base = "https://delhincrstartupmap.com";

export default function sitemap(): MetadataRoute.Sitemap {
  return [
    { url: base, priority: 1 },
    { url: `${base}/jobs`, priority: 0.9 },
    { url: `${base}/advertise`, priority: 0.5 },
    { url: `${base}/submit`, priority: 0.5 },
    ...companies.map((c) => ({ url: `${base}/company/${c.slug}`, priority: 0.8 })),
  ];
}
