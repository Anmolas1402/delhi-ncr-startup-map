import Link from "next/link";
import { Logo } from "./Logo";
import type { Company } from "@/lib/types";

export function GridView({ companies }: { companies: Company[] }) {
  if (companies.length === 0) {
    return (
      <p className="px-4 py-24 text-center text-sm text-neutral-500">
        No companies match these filters.
      </p>
    );
  }

  return (
    <div className="grid gap-3 p-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
      {companies.map((c) => (
        <Link
          key={c.slug}
          href={`/company/${c.slug}`}
          className="group flex flex-col rounded-xl border border-neutral-200 bg-white p-4 transition hover:border-neutral-300 hover:shadow-sm"
        >
          <div className="flex items-start gap-3">
            <Logo name={c.name} domain={c.domain} />
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                <h2 className="truncate font-semibold text-neutral-900 group-hover:underline">
                  {c.name}
                </h2>
                {c.stage !== "Unknown" ? (
                  <span className="rounded-full bg-neutral-100 px-2 py-0.5 text-[11px] font-medium text-neutral-600">
                    {c.stage}
                  </span>
                ) : null}
                {c.hiring ? (
                  <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-medium text-emerald-700">
                    {c.openJobs} hiring
                  </span>
                ) : null}
              </div>
              <p className="mt-1 line-clamp-2 text-sm text-neutral-600">{c.tagline}</p>
            </div>
          </div>
          <div className="mt-3 flex flex-wrap items-center gap-2 text-[11px] text-neutral-500">
            <span className="rounded bg-neutral-100 px-1.5 py-0.5">{c.sector}</span>
            {c.tier === "company" ? (
              <span className="rounded bg-amber-50 px-1.5 py-0.5 text-amber-700">not a startup</span>
            ) : null}
            <span title={c.approx ? "Approximate — city-level only" : c.address}>
              {c.area}
              {c.approx ? "~" : ""}
            </span>
            {c.founded ? <span>{c.founded}</span> : null}
          </div>
        </Link>
      ))}
    </div>
  );
}
