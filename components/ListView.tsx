import Link from "next/link";
import { Logo } from "./Logo";
import type { Company } from "@/lib/types";

/**
 * The default view: one row per company, not a card.
 *
 * Cards were the wrong unit here. At 739 companies a four-up grid is mostly
 * whitespace and rounded corners, and scanning it means reading in a Z. Rows
 * put every name in one column, so the eye travels straight down, and the
 * signal people actually came for — who is hiring, and where — sits in a fixed
 * position on the right of every row instead of moving around inside a card.
 */
export function ListView({ companies }: { companies: Company[] }) {
  if (companies.length === 0) {
    return (
      <p className="px-4 py-24 text-center text-sm text-neutral-500">
        No companies match these filters.
      </p>
    );
  }

  return (
    <div className="mx-auto max-w-6xl px-3 pb-10">
      <ul className="divide-y divide-neutral-100 overflow-hidden rounded-xl border border-neutral-200 bg-white">
        {companies.map((c) => (
          <li key={c.slug}>
            <Link
              href={`/company/${c.slug}`}
              className="group flex items-center gap-3.5 px-3.5 py-3 transition hover:bg-neutral-50 sm:gap-4 sm:px-4"
            >
              <Logo name={c.name} domain={c.domain} />

              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                  <h2 className="truncate font-semibold text-neutral-900 group-hover:underline">
                    {c.name}
                  </h2>
                  {c.stage !== "Unknown" ? (
                    <span className="text-[11px] font-medium text-neutral-400">{c.stage}</span>
                  ) : null}
                  {c.tier === "company" ? (
                    <span className="rounded bg-amber-50 px-1.5 py-0.5 text-[10px] font-medium text-amber-700">
                      not a startup
                    </span>
                  ) : null}
                </div>
                <p className="truncate text-sm text-neutral-500">{c.tagline}</p>
              </div>

              {/* Fixed on the right of every row, so the eye can run down this
                  column alone and read the whole board's hiring at a glance. */}
              <div className="flex shrink-0 items-center gap-2 sm:gap-3">
                <span className="hidden text-xs text-neutral-400 sm:block sm:w-28 sm:text-right">
                  {c.sector}
                </span>
                <span
                  className="hidden text-xs text-neutral-500 md:block md:w-36 md:text-right md:truncate"
                  title={c.approx ? "Approximate — city-level only" : c.address}
                >
                  {c.area}
                  {c.approx ? "~" : ""}
                </span>
                <span className="w-[74px] text-right sm:w-20">
                  {c.hiring ? (
                    <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-medium text-emerald-700">
                      {c.openJobs} hiring
                    </span>
                  ) : (
                    <span className="text-[11px] text-neutral-300">—</span>
                  )}
                </span>
              </div>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
