# Project context

Working notes for the Delhi NCR Startup Map. Written so a new session — or a
future you — can pick this up without re-deriving anything. `README.md` covers
how to run things; this covers *why things are the way they are*.

Last updated: 4 Sep 2026

---

## What this is

An interactive map + jobs board for startups hiring across Delhi NCR, modelled
on [bangalorestartupmap.com](https://bangalorestartupmap.com) but with an
automated pipeline instead of hand entry.

**Live:** https://delhi-ncr-startup-map.vercel.app
**Repo:** https://github.com/Anmolas1402/delhi-ncr-startup-map (private)

**The bet:** the differentiator is *place* + *live hiring data*. Nobody else can
tell you what's being built in Sector 62 Noida, or which of those companies is
hiring today.

---

## Current state

| | |
|---|---|
| Companies | **1,279** (678 startup tier, 601 other, 13 VCs) |
| Roles on company pages | **1,963** |
| Standalone roles (employer not on the map) | 1,392 |
| **Jobs board total** | **3,355** |
| Roles with salary/stipend | 210 |
| Companies with a careers-page link | 889 |
| Funding rounds | 344 across 155 companies |
| Verified map pins | 268 · approximate 1,011 |

Roles by source: LinkedIn 1,681 · Adzuna 1,221 · Internshala 355 · career pages 98.

---

## Pages

| Route | What |
|---|---|
| `/` | Map + grid, filters, news panel, sponsor strip, byline |
| `/jobs` | Jobs board — field/level/age/salary chips, 3,355 roles |
| `/company/[slug]` | 1,279 static pages: roles, funding history, news, address |
| `/advertise` | UPI payment + ad submission form |
| `/submit` | Company submission |

---

## Architecture

Next.js 16 App Router + Tailwind v4 + Leaflet. **No database** — `data/*.json`
is committed and read at build time, so every page is static.

```
data/companies.json   the map + directory
data/jobs.json        slug -> roles for companies on the map
data/open-jobs.json   roles whose employer is NOT on the map
data/funding.json     slug -> funding history
data/news.json        homepage news feed
data/sponsors.json    paid slots (hand-edited)
```

All generated except `sponsors.json`. Never hand-edit the rest — change the
inputs and re-run the build scripts.

### Two-tier companies

`tier: "startup" | "company"`. Hiring is a good liveness signal but a poor
startup signal — hair clinics and audit firms post jobs too. The UI shows the
startup tier by default with a "+ Non-startups" toggle.

Rules (org type, headcount, founding year, industry, name patterns) plus
**`scripts/overrides.json`** for hand corrections. Rules can't catch every
consultancy; the override file is the escape hatch.

### Two-tier pins

`approx: true` means a city-level guess. LinkedIn returns a company's *global*
HQ (Bacardi → Bermuda, Accenture India → Bengaluru), so those are anchored to a
city centroid computed from the 268 Maps-verified points, with deterministic
scatter. Approximate pins render **hollow**, show `Gurugram~`, and say so on the
detail page. Never present a guess as verified.

### Standalone jobs

Only 37 of 269 Internshala employers and 161 of 649 Adzuna employers matched a
mapped company. The rest are micro-agencies ("ALL MAN", "Positive Mantra
Consulting") — adding them as map companies would undo the tiering, so their
listings go to `open-jobs.json` and surface on `/jobs` only.

---

## Pipeline

```bash
node scripts/build-from-linkedin.mjs   # raw -> companies.json
npx tsx scripts/build-jobs.mjs         # jobs.json (needs tsx: imports lib/classify.ts)
node scripts/fetch-news.mjs            # news.json + funding.json
```

| Script | Does | Cost |
|---|---|---|
| `fetch-linkedin.mjs` | 24h delta via Apify REST, hard spend cap | **paid** |
| `fetch-adzuna.mjs` | Adzuna API, 5 NCR cities | free |
| `fetch-internshala.mjs` | Internshala scrape — the only source with stipends | free |
| `discover-careers.mjs` | Crawls company sites for careers pages + ATS slugs | free |
| `fetch-ats-jobs.mjs` | Greenhouse/Lever/Ashby/Workable/Recruitee/SmartRecruiters | free |
| `fetch-spa-jobs.mjs` | Headless Chromium for JS-only boards (Keka, Darwinbox) | free |
| `fetch-archive.mjs` | Entrackr sitemaps + Inc42 API → 13,115 articles | free |
| `fetch-news.mjs` | RSS + archive → news feed and funding history | free |
| `validate-jobs.mjs` | Verifies roles are still open; rolling batch of 400 | free |
| `build-from-linkedin.mjs` · `build-jobs.mjs` · `build-data.mjs` | Merge, filter, tier, classify | free |

---

## Daily refresh

`.github/workflows/refresh.yml` — 08:00 IST daily, on GitHub's servers, laptop
irrelevant. Validate → Internshala → Adzuna → career pages → LinkedIn → rebuild
→ sanity check → commit → Vercel redeploys.

**Secrets required:** `APIFY_TOKEN`, `ADZUNA_APP_ID`, `ADZUNA_APP_KEY`.

The sanity check fails the run if companies or roles drop below 500, so a broken
scrape can't overwrite good data with an empty file.

### ⚠️ Open issue: Apify 401

The LinkedIn step has failed with `HTTP 401 user-or-token-not-found` on every
run so far, including after the token was rotated on 4 Sep. Everything else
succeeds; the site is running on the free sources alone.

Ruled out: the actor is live and not deprecated, pricing still $0.0007/result,
and the request fails in 90ms at `POST acts/.../runs` — i.e. at authentication,
before any work. So the stored secret is the only suspect.

`scripts/check-apify.mjs` now diagnoses this in five seconds and costs nothing:
it prints the token's *shape* (length, whether trimming changed it, whether the
`apify_api_` prefix is there) before it prints Apify's answer, so a mis-paste is
distinguishable from a dead token. The **Check Apify token** workflow runs it
against the real secret from the Actions tab — twenty seconds instead of the
fifteen-minute round trip through the full refresh.

`fetch-linkedin.mjs` also trims the token now. A secret pasted with a trailing
newline and a genuinely invalid one produce the identical bare 401, which is
most of why this took so long to pin down.

**Next step: mint a fresh token at console.apify.com → Settings → API &
Integrations, store it with `printf %s "apify_api_..." | gh secret set
APIFY_TOKEN` (note `printf`, not `echo` — no trailing newline), then dispatch
Check Apify token to confirm before waiting on a refresh run.**

---

## Costs

Apify free tier is $5/month. Only the LinkedIn step spends anything.

Measured 4 Sep: a 24-hour NCR sweep returned **693 jobs for $0.49**, with 1,338
of 2,158 requests failing to LinkedIn throttling — so 693 is a floor.

| Setting | $/month | After $5 credit |
|---|---|---|
| `--budget=0.90` daily (**current**) | up to $27 | ~₹1,950 worst case, ~₹860 typical |
| `--budget=0.30` every 2 days | $4.50 | **₹0** |
| Daily *full* re-sweep | $54 | rejected — re-downloads everything |

**918+ roles already arrive free** from Adzuna, Internshala and career pages, so
a ₹0 configuration is a real option, not a compromise.

Decided against going national: ~$14–21/sweep, and the map is meaningless at
national zoom. City-by-city instead — each city is its own ~$2 sweep.

---

## Sources: what works, what doesn't

**Works**

- **LinkedIn jobs** via Apify `cheap_scraper/linkedin-job-scraper`, $0.0007/job.
  Returns website, headcount, founding year, industry and description.
- **Adzuna** — free API. 649 listings/sweep, 161 matched to mapped companies.
  Salary coverage in India is poor (3%), despite being good elsewhere.
- **Internshala** — free scrape, no key. **The salary source: 46% have stipends.**
- **Entrackr** — one sitemap per day (3,000+); headlines recover from slugs.
  Their `/wp-json` is Cloudflare-redirected, so use sitemaps.
- **Inc42** — WordPress REST API fully open.
- **Greenhouse / Ashby / Lever / Workable / Recruitee / SmartRecruiters** — public JSON.
- **Keka** — JS-only, needs headless Chromium. Works.

**Doesn't**

- **Startup India / DPIIT** — `api.startupindiahub.org.in` unreachable from
  outside India *and* from this Mac. Even working: 20,745 Delhi entries at
  district-level location only, mostly one-person LLPs.
- **Crunchbase** 403 · **Tracxn** JS SPA · **Wikipedia** covers ~4% (3 of 70).
- **Darwinbox** — renders, but returned no NCR roles from 11 boards.
- **schema.org JobPosting** on careers pages — 1 of 40.
- **Arbeitnow / Remotive** — free, but 1 India job out of 175.
- **LinkedIn HR text posts** — works ($0.002/post) but ~1 in 8 is a real startup
  role; the rest are agencies, domestic staffing and engagement farming.
  `lib/hrpost.ts` filters 120 → 44. Parked: 7× the cost per usable item.

---

## Competitors

**bangalorestartupmap.com** — Supabase, hand-curated, 1,064 companies. Uses
**ISR, not a cron**: pages regenerate every ≤20 min and re-fetch the company's
ATS board live. Her limit: only ~32% of her companies list roles (sampled 19,
6 had jobs) because companies without an ATS board show nothing. Her `?hiring=1`
view shows 1,747 roles across 112 companies. She has funding, investors and
founders — all hand-entered. Ads: ₹5,000/7d via a UPI QR and manual screenshot
verification, no gateway.

**applynest.in** — job-first, student-focused, open API at
`api.applynest.in/api/public/opportunities`. Claims "90+ sources nightly" but
the database holds **467 total, ~17/day**, and `source_url` is blank on 92%.
Their real advantage is the **daily email digest** — the product is the email,
not the site. Fields worth copying: `stipend_or_salary`, `batch`,
`application_deadline`, `eligibility`, `work_mode`.

---

## Bugs found (patterns worth remembering)

**This codebase fails silently.** Every serious bug here looked like success:

1. **`continue-on-error: true` reports a failed step as green.** Hid an Apify
   401 for a whole run — the job passed, spent nothing, fetched nothing. Now
   each source soft-fails into a flag and a final step fails the run by name.
2. **React hydration #418 killed every filter on `/jobs`** while the page looked
   perfect. Relative ages called `Date.now()` during static render, so the
   build-time value differed from the viewer's. Time-relative UI must render
   after mount.
3. **`fetch-news.mjs` read 50 headlines instead of 13,115** and reported "2
   companies got funding" as if that were the answer. An edit hadn't applied.
4. **Node exit code 13** killed `discover-careers.mjs` twice — one hung socket
   left a top-level await pending and the process exited *before* the write.
   Long crawls must checkpoint, never write only at the end.
5. **The archive crawler returned less on 1,500 days than on 60** — a shared
   stop-flag aborted all workers on one transient failure.
6. **Trailing `\b` breaks prefix matches** — "Data Scien**tist**",
   "Engineer**ing**", "TELE-CALLER**S**" all escaped their patterns.
7. **Shell cwd resets between commands.** Several edits silently didn't apply.
   Use absolute paths and verify the edit landed before trusting output.

**Still open:** duplicate funding rounds (₹727 Cr vs ₹727.4 Cr dedupe by exact
digits); tier noise (BCG X, BairesDev); `/submit` logs to console.

---

## What's left

**Blocked on you**
- Fix the **Apify 401** — re-set the secret, then dispatch **Check Apify token**
- `RESEND_API_KEY` in Vercel — without it `/advertise` submissions vanish silently
- Domain (~₹1,000/yr)

**Next up**
- Email or Telegram digest — the retention loop, and the thing ApplyNest gets
  right. The old `opportunity-radar` repo already has a working Telegram bot.
- Free MapTiler key → clean grey basemap (CARTO watermarks keyless tiles)
- ₹300 of Maps geocoding to convert approximate pins to verified

---

## Decisions already made

- Approximate pins are fine, **as long as they're visibly marked**
- Only companies actually hiring — that's the quality filter, not curation taste
- Don't go national — city-by-city instead
- Don't scrape ApplyNest's data; copy the field schema, build from our sources
- No multi-accounting on Apify to dodge the free tier
- Ads stay manual (UPI + screenshot) until volume justifies a gateway
