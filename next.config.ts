import type { NextConfig } from "next";

/**
 * STATIC_EXPORT=1 is the Cloudflare build (scripts/build-cf.mjs).
 *
 * The site is served from Workers static assets so that no page view ever runs
 * the worker: on the free plan a worker gets 10 ms of CPU per request, and
 * serving the homepage through Next's runtime meant parsing a 34.5 MB cache
 * entry — 79 ms locally. As plain files they cost no CPU at all. Only /api/*
 * reaches the worker (worker/index.ts).
 *
 * Without the flag this is the ordinary server build, unchanged.
 */
const staticExport = process.env.STATIC_EXPORT === "1";

const nextConfig: NextConfig = {
  // The floating dev badge sits exactly where the byline goes, so it obscures
  // it while working locally. It never ships to production anyway.
  devIndicators: false,
  ...(staticExport && {
    output: "export",
    // There is no image optimiser without a server; ship the files as-is.
    images: { unoptimized: true },
  }),
};

export default nextConfig;
