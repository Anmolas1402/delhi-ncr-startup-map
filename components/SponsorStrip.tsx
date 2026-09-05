"use client";

import { useState } from "react";
import { SITE } from "@/lib/site";

export type Sponsor = {
  /** Company or product name, shown when there is no logo. */
  name: string;
  /** Optional logo/creative. Square-ish works best at this size. */
  image?: string;
  url: string;
  /** Short line under the name, e.g. "hiring 12 engineers". */
  tagline?: string;
};

export type SponsorConfig = {
  priceLabel: string;
  contactUrl: string;
  /** Total slots rendered; unsold ones show the "Promote your startup" card. */
  slots: number;
  /** Optional single-line text ad below the cards. */
  banner: { text: string; url: string } | null;
  sponsors: Sponsor[];
};

/**
 * Paid placement strip. Unsold slots deliberately render as visible
 * "Promote your startup" cards — an empty slot is the advertisement for the
 * slot itself, which is how this format sells before it has any customers.
 *
 * Three shapes, because the same bar cannot be right everywhere.
 *
 * Over the map it floats: a map has no reading order to interrupt. Beside a
 * grid of cards it stacks in a sticky column, where it is visible the moment
 * the page opens without pushing a single card down. On narrow screens, where
 * there is no column to put it in, it becomes a horizontal strip directly
 * under the filters — still above the fold, still not covering anything.
 *
 * What it is never allowed to be is a bar pinned over a scrolling list. That
 * covers whatever you were reading, and an ad that blocks the content is the
 * fastest way to teach people to dismiss it.
 */
export function SponsorStrip({
  config,
  variant = "floating",
}: {
  config: SponsorConfig;
  variant?: "floating" | "inline" | "sidebar";
}) {
  const [hidden, setHidden] = useState(false);
  if (hidden) return null;

  const { sponsors, slots, priceLabel, contactUrl, banner } = config;
  const empty = Math.max(0, slots - sponsors.length);
  const inline = variant === "inline";
  const sidebar = variant === "sidebar";

  return (
    <div
      className={
        sidebar
          ? ""
          : inline
            ? "col-span-full"
            : "pointer-events-none absolute inset-x-0 bottom-3 z-[500] flex justify-center px-3"
      }
    >
      <div
        className={
          inline || sidebar
            ? "rounded-2xl border border-neutral-200 bg-white p-3"
            : "pointer-events-auto max-w-full overflow-hidden rounded-xl bg-white p-2 shadow-lg ring-1 ring-black/5"
        }
      >
        {inline || sidebar ? (
          <div className="mb-2 flex items-baseline justify-between gap-2">
            <span className="text-[11px] font-semibold uppercase tracking-wide text-neutral-400">
              Sponsored
            </span>
            <a href={contactUrl} className="text-[11px] text-neutral-400 underline hover:text-neutral-700">
              Advertise here
            </a>
          </div>
        ) : null}
        <div
          className={
            sidebar
              ? "grid grid-cols-2 gap-2"
              : // Four 86px tiles do not fit a 320px phone. Without a scroller
                // they were simply clipped, which put paying sponsors past the
                // right edge with no way to reach them.
                "flex items-stretch gap-2 overflow-x-auto"
          }
        >
          <a
            href={`${contactUrl}?slot=flash`}
            className={`flex flex-col items-center justify-center rounded-lg border border-dashed border-orange-300 bg-orange-50/60 px-2 py-3 text-center transition hover:bg-orange-100/60 ${sidebar ? "col-span-2" : "w-[86px] shrink-0 py-2"}`}
          >
            <span className="text-[10px] font-semibold leading-tight text-orange-600">
              ⚡ {SITE.ads.flashHours}-hr
              <br />
              flash slot
            </span>
            <span className="mt-0.5 text-[10px] leading-tight">
              <span className="text-neutral-400 line-through">
                ₹{SITE.ads.flashListPrice.toLocaleString("en-IN")}
              </span>{" "}
              <span className="font-bold text-orange-600">
                ₹{SITE.ads.flashPrice.toLocaleString("en-IN")}
              </span>
            </span>
          </a>

          {sponsors.map((s) => (
            <a
              key={s.url}
              href={s.url}
              target="_blank"
              rel="noopener noreferrer sponsored"
              className={`relative flex flex-col items-center justify-center overflow-hidden rounded-lg bg-neutral-900 px-2 py-3 text-center transition hover:opacity-90 ${sidebar ? "" : "w-[86px] shrink-0 py-2"}`}
            >
              <span className="absolute left-1 top-1 rounded bg-white/20 px-1 text-[8px] font-bold text-white">
                AD
              </span>
              {s.image ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={s.image} alt={s.name} className="h-8 w-auto object-contain" />
              ) : (
                <span className="text-[11px] font-semibold leading-tight text-white">{s.name}</span>
              )}
              {s.tagline ? (
                <span className="mt-0.5 line-clamp-2 text-[9px] leading-tight text-white/70">
                  {s.tagline}
                </span>
              ) : null}
            </a>
          ))}

          {Array.from({ length: empty }, (_, i) => (
            <a
              key={i}
              href={contactUrl}
              className={`flex flex-col items-center justify-center rounded-lg border border-dashed border-neutral-300 px-2 py-3 text-center transition hover:border-neutral-400 hover:bg-neutral-50 ${sidebar ? "" : "w-[86px] shrink-0 py-2"}`}
            >
              <span className="text-[10px] font-medium leading-tight text-neutral-500">
                Your logo
                <br />
                here
              </span>
              <span className="mt-0.5 text-[10px] leading-tight">
                <span className="text-neutral-400 line-through">
                  ₹{SITE.ads.tileListPrice.toLocaleString("en-IN")}
                </span>{" "}
                <span className="font-semibold text-neutral-700">{priceLabel}</span>
              </span>
            </a>
          ))}

          {inline || sidebar ? null : (
            <button
              onClick={() => setHidden(true)}
              aria-label="Hide sponsors"
              className="shrink-0 self-start px-1 text-neutral-400 transition hover:text-neutral-900"
            >
              ✕
            </button>
          )}
        </div>

        {banner ? (
          <a
            href={banner.url}
            target="_blank"
            rel="noopener noreferrer sponsored"
            className="mt-2 flex items-center justify-center gap-2 rounded-lg bg-neutral-50 px-3 py-1.5 text-[11px] text-neutral-600 transition hover:bg-neutral-100"
          >
            <span className="rounded bg-neutral-200 px-1 text-[8px] font-bold text-neutral-600">AD</span>
            {banner.text} ↗
          </a>
        ) : null}
      </div>
    </div>
  );
}
