# Project context

Working notes for the Delhi NCR Startup Map. Written so a new session (or a
future you) can pick this up without re-deriving anything. `README.md` covers how
to run things; this file covers *why things are the way they are*.

Last updated: 3 Sep 2026

---

## What this is

An interactive map + directory of startups hiring across Delhi NCR, modelled on
[bangalorestartupmap.com](https://bangalorestartupmap.com) but with an automated
data pipeline instead of hand entry.

**Core bet:** the differentiator is *place* + *live hiring data*. Nobody else can
tell you what's being built in Sector 62 Noida, or which of those companies is
hiring today.

---

## Current state

| | |
|---|---|
| Companies | **1,279** (678 startup tier, 601 other-company tier, 13 VCs) |
| Roles listed, with Apply links | **1,781** across 1,060 companies |
| — from company careers pages | 101 |
| — from LinkedIn | 1,680 |
| Companies with a real careers-page link | 889 |
| Funding rounds | **344** across 155 companies |
| News headlines (live RSS) | 60 |
| Verified map pins (real street address) | 268 |
| Approximate pins (city-level, flagged) | 1,011 |
| Static pages generated | 1,288 |

Build is clean. Not yet deployed. No domain purchased.

---

## Architecture

Next.js 16 App Router + TypeScript + Tailwind v4, Leaflet for the map. **No
database** — `data/*.json` is committed and read at build time, so every page is
statically generated.

```
data/companies.json   the map + directory
data/jobs.json        slug -> open roles
data/funding.json     slug -> funding history
data/news.json        homepage news feed
```

All four are **generated**. Never hand-edit them; edit the inputs and re-run the
build scripts.

### The two-tier company model

`tier: "startup"` vs `tier: "company"`. Hiring is a good liveness signal but a
poor startup signal — hair clinics and audit firms post jobs too. The UI shows
the startup tier by default, with a "+ Non-startups" toggle.

Tiering is rule-based (org type, employee count, founding year, industry, name
patterns) plus **`scripts/overrides.json`**, a hand-edited demote/promote list.
Rules cannot catch everything; the override file is the escape hatch.

### The two-tier pin model

`approx: true` means the pin is a city-level guess, not a verified address.
LinkedIn returns a company's *global HQ* (Bacardi → Bermuda, Accenture India →
Bengaluru), which is useless, so those companies are anchored to a city centroid
computed from the 268 Maps-verified points, with a deterministic scatter.

Approximate pins render **hollow** on the map, show `Gurugram~` on cards, and the
detail page says so explicitly. Never present a guessed pin as verified.

---

## Data pipeline

Run order matters. Everything except the LinkedIn pull is free.

```bash
node scripts/build-from-linkedin.mjs   # raw pulls -> companies.json
npx tsx scripts/build-jobs.mjs         # jobs.json (needs tsx: imports lib/classify.ts)
node scripts/fetch-news.mjs            # news.json + funding.json
```

| Script | Does | Cost |
|---|---|---|
| `build-data.mjs` | Original 268 curated companies from Maps-verified TSVs | — |
| `build-from-linkedin.mjs` | LinkedIn raw → company records, filtering + tiering | free |
| `build-jobs.mjs` | Merges LinkedIn + career-page roles, classifies, dedupes | free |
| `discover-careers.mjs` | Crawls 1,262 company sites for careers pages + ATS slugs | free |
| `fetch-ats-jobs.mjs` | Pulls roles from REST job boards (Greenhouse, Lever, Ashby…) | free |
| `fetch-spa-jobs.mjs` | Headless Chromium for JS-only boards (Keka, Darwinbox) | free |
| `fetch-archive.mjs` | Crawls Entrackr + Inc42 archives (13,115 articles) | free |
| `fetch-news.mjs` | RSS + archive → news feed and funding history | free |
| `validate-jobs.mjs` | Checks every role is still open, expires stale ones | free |
| `fetch-startupindia.mjs` | DPIIT registry puller — **unused, see below** | free |

---

## Sources: what works and what doesn't

### Works

- **LinkedIn jobs** via Apify `cheap_scraper/linkedin-job-scraper` — $0.0007/job.
  Returns company website, employee count, founding year, industry and
  description, which is most of the company metadata we'd otherwise hand-write.
- **Entrackr** — publishes one sitemap per day (3,000+). Headlines reconstruct
  from article slugs. Their `/wp-json` is Cloudflare-redirected, so use sitemaps.
- **Inc42** — WordPress REST API left fully open and paginated.
- **Greenhouse / Ashby / Lever / Workable / Recruitee / SmartRecruiters** — public
  JSON APIs, no keys.
- **Keka** — JS-only, needs headless Chromium. Works.

### Doesn't work

- **Startup India / DPIIT registry** — the API host `api.startupindiahub.org.in`
  is unreachable from outside India *and* from the user's own machine. Even if it
  worked: 20,745 Delhi entries with **district-level location only**, and the top
  results are unknown one-person LLPs. Not the shortcut it looks like.
- **Crunchbase** — 403.
- **Tracxn** — JS SPA, no public data.
- **Wikipedia** — only ~4% of these companies have a page (measured: 3 of 70).
- **Darwinbox** — renders but returned no NCR roles from 11 boards.
- **schema.org JobPosting JSON-LD** on careers pages — only 1 of 40 pages had it.

---

## Competitors

### bangalorestartupmap.com

Supabase-backed, hand-curated by one person, grown via a `/submit` form. **1,064
companies.**

Uses **ISR, not a cron** — `x-vercel-cache: STALE` then `age: 22` on the next
request. Pages regenerate roughly every ≤20 min and re-fetch the company's
Greenhouse/Lever board live during render. Her "refreshed daily" copy is
conservative.

Her limitation: roles come **only** from ATS boards, so companies without one
show nothing — which is most Indian startups.

She has that we don't: **funding totals, investor lists, founder profiles** (all
hand-entered), and 100% verified pins.

### applynest.in

Vite SPA, job-first, student-focused. **API is completely open** at
`api.applynest.in/api/public/opportunities` — no auth.

Fields worth copying (not their data — the *schema*): `stipend_or_salary`,
`batch` (2026/2027 — very India-specific), `application_deadline`, `eligibility`,
`work_mode`, plus category tabs including hackathons and a posted-date filter.

Only ~20% of their listings are NCR; they're nationwide and shallow.

---

## Costs and the refresh decision

Apify free tier is **$5/month**. One full NCR sweep is **$1.82**.

**Measured on 3 Sep 2026:** a 24-hour NCR sweep returned **693 jobs for $0.49**,
with 1,338 of 2,158 requests failing to LinkedIn throttling — so 693 is a floor,
real volume is probably 900–1,200/day.

| Approach | $/month | After $5 credit | ₹/month |
|---|---|---|---|
| Daily **full** re-sweep | $54 | $49 | ~₹4,300 — rejected, re-downloads everything |
| **Daily delta** (last 24h only) | $14.55 | $9.55 | **~₹840** |
| If real volume ~1,000/day | $21 | $16 | **~₹1,400** |
| Monthly sweep only | $1.82 | $0 | ₹0 — but jobs go stale, rejected |

**Decision: daily delta, budget ₹1,400/month.** Monthly was rejected because a
two-week-old listing when the company has posted three since is worse than
showing nothing — that kills repeat visits, which is the whole point.

Set `maxTotalChargeUsd` on every run as a hard spend cap.

### Going national

~20,000–30,000 jobs/sweep ≈ $14–21 per sweep, plus ~₹1,400 one-time geocoding.

**Decided against.** Two reasons beyond cost: the map is meaningless at national
zoom (seven dots), and it puts us head-to-head with ApplyNest where they're
stronger. Better path is **city-by-city** — same codebase, one city switcher,
each city its own ~$2 sweep that stays inside the free tier.

---

## Known bugs and gotchas

1. **`validate-jobs.mjs` gets 76% "unknown".** Measured: 393 open, 4 closed, 0
   gone, **1,283 unknown** — LinkedIn rate-limits it. Needs slower pacing over
   hours, or proxies. Of the 397 that *did* resolve, only 4 were closed, so job
   rot is ~1%/day.
2. **Scripts fail silently.** Three separate times an edit didn't apply (shell cwd
   resets to the parent directory) and the pipeline ran happily with stale code,
   reporting success with wrong numbers. The worst: `fetch-news.mjs` read 50
   headlines instead of 13,115 and reported "2 companies" as if that were real.
   **Always verify an edit landed before trusting the output.**
3. **Node exit code 13** killed `discover-careers.mjs` twice — unsettled top-level
   await from one hung socket, exiting *before* the write. Fixed with a per-task
   deadline plus checkpointing. Long crawls must checkpoint, never write only at
   the end.
4. **Duplicate funding rounds** — Entrackr says "₹727 Cr", Inc42 says "₹727.4 Cr";
   the dedupe key uses exact digits so both survive.
5. **Tier noise remains** — BCG X, BairesDev, BIG Language Solutions still read as
   startups. Use `scripts/overrides.json`.
6. **`monthly-linkedin.yml` references `scripts/fetch-linkedin.mjs`, which does not
   exist.** LinkedIn pulls have been done interactively through the Apify MCP; CI
   needs a standalone script using the Apify REST API + `APIFY_TOKEN` secret.

---

## What's left

### Blocked on you
- **Domain** (~₹1,000/yr) — the only unavoidable cost
- **Deploy to Vercel** — free tier, ~10 min, gives a live `.vercel.app` URL with
  no domain needed

### Next up
1. **`/jobs` page** — job-first browsing with salary, work mode and posted-date
   filters. ApplyNest's whole experience, on data we already have, for ₹0.
2. **`scripts/fetch-linkedin.mjs`** — standalone daily-delta puller with a spend
   cap, so the cron can run it
3. **Hybrid ISR** — career-page roles refetched on render (like hers), LinkedIn
   roles from committed data. Removes the staleness problem for the 101 live ones.
4. Fix the validator's rate-limiting
5. `/submit` currently logs to console — needs a webhook or Supabase table

### Nice to have
- Investor / founder data (no free source found)
- ₹300 of Maps geocoding to convert approximate pins to verified
- Paid promo slots — the Bangalore map charges ₹5,000/week

---

## Decisions already made

- **Approximate pins are acceptable**, as long as they're visibly marked
- **Only companies actually hiring** — that's the quality filter, not curation taste
- **Don't go national** — city-by-city instead
- **Don't scrape ApplyNest's data** — copy the field schema, build from our sources
- **No multi-accounting on Apify** to dodge the free tier
