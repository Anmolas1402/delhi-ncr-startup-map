import type { Metadata } from "next";
import { allJobs } from "@/lib/data";
import { JobsBoard } from "./JobsBoard";
import { SubscribeCard } from "@/components/SubscribeCard";

export const metadata: Metadata = {
  title: "Jobs in Delhi NCR",
  description:
    "Every open role at startups hiring in Gurugram, Noida and Delhi — filter by function, seniority, salary and how recently it was posted.",
  alternates: { canonical: "/jobs" },
};

export default function JobsPage() {
  return (
    <>
      {/* Only the first screenful is serialised: the full board is ~13 MB of
          JSON, so JobsBoard fetches it from /data/jobs.json after hydration. */}
      <JobsBoard initialJobs={allJobs.slice(0, 60)} total={allJobs.length} />
      <SubscribeCard enabled={process.env.SUBSCRIBE_ENABLED === "true"} />
    </>
  );
}

