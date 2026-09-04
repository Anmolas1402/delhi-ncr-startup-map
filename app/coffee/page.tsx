import type { Metadata } from "next";
import Link from "next/link";
import QRCode from "qrcode";
import { SITE, upiLink } from "@/lib/site";
import { stats } from "@/lib/data";
import { CoffeePicker, type CoffeeOption } from "./CoffeePicker";

export const metadata: Metadata = {
  title: "Buy me a cold coffee",
  description:
    "The Delhi NCR Startup Map is free and always will be. If it helped you find something, you can chip in for what it costs to run.",
  alternates: { canonical: "/coffee" },
};

export default async function CoffeePage() {
  const options: CoffeeOption[] = await Promise.all(
    SITE.coffee.map(async (c) => ({
      ...c,
      deepLink: upiLink(c.amount, "Cold coffee - NCR Startup Map"),
      qrSvg: await QRCode.toString(upiLink(c.amount, "Cold coffee - NCR Startup Map"), {
        type: "svg",
        margin: 1,
        width: 220,
        color: { dark: "#171717", light: "#ffffff" },
      }),
    })),
  );

  return (
    <div className="mx-auto max-w-xl px-5 py-10">
      <Link href="/" className="text-sm text-neutral-500 transition hover:text-neutral-900">
        ← Back to the map
      </Link>

      <h1 className="mt-6 flex items-center gap-2 text-2xl font-bold tracking-tight">
        <span aria-hidden>🥤</span> Buy me a cold coffee
      </h1>
      <p className="mt-2 leading-relaxed text-neutral-600">
        The map is free, the jobs board is free, and the daily digest is free. None of that is
        going to change. But it isn&apos;t free to run — about ₹25 a day — so if it put a job in
        front of you that you wouldn&apos;t have found otherwise, this is the tip jar.
      </p>

      {/* Concrete beats grateful. Someone deciding whether to pay ₹99 wants to
          know what ₹99 does, and this project happens to be metered finely
          enough to answer that honestly. */}
      <section className="mt-7 rounded-xl border border-neutral-200 bg-neutral-50 px-4 py-4">
        <h2 className="text-xs font-semibold uppercase tracking-wide text-neutral-500">
          Where the money goes
        </h2>
        <ul className="mt-2.5 space-y-1.5 text-sm text-neutral-600">
          <li>
            • <span className="font-medium text-neutral-900">The LinkedIn pull.</span> The only
            paid part of the pipeline, metered per job. It&apos;s what keeps{" "}
            {stats.hiring.toLocaleString("en-IN")} companies&apos; roles current instead of stale.
          </li>
          <li>
            • <span className="font-medium text-neutral-900">Verified pins.</span> Most pins are
            city-level guesses, drawn hollow because a guess shouldn&apos;t look like a fact.
            Geocoding turns them into real addresses.
          </li>
          <li>
            • <span className="font-medium text-neutral-900">A domain.</span> Still on a
            vercel.app URL.
          </li>
        </ul>
      </section>

      <section className="mt-8">
        <h2 className="mb-3 text-sm font-semibold text-neutral-900">Pick an amount</h2>
        <CoffeePicker options={options} upiId={SITE.upi.id} payeeName={SITE.upi.payeeName} />
      </section>

      <p className="mt-8 border-t border-neutral-100 pt-5 text-sm leading-relaxed text-neutral-500">
        Not in a position to chip in? Genuinely fine — the most useful thing you can do instead is
        send it to someone who&apos;s job hunting, or{" "}
        <Link href="/submit" className="underline hover:text-neutral-900">
          tell me about a startup
        </Link>{" "}
        the map is missing.
      </p>

      <p className="mt-4 text-xs text-neutral-400">
        Payments go to {SITE.upi.payeeName} over UPI. This is a personal project, not a company —
        there&apos;s no invoice, and nothing is tax-deductible.
      </p>
    </div>
  );
}
