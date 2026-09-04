import { CompanyCard } from "./CompanyCard";
import type { Company } from "@/lib/types";

export function CardGrid({
  companies,
  funding,
}: {
  companies: Company[];
  funding: Record<string, string>;
}) {
  if (companies.length === 0) {
    return (
      <p className="px-4 py-24 text-center text-sm text-neutral-500">
        No companies match these filters.
      </p>
    );
  }

  return (
    <div className="grid gap-3.5 sm:grid-cols-2 xl:grid-cols-3">
      {companies.map((c) => (
        <CompanyCard key={c.slug} company={c} funding={funding[c.slug]} />
      ))}
    </div>
  );
}
