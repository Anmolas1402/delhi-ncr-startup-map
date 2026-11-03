import { SITE } from "@/lib/site";
import type { MetadataRoute } from "next";

// Generated once at build: the static export has no server to answer it.
export const dynamic = "force-static";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: "*", allow: "/" },
    sitemap: `${SITE.url}/sitemap.xml`,
  };
}
