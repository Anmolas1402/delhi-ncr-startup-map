import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Submit a company",
  description: "Add a Delhi NCR startup or VC firm to the map, or send a correction.",
};

const FIELDS = [
  { name: "name", label: "Company name", required: true },
  { name: "website", label: "Website", required: true },
  { name: "tagline", label: "One-line description", required: true },
  { name: "address", label: "NCR office address", required: true },
  { name: "sector", label: "Sector" },
  { name: "stage", label: "Stage" },
  { name: "founded", label: "Founded (year)" },
  { name: "contact", label: "Your email" },
];

export default function SubmitPage() {
  return (
    <div className="mx-auto max-w-xl px-5 py-10">
      <Link href="/" className="text-sm text-neutral-500 hover:text-neutral-900">
        ← Back to the map
      </Link>

      <h1 className="mt-6 text-2xl font-bold tracking-tight">Submit a company</h1>
      <p className="mt-2 text-neutral-600">
        Building something out of Gurugram, Noida, Delhi, Faridabad or Ghaziabad? Add it here.
        Corrections to existing entries are welcome too.
      </p>

      <form action="/api/submit" method="post" className="mt-8 grid gap-4">
        {FIELDS.map((f) => (
          <label key={f.name} className="grid gap-1.5">
            <span className="text-sm font-medium text-neutral-700">
              {f.label}
              {f.required ? <span className="text-orange-500"> *</span> : null}
            </span>
            <input
              name={f.name}
              required={f.required}
              className="h-10 rounded-lg border border-neutral-200 px-3 text-sm outline-none focus:ring-2 focus:ring-neutral-900/10"
            />
          </label>
        ))}
        <button
          type="submit"
          className="mt-2 h-10 rounded-lg bg-orange-500 font-medium text-white transition hover:bg-orange-600"
        >
          Submit
        </button>
      </form>
    </div>
  );
}
