import { companies } from "@/lib/data";

export const dynamic = "force-static";

/** The company list for the Explorer, fetched after first paint — same
 *  reason as ../jobs.json. */
export function GET() {
  return Response.json(companies);
}
