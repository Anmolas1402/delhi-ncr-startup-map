import { allJobs } from "@/lib/data";

export const dynamic = "force-static";

/**
 * The board's full role list as a static file, fetched by the client after
 * first paint. These roles used to be serialised into the HTML of `/` and
 * `/jobs`: ~29k of them came to a 16 MB page (2.5 MB even brotli-compressed),
 * which a phone on mobile data felt as a long blank first visit — and the
 * transfer volume is what burned through the bandwidth quotas on the last two
 * hosts. As a file it caches on its own, compresses just as well, and the
 * page itself renders before a single role has arrived.
 */
export function GET() {
  return Response.json(allJobs);
}
