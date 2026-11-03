/**
 * Builds the site for Cloudflare: a static export in out/, served as Workers
 * static assets, plus worker/index.ts for the four form endpoints.
 *
 * A static export cannot contain POST route handlers, so those four routes are
 * moved out of app/ for the duration of the build and put back afterwards —
 * including when the build fails. The worker imports the same files, so the
 * logic exists once and the ordinary `next build` still serves them itself.
 *
 * Then it checks the two Workers static-assets limits that would otherwise
 * only surface as a failed deploy.
 */
import { execSync } from "node:child_process";
import { existsSync, mkdirSync, readdirSync, renameSync, rmSync, statSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const root = new URL("..", import.meta.url).pathname;
const POST_ROUTES = ["submit", "subscribe", "unsubscribe", "advertise"];
const stash = join(root, ".cf-api-stash");

// Free-plan limits for Workers static assets.
const MAX_FILES = 20_000;
const MAX_FILE_BYTES = 25 * 1024 * 1024;

function restore() {
  for (const r of POST_ROUTES) {
    const from = join(stash, r);
    if (existsSync(from)) renameSync(from, join(root, "app/api", r));
  }
  if (existsSync(stash)) rmSync(stash, { recursive: true });
}

// A previous run that died mid-build leaves the routes stashed; put them back
// before anything else so they are never lost.
restore();

mkdirSync(stash, { recursive: true });
for (const r of POST_ROUTES) renameSync(join(root, "app/api", r), join(stash, r));

for (const sig of ["SIGINT", "SIGTERM"]) {
  process.on(sig, () => {
    restore();
    process.exit(1);
  });
}

try {
  rmSync(join(root, "out"), { recursive: true, force: true });
  execSync("npx next build", {
    cwd: root,
    stdio: "inherit",
    env: { ...process.env, STATIC_EXPORT: "1" },
  });
} finally {
  restore();
}

/**
 * Each company page exports five files, and 4,680 companies came to 23,479
 * files against the free plan's 20,000. Three of the five are prefetch
 * segments (`__next._tree`, `__next…__PAGE__`, `__next._full`). Company links
 * are `prefetch={false}`, and checked in wrangler dev a click fetches only
 * `<slug>.txt` — so the segments are never requested and are dropped here,
 * leaving `<slug>.html` and `<slug>.txt`. That roughly halves the count and
 * leaves room for the company list to keep growing.
 */
const companyDir = join(root, "out/company");
let pruned = 0;
for (const name of readdirSync(companyDir)) {
  const dir = join(companyDir, name);
  if (!statSync(dir).isDirectory()) continue;
  for (const f of readdirSync(dir)) {
    if (f.startsWith("__next.") && f.endsWith(".txt")) {
      rmSync(join(dir, f));
      pruned++;
    }
  }
  if (readdirSync(dir).length === 0) rmSync(dir, { recursive: true });
}
console.log(`\npruned ${pruned} company prefetch segment files`);

/**
 * /api/stats is exported as a bare file with no extension, so it would go out
 * with no content type. The portfolio fetches it cross-origin for its live
 * numbers and was being blocked by CORS; both are fixed here.
 */
// /data/*.json back the live board; the daily refresh redeploys them, so a
// short max-age plus ETag revalidation keeps repeat visits cheap without
// serving a stale board for long.
writeFileSync(
  join(root, "out/_headers"),
  `/api/stats
  Content-Type: application/json; charset=utf-8
  Access-Control-Allow-Origin: *
  Cache-Control: public, max-age=600
/data/*
  Cache-Control: public, max-age=300, must-revalidate
`,
);

let files = 0;
const oversize = [];
(function walk(dir) {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    const s = statSync(p);
    if (s.isDirectory()) walk(p);
    else {
      files++;
      if (s.size > MAX_FILE_BYTES) oversize.push(`${p.slice(root.length)} (${(s.size / 1048576).toFixed(1)} MiB)`);
    }
  }
})(join(root, "out"));

console.log(`\nout/: ${files} files (limit ${MAX_FILES})`);
if (files > MAX_FILES || oversize.length) {
  if (files > MAX_FILES) console.error(`Too many files for Workers static assets: ${files} > ${MAX_FILES}`);
  for (const o of oversize) console.error(`Over the 25 MiB per-file limit: ${o}`);
  process.exit(1);
}

