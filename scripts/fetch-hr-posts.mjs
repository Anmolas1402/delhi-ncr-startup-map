/**
 * Pulls "we're hiring" text posts written by people *at the companies on the
 * map*, via Apify.
 *
 *   APIFY_TOKEN=xxx node scripts/fetch-hr-posts.mjs
 *   APIFY_TOKEN=xxx node scripts/fetch-hr-posts.mjs --companies=30 --budget=0.20
 *   APIFY_TOKEN=xxx node scripts/fetch-hr-posts.mjs --dry-run   # cost estimate only
 *
 * ── Why it searches by company, not by keyword ─────────────────────────────
 * A broad "hiring Gurgaon" search was tried first and measured on 120 real
 * posts: 41 came from recruitment-agency headlines, 21 were bulk BPO/factory
 * hiring, and only 20 authors were founders or in-house leaders. Filtering
 * that afterwards means paying $0.002 for every post you then throw away —
 * 83% of the spend bought noise.
 *
 * `authorsCompanies` moves the filter to before the invoice. A recruiter at
 * "ABC Staffing" is not an employee of any company on this map, so they never
 * enter the dataset at all. The company list comes from the map itself, so it
 * widens on its own as the map grows.
 *
 * Everything that comes back still goes through screenHrPost — the search
 * narrows *who* posts, not *what* they post, and a real employee still posts
 * referral spam and engagement bait.
 */
import { writeFileSync, existsSync, readFileSync, mkdirSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const { screenHrPost } = await import(join(root, "lib/hrpost.ts"));

const arg = (k, d) => (process.argv.find((a) => a.startsWith(`--${k}=`)) || "").split("=")[1] ?? d;
const DRY = process.argv.includes("--dry-run");
const MAX_COMPANIES = Number(arg("companies", 200));
const BUDGET = Number(arg("budget", 0.4));
const SINCE = arg("since", "week");

const TOKEN = (process.env.APIFY_TOKEN ?? "").trim().replace(/^["']|["']$/g, "");
if (!TOKEN && !DRY) {
  console.error("Missing APIFY_TOKEN. Run with --dry-run to see the cost estimate without it.");
  process.exit(1);
}

/**
 * Companies whose employees are worth listening to: startup-tier, and already
 * known to be hiring. A company with no open roles is unlikely to have someone
 * posting about one, and every name added is a name that can bill.
 */
const companies = JSON.parse(readFileSync(join(root, "data/companies.json"), "utf8"));
const names = companies
  .filter((c) => c.tier !== "company" && c.hiring)
  .sort((a, b) => (b.openJobs ?? 0) - (a.openJobs ?? 0))
  .slice(0, MAX_COMPANIES)
  .map((c) => c.name);

console.log(`${names.length} companies (startup-tier, currently hiring), window: last ${SINCE}`);

if (DRY) {
  // The actor bills $0.002 a post and $0.001 for a query that returns nothing.
  // The second number is the one that surprises people: most companies will
  // have no hiring post in any given week.
  const worstCase = names.length * 0.001 + Math.floor(BUDGET / 0.002) * 0.002;
  console.log(`\nposts cost $0.002 each; a query with no results still costs $0.001`);
  console.log(`empty-query floor if every company returns nothing: $${(names.length * 0.001).toFixed(2)}`);
  console.log(`spend cap sent to Apify: $${BUDGET.toFixed(2)}`);
  console.log(`\nworst case this run: ~$${Math.min(worstCase, BUDGET).toFixed(2)}`);
  console.log("dry run: nothing fetched");
  process.exit(0);
}

const ACTOR = "harvestapi~linkedin-post-search";
const input = {
  searchQueries: ["hiring"],
  authorsCompanies: names,
  postedLimit: SINCE,
  sortBy: "date",
  maxPosts: Math.floor(BUDGET / 0.002),
  // 82% of posts in the sample carried an email, phone or link in the body.
  // Comments cost the same $0.002 each and would more than double the bill to
  // recover the rest.
  scrapeComments: false,
  scrapeReactions: false,
};

const api = (path, init) =>
  fetch(`https://api.apify.com/v2/${path}`, {
    ...init,
    headers: { Authorization: `Bearer ${TOKEN}`, "Content-Type": "application/json", ...init?.headers },
  });

const start = await api(`acts/${ACTOR}/runs?maxTotalChargeUsd=${BUDGET}`, {
  method: "POST",
  body: JSON.stringify(input),
});
if (!start.ok) {
  console.error(`failed to start run: HTTP ${start.status} ${await start.text()}`);
  if (start.status === 401) console.error("Run `node scripts/check-apify.mjs` for a full diagnosis.");
  process.exit(1);
}
const { data: run } = await start.json();
console.log(`run ${run.id} started, spend cap $${BUDGET.toFixed(2)}`);

let info = run;
const deadline = Date.now() + 20 * 60_000;
while (!["SUCCEEDED", "FAILED", "ABORTED", "TIMED-OUT"].includes(info.status)) {
  if (Date.now() > deadline) {
    console.error("run exceeded 20 minutes; giving up on the wait");
    break;
  }
  await new Promise((r) => setTimeout(r, 15_000));
  const res = await api(`actor-runs/${run.id}`);
  if (!res.ok) continue;
  ({ data: info } = await res.json());
  console.log(`  ${info.status}`);
}

const res = await api(`datasets/${info.defaultDatasetId}/items?clean=true&format=json`);
const items = await res.json();
console.log(`\nfetched ${items.length} posts`);

/* ---------- screen ---------- */
const reasons = {};
const kept = [];
for (const p of items) {
  const text = p.content ?? p.text ?? "";
  const author = p["author.info"] ?? p.author?.info ?? "";
  const verdict = screenHrPost(text, author, "");
  if (!verdict.keep) {
    reasons[verdict.reason] = (reasons[verdict.reason] ?? 0) + 1;
    continue;
  }
  kept.push({
    ...verdict.parsed,
    company: p["author.company"] ?? p.author?.company ?? "",
    author: p["author.name"] ?? p.author?.name ?? "",
    postUrl: p.linkedinUrl ?? p.url,
    postedAt: p["postedAt.timestamp"]
      ? new Date(p["postedAt.timestamp"]).toISOString().slice(0, 10)
      : new Date().toISOString().slice(0, 10),
  });
}
console.log(`kept ${kept.length}, rejected ${items.length - kept.length}`);
for (const [r, n] of Object.entries(reasons).sort((a, b) => b[1] - a[1])) {
  console.log(`  ${String(n).padStart(3)} ${r}`);
}

/* ---------- merge into a rolling pool, keyed by post URL ---------- */
const outDir = join(root, "scripts/raw/posts");
mkdirSync(outDir, { recursive: true });
const poolPath = join(outDir, "hr-posts.json");
const pool = new Map(
  (existsSync(poolPath) ? JSON.parse(readFileSync(poolPath, "utf8")) : []).map((p) => [p.postUrl, p]),
);
const before = pool.size;
for (const k of kept) if (k.postUrl) pool.set(k.postUrl, k);

// A hiring post goes stale like any other listing; 30 days matches what
// validate-jobs.mjs enforces for the rest of the board.
const cutoff = new Date(Date.now() - 30 * 864e5).toISOString().slice(0, 10);
const fresh = [...pool.values()].filter((p) => (p.postedAt ?? "") >= cutoff);

writeFileSync(poolPath, JSON.stringify(fresh, null, 2) + "\n");
console.log(`\npool: ${fresh.length} posts (${pool.size - before} new, ${pool.size - fresh.length} aged out)`);
console.log(`spent: $${(info.stats?.computeUnits ? "" : "") || ""}${(info.usageTotalUsd ?? 0).toFixed(4)}`);
