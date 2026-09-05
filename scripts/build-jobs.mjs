/**
 * Turns the raw LinkedIn job rows into data/jobs.json — a slug -> roles index
 * the company pages render directly, so a visitor sees the actual open roles
 * instead of being punted to a Google search.
 *
 *   node scripts/build-jobs.mjs
 */
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");

// The classifier is TypeScript; run this script with `npx tsx` so it loads.
const { functionOf, seniorityOf, specialtyOf, isRemote } = await import(join(root, "lib/classify.ts"));
const jobs = JSON.parse(readFileSync(join(root, "scripts/raw/linkedin/jobs.json"), "utf8"));
const companies = JSON.parse(readFileSync(join(root, "data/companies.json"), "utf8"));

/**
 * Career-page roles come from two collectors: REST boards (fetch-ats-jobs.mjs)
 * and the JS-only boards that need a browser (fetch-spa-jobs.mjs).
 */
const atsJobs = {};
for (const f of ["scripts/raw/ats-jobs.json", "scripts/raw/spa-jobs.json"]) {
  const p = join(root, f);
  if (!existsSync(p)) continue;
  for (const [slug, list] of Object.entries(JSON.parse(readFileSync(p, "utf8")))) {
    atsJobs[slug] = [...(atsJobs[slug] ?? []), ...list];
  }
}

/**
 * Internshala listings split two ways. Where the employer is already a company
 * on the map, the role joins that company's page. The rest are overwhelmingly
 * tiny consultancies and one-person agencies — adding them as companies would
 * undo the tiering work, so they are kept aside for the standalone jobs board.
 */
const internshalaPath = join(root, "scripts/raw/internshala.json");
const internshala = existsSync(internshalaPath)
  ? JSON.parse(readFileSync(internshalaPath, "utf8"))
  : [];

const adzunaPath = join(root, "scripts/raw/adzuna.json");
const adzuna = existsSync(adzunaPath) ? JSON.parse(readFileSync(adzunaPath, "utf8")) : [];

const hrPostsPath = join(root, "scripts/raw/posts/hr-posts.json");
const hrPosts = existsSync(hrPostsPath) ? JSON.parse(readFileSync(hrPostsPath, "utf8")) : [];

const careersPath = join(root, "scripts/raw/careers.json");
const careers = existsSync(careersPath)
  ? new Map(JSON.parse(readFileSync(careersPath, "utf8")).map((r) => [r.slug, r]))
  : new Map();

const slugify = (s) =>
  s.toLowerCase().replace(/&/g, " and ").replace(/['’.]/g, "")
   .replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

// Match on slug, since that's how the LinkedIn company name became a page.
const bySlug = new Map(companies.map((c) => [c.slug, c]));

/** "2 weeks ago" -> hours old. Used for sorting and for dating the posting. */
const ageRank = (s = "") => {
  const n = parseInt(s, 10) || 0;
  if (/hour|minute/i.test(s)) return n;
  if (/day/i.test(s)) return n * 24;
  if (/week/i.test(s)) return n * 24 * 7;
  if (/month/i.test(s)) return n * 24 * 30;
  return 1e6;
};

/**
 * LinkedIn reports age relative to scrape time ("2 weeks ago"). Storing that
 * string freezes it — a month later the page still claims "2 weeks ago" while
 * the role is six weeks old. Convert to an absolute date once, here, and let
 * the UI compute age at render.
 */
const scrapedAt = Date.now();
const postedDate = (rel) => {
  const hours = ageRank(rel);
  if (hours >= 1e6) return undefined;
  return new Date(scrapedAt - hours * 36e5).toISOString().slice(0, 10);
};

const index = {};
let matched = 0;
for (const j of jobs) {
  const slug = slugify(j.companyName);
  if (!bySlug.has(slug)) continue;
  matched++;
  (index[slug] ??= []).push({
    title: j.jobTitle,
    url: j.jobUrl,
    location: (j.location || "").replace(/, India$/, ""),
    posted: j.postedTime || "",
    postedAt: postedDate(j.postedTime),
    type: j.contractType && j.contractType !== "Not Applicable" ? j.contractType : undefined,
    level: j.experienceLevel && j.experienceLevel !== "Not Applicable" ? j.experienceLevel : undefined,
    source: "linkedin",
  });
}

// Roles straight from the company's own board. These are more authoritative
// than LinkedIn, so they are added first and win the dedupe below.
let fromCareers = 0;
for (const [slug, list] of Object.entries(atsJobs)) {
  if (!bySlug.has(slug)) continue;
  fromCareers += list.length;
  // Career-page roles carry no date; treat them as current since we just
  // fetched them from the company's own live board.
  const today = new Date().toISOString().slice(0, 10);
  index[slug] = [
    ...list.map((j) => ({ ...j, posted: "", postedAt: today })),
    ...(index[slug] ?? []),
  ];
}

/** Employer name -> company slug, ignoring the Pvt/Ltd/LLP noise. */
const stripSuffix = (n = "") =>
  n.replace(/\s*(pvt\.?|private|ltd\.?|limited|llp|inc\.?|technologies|solutions|india)\s*/gi, " ").trim();
const employerIndex = new Map(companies.map((c) => [slugify(stripSuffix(c.name)), c.slug]));

const standalone = [];

let adzunaMatched = 0;
for (const r of adzuna) {
  const role = {
    title: r.title,
    url: r.url,
    location: (r.location ?? "").replace(/, (Haryana|Uttar Pradesh|Delhi|India)$/, "") || "Delhi NCR",
    posted: "",
    postedAt: r.postedAt,
    salary: r.salary,
    type: r.contract === "full_time" ? "Full-time" : r.contract === "part_time" ? "Part-time" : undefined,
    source: "adzuna",
  };
  const slug = employerIndex.get(slugify(stripSuffix(r.company ?? "")));
  if (slug) {
    adzunaMatched++;
    (index[slug] ??= []).push(role);
  } else {
    standalone.push({ ...role, company: r.company });
  }
}

/**
 * Hiring posts written by people at mapped companies. These carry no listing
 * URL of their own -- the apply route is an email, a phone number or a link
 * inside the post -- so the post itself is the destination.
 */
let hrMatched = 0;
for (const r of hrPosts) {
  if (!r.title) continue; // a post with no parseable role is not a listing
  const role = {
    title: r.title,
    url: r.applyUrl || r.postUrl,
    location: r.location ?? "Delhi NCR",
    posted: "",
    postedAt: r.postedAt,
    salary: r.salary,
    source: "linkedin-post",
  };
  const slug = employerIndex.get(slugify(stripSuffix(r.company ?? "")));
  if (slug) {
    hrMatched++;
    (index[slug] ??= []).push(role);
  } else if (r.company) {
    standalone.push({ ...role, company: r.company });
  }
}

let internshalaMatched = 0;
for (const r of internshala) {
  const role = {
    title: r.title,
    url: r.url,
    location: r.location ?? "Delhi NCR",
    posted: r.posted ?? "",
    postedAt: new Date().toISOString().slice(0, 10),
    salary: r.stipend,
    type: r.kind === "internship" ? "Internship" : "Full-time",
    source: "internshala",
  };
  const slug = employerIndex.get(slugify(stripSuffix(r.company ?? "")));
  if (slug) {
    internshalaMatched++;
    (index[slug] ??= []).push(role);
  } else {
    standalone.push({ ...role, company: r.company });
  }
}

for (const slug of Object.keys(index)) {
  // LinkedIn reposts the same role under several ids; collapse by title+location.
  const uniq = new Map();
  for (const j of index[slug]) {
    // Same role posted to both sources: keep the company's own listing.
    const k = j.title.toLowerCase().replace(/[^a-z0-9]/g, "");
    const prev = uniq.get(k);
    if (!prev) uniq.set(k, j);
    else if (prev.source === "linkedin" && j.source === "careers") uniq.set(k, j);
    else if (prev.source === j.source && ageRank(j.posted) < ageRank(prev.posted)) uniq.set(k, j);
  }
  index[slug] = [...uniq.values()]
    .map((j) => {
      const fn = functionOf(j.title);
      const remote = isRemote(j.title, j.location) || undefined;
      return { ...j, fn, specialty: specialtyOf(j.title, fn), level: seniorityOf(j.title, j.level), remote };
    })
    .sort(
      (a, b) =>
        (a.source === "careers" ? 0 : 1) - (b.source === "careers" ? 0 : 1) ||
        ageRank(a.posted) - ageRank(b.posted),
    );
}

// Keep openJobs honest: it should equal what the page actually lists.
for (const c of companies) {
  const n = index[c.slug]?.length ?? 0;
  c.openJobs = n || undefined;
  c.hiring = n > 0;
  const found = careers.get(c.slug);
  if (found?.careers) c.careersUrl = found.careers;
}
writeFileSync(join(root, "data/companies.json"), JSON.stringify(companies, null, 2) + "\n");
writeFileSync(join(root, "data/jobs.json"), JSON.stringify(index, null, 2) + "\n");
/**
 * Standalone roles get classified too.
 *
 * They were written straight through, so 1,919 of the board's 4,125 roles --
 * every listing whose employer is not on the map -- carried no function and no
 * seniority. The field and level filters could not reach them, and each one
 * rendered as "Other". They are half the board; they were invisible to every
 * filter on it.
 */
const classifiedStandalone = standalone.map((j) => {
  const fn = functionOf(j.title);
  const remote = isRemote(j.title, j.location) || undefined;
      return { ...j, fn, specialty: specialtyOf(j.title, fn), level: seniorityOf(j.title, j.level), remote };
});
writeFileSync(join(root, "data/open-jobs.json"), JSON.stringify(classifiedStandalone, null, 2) + "\n");

const roles = Object.values(index).flat();
console.log(`LinkedIn jobs matched: ${matched} of ${jobs.length}`);
console.log(`careers-page roles added: ${fromCareers}`);
if (hrPosts.length) console.log(`hiring posts: ${hrPosts.length} in pool, ${hrMatched} matched to a company`);
console.log(`after dedupe: ${roles.length} roles across ${Object.keys(index).length} companies`);
console.log(`  from company careers pages: ${roles.filter((r) => r.source === "careers").length}`);
console.log(`  from LinkedIn: ${roles.filter((r) => r.source === "linkedin").length}`);
console.log(`companies with a real careers link: ${companies.filter((c) => c.careersUrl).length}`);
console.log(`adzuna: ${adzunaMatched} matched to a company`);
console.log(`internshala: ${internshalaMatched} matched to a company`);
console.log(`standalone (no company page): ${standalone.length}`);
console.log(`  with a stipend/salary: ${[...roles, ...standalone].filter((r) => r.salary).length}`);
const fnCounts = roles.reduce((a, r) => ((a[r.fn] = (a[r.fn] ?? 0) + 1), a), {});
console.log(`roles by function: ${JSON.stringify(fnCounts)}`);
