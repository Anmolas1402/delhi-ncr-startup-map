"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";

import { ListView } from "./ListView";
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
  /**
   * The view and the filters live in the URL, not only in React state.
   *
   * Opening a company and pressing back used to drop you on the map with every
   * filter cleared, however deep into the grid you were. The page remounts on
   * that navigation, so anything held only in useState is gone. Reading the
   * initial values from the query string fixes that, and makes a filtered view
   * something you can send to someone — "Fintech, Noida, hiring now" is a link.
   */
  // Safe to read directly: ClientOnly guarantees this never renders on the server.
  const params = new URLSearchParams(window.location.search);
  const [view, setView] = useState<"map" | "grid">(params.get("view") === "map" ? "map" : "grid");
  const [q, setQ] = useState(params.get("q") ?? "");
  const [type, setType] = useState(params.get("type") ?? "");
  const [area, setArea] = useState(params.get("area") ?? "");
  const [stage, setStage] = useState(params.get("stage") ?? "");
  const [sector, setSector] = useState(params.get("sector") ?? "");
  const [hiringOnly, setHiringOnly] = useState(params.get("hiring") === "1");
  const [showAll, setShowAll] = useState(params.get("all") === "1");

  /**
   * Written with history.replaceState rather than router.replace: this only
   * needs the address bar to keep up, and going through the router would
   * re-render the whole tree — including the map — on every keystroke.
   */
  useEffect(() => {
    const next = new URLSearchParams();
    if (view === "map") next.set("view", "map");
    if (q) next.set("q", q);
    if (type) next.set("type", type);
    if (area) next.set("area", area);
    if (stage) next.set("stage", stage);
    if (sector) next.set("sector", sector);
    if (hiringOnly) next.set("hiring", "1");
    if (showAll) next.set("all", "1");
    const qs = next.toString();
    window.history.replaceState(null, "", qs ? `?${qs}` : window.location.pathname);
  }, [view, q, type, area, stage, sector, hiringOnly, showAll]);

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

  const counts = (
    <>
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
    </>
  );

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
          {(["grid", "map"] as const).map((v) => (
            <button
              key={v}
              onClick={() => setView(v)}
              className={`h-9 px-3.5 text-sm font-medium transition ${
                view === v ? "bg-neutral-900 text-white" : "bg-white text-neutral-600 hover:bg-neutral-50"
              }`}
            >
              {v === "grid" ? "List" : "Map"}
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
        {view === "map" ? (
          <>
            <MapView companies={filtered} />
            <NewsPanel items={news} />
            <SponsorStrip config={sponsors} />
            {/* Floating is right over a map — it is a layer on top of a canvas
                that has no reading order. Over a grid it simply covers cards,
                so the same counts move into the flow below. */}
            <div className="pointer-events-none absolute bottom-3 left-3 z-[600] flex flex-col items-start gap-2">
              <Byline />
              <div className="flex items-center gap-2">{counts}</div>
            </div>
          </>
        ) : (
          <>
            <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-2 px-3 pb-3 pt-3">
              <div className="flex flex-wrap items-center gap-2">{counts}</div>
              <Byline />
            </div>
            <ListView companies={filtered} />
          </>
        )}
      </main>
    </div>
  );
}
