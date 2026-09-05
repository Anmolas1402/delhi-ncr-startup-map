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
 *
 * ── Two passes, because the map is not the territory ───────────────────────
 * Listening only to mapped companies has an obvious hole: the whole reason to
 * read hiring posts is to reach companies the crawlers missed, and a company
 * that is not on the map cannot be in the filter.
 *
 * So `--mode=discover` drops the company filter and narrows on the author
 * instead — headlines containing "founder", "co-founder", "we're hiring" and
 * so on, which an agency recruiter's headline does not carry. It is less
 * precise than the mapped pass and screenHrPost throws more of it away.
 *
 * Its more valuable output is not the roles. Any employer that appears in a
 * kept post and is *not* on the map is written to candidates.json — a list of
 * companies hiring in NCR that the pipeline has never seen. That is the loop
 * that grows the map, and nothing else in this repo does it.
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
const MODE = arg("mode", "map"); // "map" = mapped companies, "discover" = anyone in-house
const INDUSTRIES = (arg("industries", "") || "").split(",").filter(Boolean).map(Number);

/**
 * Headline signals for someone hiring into their own company. Deliberately not
 * "talent acquisition" or "recruiter" — those are the headlines this is trying
 * to avoid.
 */
/** The actor rejects more than 20 names in authorsCompanies, so the mapped
 *  pass runs in batches and the budget is divided between them. */
const COMPANIES_PER_RUN = 20;

const NCR_QUERIES = ["hiring Gurgaon", "hiring Noida", "hiring Delhi NCR"];

const IN_HOUSE_KEYWORDS = "founder, co-founder, ceo, cto, hiring manager, people ops, head of people";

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

/** Everything already mapped, for deciding what counts as a new employer. */
const known = new Set(companies.map((c) => c.name.toLowerCase().replace(/[^a-z0-9]/g, "")));

console.log(
  MODE === "discover"
    ? `discovery pass: in-house authors anywhere in NCR, window: last ${SINCE}`
    : `${names.length} mapped companies (startup-tier, hiring), window: last ${SINCE}`,
);

if (DRY) {
  // The actor bills $0.002 a post and $0.001 for a query that returns nothing.
  // The second number is the one that surprises people: most companies will
  // have no hiring post in any given week.
  // In map mode each company name is a query that can come back empty; in
  // discovery mode there are only the three city queries.
  const queries = MODE === "discover" ? 3 : names.length;
  const floor = queries * 0.001;
  console.log(`\nposts cost $0.002 each; a query with no results still costs $0.001`);
  console.log(`queries this run: ${queries}`);
  console.log(`empty-query floor if none of them return a post: $${floor.toFixed(2)}`);
  console.log(`spend cap sent to Apify: $${BUDGET.toFixed(2)}`);
  console.log(`\nworst case this run: ~$${Math.min(floor + BUDGET, BUDGET).toFixed(2)}`);
  console.log("dry run: nothing fetched");
  process.exit(0);
}

const ACTOR = "harvestapi~linkedin-post-search";

const api = (path, init) =>
  fetch(`https://api.apify.com/v2/${path}`, {
    ...init,
    headers: { Authorization: `Bearer ${TOKEN}`, "Content-Type": "application/json", ...init?.headers },
  });

/** One actor run, start to dataset. Returns the items it produced. */
async function runOnce(input, budget, label) {
  const start = await api(`acts/${ACTOR}/runs?maxTotalChargeUsd=${budget}`, {
    method: "POST",
    body: JSON.stringify(input),
  });
  if (!start.ok) {
    console.error(`${label}: failed to start — HTTP ${start.status} ${await start.text()}`);
    if (start.status === 401) console.error("Run `node scripts/check-apify.mjs` for a full diagnosis.");
    return { items: [], spent: 0 };
  }
  const { data: run } = await start.json();

  let info = run;
  const deadline = Date.now() + 12 * 60_000;
  while (!["SUCCEEDED", "FAILED", "ABORTED", "TIMED-OUT"].includes(info.status)) {
    if (Date.now() > deadline) {
      console.error(`${label}: still running after 12 minutes; moving on`);
      break;
    }
    await new Promise((r) => setTimeout(r, 10_000));
    const res = await api(`actor-runs/${run.id}`);
    if (!res.ok) continue;
    ({ data: info } = await res.json());
  }

  if (!info.defaultDatasetId) return { items: [], spent: info.usageTotalUsd ?? 0 };
  const res = await api(`datasets/${info.defaultDatasetId}/items?clean=true&format=json`);
  const items = res.ok ? await res.json() : [];
  const spent = info.usageTotalUsd ?? 0;
  console.log(`  ${label}: ${items.length} posts, $${spent.toFixed(4)}`);
  return { items, spent };
}

const batches =
  MODE === "discover"
    ? [null]
    : Array.from({ length: Math.ceil(names.length / COMPANIES_PER_RUN) }, (_, i) =>
        names.slice(i * COMPANIES_PER_RUN, (i + 1) * COMPANIES_PER_RUN),
      );

const perRun = BUDGET / batches.length;
console.log(`${batches.length} run(s), $${perRun.toFixed(3)} each\n`);

const items = [];
let spent = 0;
for (const [i, batch] of batches.entries()) {
  const input = {
    // Measured: with a bare "hiring" query, 25 of 50 returned posts were
    // rejected as not-NCR. authorsCompanies filters on where the *author*
    // works, not where the role is, so an NCR company's Bangalore opening
    // comes back and is paid for. The city goes in the query for both modes.
    searchQueries: NCR_QUERIES,
    ...(MODE === "discover"
      ? {
          authorKeywords: IN_HOUSE_KEYWORDS,
          ...(INDUSTRIES.length ? { authorsIndustryId: INDUSTRIES } : {}),
        }
      : { authorsCompanies: batch }),
    postedLimit: SINCE,
    sortBy: "date",
    maxPosts: Math.max(1, Math.floor(perRun / 0.002)),
    // 82% of posts in the sample carried an email, phone or link in the body.
    // Comments cost the same $0.002 each to recover the rest.
    scrapeComments: false,
    scrapeReactions: false,
  };
  const label = MODE === "discover" ? "discovery" : `batch ${i + 1}/${batches.length}`;
  const out = await runOnce(input, perRun, label);
  items.push(...out.items);
  spent += out.spent;
}

console.log(`\nfetched ${items.length} posts, spent $${spent.toFixed(4)}`);

/**
 * The actor's post item has no company field — only the author's name and
 * headline. Asking for one means `profileScraperMode: "main"`, billed as a
 * second $0.002 event per post, which doubles the cost of the whole pass.
 *
 * So the employer is recovered from what the post already contains, free.
 * Measured on the 120-post sample:
 *
 *   headline "… at Tensech"           23 / 120  (19%)
 *   corporate email domain            61 / 120  (51%)
 *
 * The headline was the only signal used at first, and it is the weaker one by
 * a wide margin — Indian LinkedIn headlines are keyword walls ("HR Recruiter |
 * Talent Acquisition | Screening & Hiring") far more often than "Role at
 * Company". The apply email is the better source precisely because a hiring
 * post has to carry a way to apply, and that address is usually at the
 * employer's own domain.
 *
 * This matters more than a percentage: a post with no employer can neither
 * match a mapped company nor become a candidate, so it is dropped entirely
 * downstream. Before this, every post in the pool had a blank company and the
 * whole pass was contributing nothing to the site.
 */

/** Mail hosts, not employers. An address here says nothing about who is hiring. */
const MAILBOX_DOMAIN =
  /^(gmail|googlemail|yahoo|ymail|outlook|hotmail|live|msn|icloud|me|aol|proton(mail)?|zoho(mail)?|rediff(mail)?|mail|email|inbox|yandex)\./i;

/** Link shorteners and form hosts — the destination, never the employer. */
const NOT_AN_EMPLOYER_HOST =
  /(lnkd\.in|linkedin\.com|bit\.ly|tinyurl|forms?\.gle|docs\.google|typeform|lever\.co|greenhouse\.io|ashbyhq|workable|keka|darwinbox|smartrecruiters|naukri|indeed|internshala|wellfound|angel\.co|notion\.(so|site)|airtable)/i;

/** "hr-hyre.com" -> "Hyre"; "tensech.com" -> "Tensech". */
function nameFromDomain(domain) {
  const base = domain
    .replace(/^(www|mail|careers?|jobs?|apply|hr|recruit(ing|ment)?)[-.]/i, "")
    .split(".")[0]
    .replace(/[-_]+/g, " ")
    .trim();
  if (base.length < 3 || base.length > 30) return "";
  return base.replace(/\b[a-z]/g, (m) => m.toUpperCase());
}

function companyFromHeadline(headline = "") {
  const m =
    headline.match(/\bat\s+([A-Z][\w&.'-]*(?:\s+[A-Z][\w&.'-]*){0,3})/) ??
    headline.match(/@\s*([A-Z][\w&.'-]*(?:\s+[A-Z][\w&.'-]*){0,3})/);
  return m ? m[1].trim().replace(/\s+(Pvt|Ltd|Inc)\.?$/i, "").replace(/[.,;:'"-]+$/, "") : "";
}

/**
 * Best guess at who is actually hiring, cheapest reliable signal first.
 * Returns "" when nothing in the post identifies an employer, which is an
 * honest answer — inventing a name from a keyword-wall headline would put a
 * company on the map that never said it was hiring.
 */
function employerOf(headline, parsed) {
  const fromHeadline = companyFromHeadline(headline);
  if (fromHeadline) return fromHeadline;

  const domain = (parsed.email ?? "").split("@")[1];
  if (domain && !MAILBOX_DOMAIN.test(domain) && !NOT_AN_EMPLOYER_HOST.test(domain)) {
    const name = nameFromDomain(domain);
    if (name) return name;
  }

  if (parsed.applyUrl && !NOT_AN_EMPLOYER_HOST.test(parsed.applyUrl)) {
    try {
      const name = nameFromDomain(new URL(parsed.applyUrl).hostname);
      if (name) return name;
    } catch {
      /* not a parseable URL; no employer from it */
    }
  }
  return "";
}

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
    company: employerOf(author, verdict.parsed),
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

/* ---------- employers nobody has mapped yet ---------- */
const candPath = join(outDir, "candidates.json");
const cand = new Map(
  (existsSync(candPath) ? JSON.parse(readFileSync(candPath, "utf8")) : []).map((c) => [c.key, c]),
);
let newNames = 0;
for (const k of kept) {
  const name = (k.company ?? "").trim();
  if (!name) continue;
  const key = name.toLowerCase().replace(/[^a-z0-9]/g, "");
  if (!key || known.has(key)) continue;
  const prev = cand.get(key);
  cand.set(key, {
    key,
    name,
    seen: (prev?.seen ?? 0) + 1,
    lastSeen: k.postedAt,
    example: prev?.example ?? k.postUrl,
  });
  if (!prev) newNames++;
}
writeFileSync(candPath, JSON.stringify([...cand.values()].sort((a, b) => b.seen - a.seen), null, 2) + "\n");
console.log(`unmapped employers: ${cand.size} known (${newNames} first seen this run) -> ${candPath.replace(root + "/", "")}`);
console.log(`spent: $${spent.toFixed(4)}`);
