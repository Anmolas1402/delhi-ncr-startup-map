/**
 * Verifies every listed role is still open, and drops the ones that aren't.
 *
 *   node scripts/validate-jobs.mjs          # check + prune
 *   node scripts/validate-jobs.mjs --dry    # report only
 *
 * This is what makes the board worth returning to. Without it, filled roles sit
 * on the site forever and a visitor who clicks two dead links stops coming back.
 *
 * Free: LinkedIn's public job pages say "no longer accepting applications" once
 * a role closes, and 404 once it is removed. Career-page roles are re-fetched
 * from the company's own board each run, so they self-correct and are skipped.
 *
 * Also expires anything older than MAX_AGE_DAYS regardless — LinkedIn keeps
 * stale postings up, and a four-month-old listing is noise even if the page
 * still loads.
 *
 * Only a slice is checked per run. Verifying all 1,900 roles daily took 11
 * minutes and LinkedIn rate-limited 57% of them into "unknown"; checking the
 * least-recently-verified BATCH_SIZE instead finishes in minutes, gets a much
 * better hit rate at the gentler pace, and still covers everything every few
 * days. Override with --all for a full sweep.
 */
import { readFileSync, writeFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const dry = process.argv.includes("--dry");
const all = process.argv.includes("--all");
const MAX_AGE_DAYS = 45;
const BATCH_SIZE = Number(
  (process.argv.find((a) => a.startsWith("--batch=")) || "").split("=")[1] || 400,
);

const jobs = JSON.parse(readFileSync(join(root, "data/jobs.json"), "utf8"));
const companies = JSON.parse(readFileSync(join(root, "data/companies.json"), "utf8"));

const CLOSED =
  /no longer accepting applications|this job is no longer available|job is closed|position has been filled/i;

const check = async (url) => {
  for (let i = 0; i < 2; i++) {
    try {
      const r = await fetch(url, {
        redirect: "follow",
        signal: AbortSignal.timeout(15000),
        headers: {
          "User-Agent":
            "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
        },
      });
      if (r.status === 404 || r.status === 410) return "gone";
      if (r.status === 429 || r.status >= 500) {
        await new Promise((res) => setTimeout(res, 2000 * (i + 1)));
        continue;
      }
      if (!r.ok) return "unknown";
      return CLOSED.test(await r.text()) ? "closed" : "open";
    } catch {
      await new Promise((res) => setTimeout(res, 1000 * (i + 1)));
    }
  }
  // A network failure is not evidence a role is gone — keep it.
  return "unknown";
};

async function pool(items, n, fn, onTick) {
  const out = [];
  let i = 0;
  const guard = (p, ms) => Promise.race([p, new Promise((r) => setTimeout(() => r("unknown"), ms))]);
  await Promise.all(
    Array.from({ length: n }, async () => {
      while (i < items.length) {
        const idx = i++;
        out[idx] = await guard(fn(items[idx]), 40000);
        onTick?.();
      }
    }),
  );
  return out;
}

const cutoff = Date.now() - MAX_AGE_DAYS * 864e5;
const candidates = [];
let expired = 0;

for (const [slug, list] of Object.entries(jobs)) {
  for (const j of list) {
    if (j.postedAt && new Date(j.postedAt).getTime() < cutoff) {
      j._drop = "expired";
      expired++;
    } else if (j.source === "linkedin") {
      candidates.push({ slug, j });
    }
  }
}

// Never-checked roles first, then whichever was verified longest ago.
candidates.sort(
  (a, b) => (a.j.checkedAt ? Date.parse(a.j.checkedAt) : 0) - (b.j.checkedAt ? Date.parse(b.j.checkedAt) : 0),
);
const toCheck = all ? candidates : candidates.slice(0, BATCH_SIZE);

console.log(`${expired} roles past ${MAX_AGE_DAYS} days — expiring`);
console.log(
  `${toCheck.length} of ${candidates.length} LinkedIn roles to verify this run` +
    (all ? " (--all)" : ` (batch ${BATCH_SIZE})`),
);

let done = 0;
const results = await pool(toCheck, 10, ({ j }) => check(j.url), () => {
  if (++done % 100 === 0) console.log(`  ...${done}/${toCheck.length}`);
});

const tally = { open: 0, closed: 0, gone: 0, unknown: 0 };
const now = new Date().toISOString();
toCheck.forEach(({ j }, i) => {
  const status = results[i] ?? "unknown";
  tally[status]++;
  if (status === "closed" || status === "gone") j._drop = status;
  // Only a definitive answer counts as "checked", so a rate-limited role gets
  // retried on the next run instead of waiting for its turn to come round again.
  if (status !== "unknown") j.checkedAt = now;
});

console.log(`\nverified: ${JSON.stringify(tally)}`);

const cleaned = {};
let kept = 0, dropped = 0;
for (const [slug, list] of Object.entries(jobs)) {
  const live = list.filter((j) => !j._drop);
  dropped += list.length - live.length;
  if (live.length) {
    cleaned[slug] = live.map(({ _drop, ...rest }) => rest);
    kept += live.length;
  }
}

console.log(`kept ${kept}, dropped ${dropped} (${expired} expired, ${tally.closed} closed, ${tally.gone} removed)`);

if (dry) {
  console.log("\n--dry: nothing written");
} else {
  for (const c of companies) {
    const n = cleaned[c.slug]?.length ?? 0;
    c.openJobs = n || undefined;
    c.hiring = n > 0;
  }
  writeFileSync(join(root, "data/jobs.json"), JSON.stringify(cleaned, null, 2) + "\n");
  writeFileSync(join(root, "data/companies.json"), JSON.stringify(companies, null, 2) + "\n");
  console.log(`\nwrote data/jobs.json and data/companies.json`);
}
