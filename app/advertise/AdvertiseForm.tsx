"use client";

import { useState } from "react";
import { SITE } from "@/lib/site";

const FIELDS = [
  { name: "company", label: "Company name", required: true },
  { name: "website", label: "Company URL", required: true, type: "url", placeholder: "https://" },
  { name: "cta", label: "Where should the ad point? (CTA link)", required: true, type: "url", placeholder: "https://" },
  { name: "tagline", label: "One line under the logo (optional)", placeholder: "hiring 12 engineers" },
  { name: "poc", label: "Your name", required: true },
  { name: "email", label: "Your email", required: true, type: "email" },
];

/**
 * Ads are paid by UPI and verified by hand, so this form's only job is to
 * collect the creative and the payment screenshot and get them to the inbox.
 * Files go as attachments rather than to storage — at a few ads a week that is
 * simpler and cheaper than wiring a bucket.
 */
export function AdvertiseForm() {
  const [state, setState] = useState<"idle" | "sending" | "sent" | "error">("idle");
  const [error, setError] = useState("");

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setState("sending");
    setError("");
    try {
      const res = await fetch("/api/advertise", {
        method: "POST",
        body: new FormData(e.currentTarget),
      });
      if (!res.ok) throw new Error((await res.json()).error ?? `HTTP ${res.status}`);
      setState("sent");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong");
      setState("error");
    }
  }

  if (state === "sent") {
    return (
      <div className="mt-3 rounded-xl border border-emerald-200 bg-emerald-50 p-5 text-sm">
        <p className="text-base font-semibold text-emerald-900">Got it 🎉</p>
        <p className="mt-1 text-emerald-800">
          I&apos;ll match your payment and put the ad live, usually within {SITE.ads.reviewHours}{" "}
          hours. You&apos;ll get an email either way.
        </p>
      </div>
    );
  }

  return (
    <form onSubmit={onSubmit} className="mt-3 grid gap-4">
      {FIELDS.map((f) => (
        <label key={f.name} className="grid gap-1.5">
          <span className="text-sm font-medium text-neutral-700">
            {f.label}
            {f.required ? <span className="text-orange-500"> *</span> : null}
          </span>
          <input
            name={f.name}
            type={f.type ?? "text"}
            required={f.required}
            placeholder={f.placeholder}
            className="h-10 rounded-lg border border-neutral-200 px-3 text-sm outline-none focus:ring-2 focus:ring-neutral-900/10"
          />
        </label>
      ))}

      <label className="grid gap-1.5">
        <span className="text-sm font-medium text-neutral-700">
          Square banner<span className="text-orange-500"> *</span>
        </span>
        <span className="text-xs text-neutral-500">
          1:1 PNG, JPG or WebP, under 2 MB — this is the tile everyone sees.
        </span>
        <input
          name="banner"
          type="file"
          accept="image/png,image/jpeg,image/webp"
          required
          className="text-sm file:mr-3 file:rounded-lg file:border-0 file:bg-neutral-900 file:px-3 file:py-2 file:text-sm file:text-white"
        />
      </label>

      <label className="grid gap-1.5">
        <span className="text-sm font-medium text-neutral-700">
          Payment screenshot<span className="text-orange-500"> *</span>
        </span>
        <span className="text-xs text-neutral-500">
          The UPI success screen — I match it against the payment before going live.
        </span>
        <input
          name="proof"
          type="file"
          accept="image/png,image/jpeg,image/webp"
          required
          className="text-sm file:mr-3 file:rounded-lg file:border-0 file:bg-neutral-900 file:px-3 file:py-2 file:text-sm file:text-white"
        />
      </label>

      <label className="flex items-start gap-2 text-sm text-neutral-600">
        <input name="authorised" type="checkbox" required className="mt-1" />
        I confirm I&apos;m authorised to advertise this company or brand.
      </label>

      {state === "error" ? (
        <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
          {error}. You can also email {SITE.contactEmail} directly.
        </p>
      ) : null}

      <button
        type="submit"
        disabled={state === "sending"}
        className="h-10 rounded-lg bg-orange-500 font-medium text-white transition hover:bg-orange-600 disabled:opacity-60"
      >
        {state === "sending" ? "Sending…" : "Submit for review"}
      </button>
    </form>
  );
}
