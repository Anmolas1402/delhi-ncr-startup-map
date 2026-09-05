/**
 * Finds each mapped company's LinkedIn company page and records the URL.
 *
 *   node scripts/backfill-linkedin-urls.mjs
 *   node scripts/backfill-linkedin-urls.mjs --limit=50        # try a slice
 *   node scripts/backfill-linkedin-urls.mjs --recheck         # re-test misses
 *
 * ── Why this exists ───────────────────────────────────────────────────────
 * The hiring-post actor takes `authorUrls`, which accepts company page URLs and
 * returns what that page posted *or reposted*. That is the only input shape
 * that reaches a company's own hiring announcement — a keyword search over the
 * city misses them, as it missed the Scalup.io post that prompted this. But
 * nothing in the pipeline stores a LinkedIn URL: not the jobs feed, not the
 * company enrichment, not companies.json.
 *
 * ── Why guessing is allowed here ──────────────────────────────────────────
 * A LinkedIn company slug is usually the company name with the punctuation
 * taken out, and unauthenticated requests answer honestly: a real page is 200,
 * an invented one is 404. So candidate slugs can be generated and then
 * *verified*, rather than stored on faith. A guess that 404s is discarded, and
 * only confirmed URLs are written.
 *
 * The output is deliberately separate from companies.json, which is a build
 * artefact and would overwrite anything added to it.
 */
import { writeFileSync, readFileSync, existsSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const arg = (k, d) => (process.argv.find((a) => a.startsWith(`--${k}=`)) || "").split("=")[1] ?? d;
const LIMIT = Number(arg("limit", 0));
const RECHECK = process.argv.includes("--recheck");
const CONCURRENCY = Number(arg("concurrency", 4));

const outPath = join(root, "data/linkedin-urls.json");
const store = existsSync(outPath) ? JSON.parse(readFileSync(outPath, "utf8")) : {};

const companies = JSON.parse(readFileSync(join(root, "data/companies.json"), "utf8"));

/** companyName -> website, from the LinkedIn enrichment we already paid for. */
const websites = new Map();
for (const f of ["companies-01.json", "companies-02.json"]) {
  const p = join(root, "scripts/raw/linkedin", f);
  if (!existsSync(p)) continue;
  for (const c of JSON.parse(readFileSync(p, "utf8"))) {
    if (c.companyWebsite) websites.set(c.companyName, c.companyWebsite);
  }
}

const slugify = (s) =>
  s.toLowerCase().replace(/&/g, "-and-").replace(/['’.]/g, "")
   .replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

/** Legal suffixes LinkedIn slugs almost never carry. */
const stripSuffix = (s) =>
  s.replace(/\s*\b(pvt\.?|private|ltd\.?|limited|inc\.?|llp|llc|corp\.?|co\.?)\b\s*/gi, " ").trim();

/**
 * Slugs worth trying, most likely first. Order matters: the first 200 wins, so
 * a wrong-but-real page earlier in the list would be recorded instead of the
 * right one.
 */
function candidates(company) {
  const name = company.name;
  const out = [
    slugify(stripSuffix(name)),
    slugify(name),
    slugify(stripSuffix(name)).replace(/-/g, ""),
  ];
  const site = websites.get(name);
  if (site) {
    const host = site.replace(/^https?:\/\//, "").replace(/^www\./, "").split("/")[0];
    const base = host.split(".")[0];
    if (base && base.length > 2) out.push(base);
  }
  return [...new Set(out.filter((s) => s && s.length >= 2 && s.length <= 60))];
}

const UA =
  "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120 Safari/537.36";

let throttled = 0;

/** Letters and digits only, so "AB InBev India" and "ab-inbev-india" compare equal. */
const norm = (s) => s.toLowerCase().replace(/[^a-z0-9]/g, "");

/**
 * A 200 proves a page exists, not that it is the right one. `/company/absolute`
 * is a real page; whether it is *our* Absolute is a different question, and a
 * generic one-word name will land on somebody's page every time.
 *
 * The page title is readable without logging in, so it can be checked against
 * the name we were looking for. Verbatim matches are recorded as exact; a
 * containment match (LinkedIn's "Accenture" for our "Accenture services Pvt
 * Ltd") as loose; anything else is treated as the wrong company and discarded.
 */
async function lookup(slug, name) {
  try {
    const res = await fetch(`https://www.linkedin.com/company/${slug}/`, {
      headers: { "user-agent": UA, accept: "text/html" },
      redirect: "follow",
      signal: AbortSignal.timeout(15_000),
    });
    if (res.status === 429 || res.status === 999) {
      throttled++;
      await new Promise((r) => setTimeout(r, 5000));
      return null;
    }
    if (res.status !== 200) return null;

    const title = (await res.text()).match(/<title>([^<]*)/)?.[1]?.replace(/\s*\|\s*LinkedIn\s*$/i, "").trim();
    if (!title) return null;

    const a = norm(title);
    const b = norm(stripSuffix(name));
    if (!a || !b) return null;
    if (a === b) return { title, confidence: "exact" };
    if (a.includes(b) || b.includes(a)) return { title, confidence: "loose" };
    return null;
  } catch {
    return null;
  }
}

const todo = companies.filter((c) => RECHECK || store[c.slug] === undefined);
const work = LIMIT ? todo.slice(0, LIMIT) : todo;
console.log(`${companies.length} companies, ${Object.keys(store).length} already resolved, ${work.length} to try`);

let found = 0;
let missing = 0;
let done = 0;

async function worker(queue) {
  for (;;) {
    const company = queue.shift();
    if (!company) return;
    let hit = null;
    for (const slug of candidates(company)) {
      const match = await lookup(slug, company.name);
      // Polite spacing. LinkedIn answers these fine but there is no reason to
      // be the reason it stops answering.
      await new Promise((r) => setTimeout(r, 250));
      if (match) {
        hit = { url: `https://www.linkedin.com/company/${slug}`, ...match };
        break;
      }
    }
    store[company.slug] = hit;
    hit ? found++ : missing++;
    if (++done % 25 === 0) {
      console.log(`  ${done}/${work.length} — ${found} found, ${missing} not found`);
      writeFileSync(outPath, JSON.stringify(store, null, 2) + "\n");
    }
  }
}

const queue = [...work];
await Promise.all(Array.from({ length: CONCURRENCY }, () => worker(queue)));

writeFileSync(outPath, JSON.stringify(store, null, 2) + "\n");
const resolved = Object.values(store).filter(Boolean).length;
const exact = Object.values(store).filter((v) => v?.confidence === "exact").length;
console.log(`\nfound ${found}, not found ${missing}${throttled ? `, throttled ${throttled}x` : ""}`);
console.log(`${resolved} of ${companies.length} companies now have a LinkedIn URL (${exact} exact, ${resolved - exact} loose) -> data/linkedin-urls.json`);
