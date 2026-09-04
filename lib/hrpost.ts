/**
 * Turns a free-text LinkedIn hiring post into a structured role, or rejects it.
 *
 * Indian HR posts follow a near-standard template ("📍 Location:", "💰 Salary:",
 * "📩 share CV at…"), which makes them parseable. The hard part is not parsing —
 * it is that most such posts are noise: recruitment agencies, domestic staffing,
 * BPO/manufacturing bulk hiring, and engagement-farming posts that promise a
 * link "in 7 days" and never deliver one.
 *
 * Anything rejected here is dropped entirely rather than shown with a warning:
 * a jobs board is judged by its worst listing, not its average one.
 */

export type ParsedPost = {
  title?: string;
  location?: string;
  salary?: string;
  experience?: string;
  email?: string;
  phone?: string;
  applyUrl?: string;
};

export type Rejection =
  | "not-hiring"
  | "agency"
  | "engagement-farming"
  | "domestic-staffing"
  | "bulk-hiring"
  | "no-apply-route"
  | "not-ncr";

/** Posts that exist to farm comments, not to hire. No real apply route. */
const ENGAGEMENT_FARMING =
  /type your .{0,12}in the comment|comment .{0,15}(and|to) (get|receive|i.?ll)|links? will be sent|dm .{0,10}for (the )?link|tag your friends|like (this|the) post ?(&|and)|repost (this|for)/i;

/** Staffing and consultancy shops posting on behalf of unnamed clients. */
export const AGENCY =
  /\b(recruitment|staffing|manpower|placement|consultancy|consultants|hr solutions|hiring solutions|talent solutions)\b|recruitbyte|hiringwings|outpace consulting|socialrecruit|naukripay/i;

/**
 * The poster's own headline is the strongest agency signal: an in-house hire is
 * posted by someone at the company, an agency hire by a "Technical Recruiter"
 * or "Talent Acquisition" freelancer working across clients.
 */
const AGENCY_AUTHOR =
  /\b(technical recruiter|recruitment (consultant|specialist)|talent acquisition (specialist|consultant|partner)|hr recruiter|freelance recruiter|staffing|headhunter|placement)\b/i;

/** Household and personal-staff roles — not company hiring. */
export const DOMESTIC =
  /\b(lifestyle manager|residence manager|household (manager|staff)|domestic help|nanny|caretaker|driver cum|personal attendant|elderly)/i;

/** High-volume non-startup hiring that would swamp the board. */
export const BULK =
  /\b(bpo|voice process|blended (support|process)|tele.?call|field sales executive|delivery boy|security guard|housekeeping|fabrication|welder|fitter|machine operator|production operator|real estate sales|loan sales|insurance agent|walk.?in interview)/i;

const HIRING = /\b(hiring|we.?re hiring|job opening|open (role|position)|now hiring|urgent(ly)? (hiring|required)|looking for a)\b/i;

const NCR = /\b(gurugram|gurgaon|noida|greater noida|new delhi|delhi|ncr|faridabad|ghaziabad)\b/i;

/** Pull the first http(s) link that looks like an application destination. */
function applyUrlIn(text: string): string | undefined {
  const urls = text.match(/https?:\/\/[^\s)>\]]+/gi) ?? [];
  const good = urls.find((u) =>
    /lever|greenhouse|ashby|workable|keka|darwinbox|zoho|smartrecruiters|careers?|jobs?|apply|forms\.gle|docs\.google|typeform|linkedin\.com\/jobs/i.test(u),
  );
  return (good ?? urls[0])?.replace(/[.,;]$/, "");
}

export function parseHrPost(text: string): ParsedPost {
  const line = (re: RegExp) => text.match(re)?.[1]?.trim().replace(/\s+/g, " ");
  return {
    // "WE'RE HIRING | Government Business Manager" / "Position: Production"
    title:
      line(/(?:we.?re |now )?hiring\s*[:|–—-]\s*([^\n|]{4,70})/i) ??
      line(/(?:position|role|job title|designation|opening)\s*[:|–—-]+\s*([^\n|]{4,70})/i) ??
      line(/hiring (?:for |a |an )?([A-Z][^\n|.!]{4,60})/) ??
      line(/^([A-Z][^\n]{4,60})\s*\|\s*(?:hiring|noida|gurgaon|gurugram|delhi)/im),
    location: line(/(?:location|based (?:in|at))\s*[:\-]?\s*([^\n]{3,50})/i),
    // Separators vary wildly: "Salary:", "Salary:-", "Salary –", "💰 Salary "
    salary:
      line(
        /(?:salary|ctc|stipend|package|compensation)\s*[:\-–—]*\s*((?:₹|rs\.?|inr)?\s?[\d][^\n]{0,34})/i,
      ) ??
      // Or an inline amount with no label at all: "₹25,000–₹30,000 + Incentives"
      line(/((?:₹|rs\.?\s?|inr\s?)[\d][\d.,]*\s*(?:k|lpa|lakh|lacs?|cr)?(?:\s*[-–—to]+\s*(?:₹|rs\.?)?[\d][\d.,]*\s*(?:k|lpa|lakh|lacs?|cr)?)?)/i) ??
      line(/\b(\d{2,3}\s?k\s*(?:[-–—]|to)\s*\d{2,3}\s?k)\b/i) ??
      line(/\b(\d{1,3}(?:\.\d)?\s*(?:-|–|to)?\s*\d{0,3}(?:\.\d)?\s*lpa)\b/i),
    experience: line(/(?:experience|exp\.?)\s*[:\-]?\s*([^\n]{2,32})/i),
    email: text.match(/[\w.+-]+@[\w-]+\.[\w.]{2,}/)?.[0],
    phone: text.match(/(?:\+?91[-\s]?)?\b[6-9]\d{9}\b/)?.[0],
    applyUrl: applyUrlIn(text),
  };
}

/**
 * @param text     the post body
 * @param author   the poster's headline, e.g. "HR Recruiter at RecruitByte"
 * @param comments comment text, since many posts put the apply link there
 */
export function screenHrPost(
  text: string,
  author = "",
  comments = "",
): { keep: false; reason: Rejection } | { keep: true; parsed: ParsedPost } {
  if (!HIRING.test(text)) return { keep: false, reason: "not-hiring" };
  if (ENGAGEMENT_FARMING.test(text)) return { keep: false, reason: "engagement-farming" };
  if (DOMESTIC.test(text)) return { keep: false, reason: "domestic-staffing" };
  if (BULK.test(text)) return { keep: false, reason: "bulk-hiring" };
  if (AGENCY.test(`${text} ${author}`)) return { keep: false, reason: "agency" };
  if (AGENCY_AUTHOR.test(author)) return { keep: false, reason: "agency" };
  if (!NCR.test(text)) return { keep: false, reason: "not-ncr" };

  // The apply route may be in the comments ("link in comments" is common).
  const parsed = parseHrPost(text);
  parsed.applyUrl ??= applyUrlIn(comments);
  if (!parsed.applyUrl && !parsed.email && !parsed.phone)
    return { keep: false, reason: "no-apply-route" };

  return { keep: true, parsed };
}
