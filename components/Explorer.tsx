"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useMemo, useState } from "react";
import { GridView } from "./GridView";
import { NewsPanel } from "./NewsPanel";
import { SponsorStrip, type SponsorConfig } from "./SponsorStrip";
import { Byline } from "./Byline";
import type { Company } from "@/lib/types";
import type { NewsItem } from "@/lib/data";

// Leaflet touches `window` at import time, so it can never be server-rendered.
const MapView = dynamic(() => import("./MapView"), {
  ssr: false,
  loading: () => (
    <div className="flex h-full items-center justify-center text-sm text-neutral-400">
      Loading map…
    </div>
  ),
});

type Props = {
  companies: Company[];
  areas: string[];
  sectors: string[];
  stages: string[];
  news: NewsItem[];
  /** slug -> lowercased text of that company's open roles, for search. */
  jobText: Record<string, string>;
  sponsors: SponsorConfig;
};

function Select({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: string;
  options: string[];
  onChange: (v: string) => void;
}) {
  return (
    <select
      value={value}
      onChange={(e) => onChange(e.target.value)}
      aria-label={label}
      className={`h-9 rounded-lg border px-3 text-sm outline-none transition focus:ring-2 focus:ring-neutral-900/10 ${
        value ? "border-neutral-900 bg-neutral-900 text-white" : "border-neutral-200 bg-white text-neutral-700"
      }`}
    >
      <option value="">{label}</option>
      {options.map((o) => (
        <option key={o} value={o} className="bg-white text-neutral-900">
          {o}
        </option>
      ))}
    </select>
  );
}

export function Explorer({ companies, areas, sectors, stages, news, jobText, sponsors }: Props) {
  const [view, setView] = useState<"map" | "grid">("map");
  const [q, setQ] = useState("");
  const [type, setType] = useState("");
  const [area, setArea] = useState("");
  const [stage, setStage] = useState("");
  const [sector, setSector] = useState("");
  const [hiringOnly, setHiringOnly] = useState(false);
  const [showAll, setShowAll] = useState(false);

  const filtered = useMemo(() => {
    const needle = q.trim().toLowerCase();
    /**
     * Two strictnesses. Names, sectors and job titles allow a prefix match, so
     * "engineer" finds "Engineering". Free prose (taglines, tags) requires a
     * whole word, otherwise "intern" matches "international" and every global
     * company floods a search for internships.
     */
    const esc = needle.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const prefix = needle ? new RegExp(`\\b${esc}`, "i") : null;
    const exact = needle ? new RegExp(`\\b${esc}\\b`, "i") : null;
    return companies.filter((c) => {
      if (!showAll && c.tier === "company") return false;
      if (hiringOnly && !c.hiring) return false;
      if (type && c.type !== type) return false;
      if (area && c.area !== area) return false;
      if (stage && c.stage !== stage) return false;
      if (sector && c.sector !== sector) return false;
      if (!prefix || !exact) return true;
      return (
        prefix.test(c.name) ||
        prefix.test(c.sector) ||
        prefix.test(c.area) ||
        prefix.test(jobText[c.slug] ?? "") ||
        exact.test(c.tagline) ||
        c.tags.some((t) => exact.test(t))
      );
    });
  }, [companies, q, type, area, stage, sector, hiringOnly, showAll, jobText]);

  const anyFilter = q || type || area || stage || sector || hiringOnly || showAll;
  const otherCount = companies.filter((c) => c.tier === "company").length;
  const openJobs = filtered.reduce((n, c) => n + (c.openJobs ?? 0), 0);

  return (
    <div className="flex h-dvh flex-col">
      <header className="z-[1000] flex flex-wrap items-center gap-2 border-b border-neutral-200 bg-white px-3 py-2.5">
        <Link href="/" className="mr-1 flex items-center gap-1.5 font-semibold text-neutral-900">
          <span aria-hidden>📍</span>
          <span className="hidden sm:inline">Delhi NCR Startup Map</span>
          <span className="sm:hidden">NCR Startups</span>
        </Link>

        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Search startups, sectors, areas…"
          className="h-9 min-w-[180px] flex-1 rounded-lg border border-neutral-200 px-3 text-sm outline-none focus:ring-2 focus:ring-neutral-900/10"
        />

        <Select
          label="All types"
          value={type}
          options={["startup", "vc"]}
          onChange={setType}
        />
        <Select label="All areas" value={area} options={areas} onChange={setArea} />
        <Select label="All stages" value={stage} options={stages} onChange={setStage} />
        <Select label="All sectors" value={sector} options={sectors} onChange={setSector} />

        <button
          onClick={() => setShowAll((v) => !v)}
          title={`Also show ${otherCount} companies that are hiring in NCR but aren't startup-shaped — consultancies, hotels, MNC arms, local firms`}
          className={`h-9 rounded-lg border px-3.5 text-sm font-medium transition ${
            showAll
              ? "border-neutral-900 bg-neutral-900 text-white"
              : "border-neutral-200 bg-white text-neutral-700 hover:bg-neutral-50"
          }`}
        >
          + Non-startups
        </button>

        <button
          onClick={() => setHiringOnly((v) => !v)}
          className={`h-9 rounded-lg border px-3.5 text-sm font-medium transition ${
            hiringOnly
              ? "border-emerald-600 bg-emerald-600 text-white"
              : "border-neutral-200 bg-white text-neutral-700 hover:bg-neutral-50"
          }`}
        >
          Hiring now
        </button>

        <div className="flex overflow-hidden rounded-lg border border-neutral-200">
          {(["map", "grid"] as const).map((v) => (
            <button
              key={v}
              onClick={() => setView(v)}
              className={`h-9 px-3.5 text-sm font-medium capitalize transition ${
                view === v ? "bg-neutral-900 text-white" : "bg-white text-neutral-600 hover:bg-neutral-50"
              }`}
            >
              {v}
            </button>
          ))}
        </div>

        <Link
          href="/coffee"
          title="Buy me a coffee"
          className="h-9 rounded-lg border border-neutral-200 bg-white px-3 text-sm leading-9 transition hover:bg-neutral-50"
        >
          <span aria-hidden>☕</span>
          <span className="sr-only">Buy me a coffee</span>
        </Link>

        <Link
          href="/jobs"
          className="h-9 rounded-lg border border-neutral-200 bg-white px-3.5 text-sm font-medium leading-9 text-neutral-700 transition hover:bg-neutral-50"
        >
          Jobs
        </Link>

        <Link
          href="/submit"
          className="h-9 rounded-lg bg-orange-500 px-3.5 text-sm font-medium leading-9 text-white transition hover:bg-orange-600"
        >
          Submit
        </Link>
      </header>

      <main className="relative min-h-0 flex-1 overflow-auto bg-neutral-50">
        {view === "map" ? <MapView companies={filtered} /> : <GridView companies={filtered} />}
        {view === "map" ? <NewsPanel items={news} /> : null}
        {view === "map" ? <SponsorStrip config={sponsors} /> : null}

        <div className="pointer-events-none absolute bottom-3 left-3 z-[600] flex flex-col items-start gap-2">
          <Byline />
          <div className="flex items-center gap-2">
          <span className="pointer-events-auto rounded-full bg-white px-3 py-1.5 text-xs font-medium text-neutral-700 shadow ring-1 ring-black/5">
            {filtered.length} {filtered.length === 1 ? "company" : "companies"}
          </span>
          {openJobs > 0 ? (
            <span className="pointer-events-auto rounded-full bg-emerald-600 px-3 py-1.5 text-xs font-medium text-white shadow">
              {openJobs} open jobs
            </span>
          ) : null}
          {anyFilter ? (
            <button
              onClick={() => {
                setQ("");
                setType("");
                setArea("");
                setStage("");
                setSector("");
                setHiringOnly(false);
                setShowAll(false);
              }}
              className="pointer-events-auto rounded-full bg-white px-3 py-1.5 text-xs font-medium text-neutral-500 shadow ring-1 ring-black/5 hover:text-neutral-900"
            >
              Clear filters
            </button>
          ) : null}
          </div>
        </div>
      </main>
    </div>
  );
}
