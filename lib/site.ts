/** Single place for the maker credit and other site-level identity. */
export const SITE = {
  author: "Anmol Sethi",
  authorUrl: "https://www.linkedin.com/in/anmol-sethi-79ba03228/",
  contactEmail: "anmolas999@gmail.com",

  /**
   * UPI collection details for ad payments. Deliberately manual: a static UPI
   * intent plus a screenshot check needs no gateway, no KYC and no PCI scope,
   * which is the right trade at this volume. Swap for Razorpay once ads are
   * frequent enough that reconciling by hand hurts.
   */
  upi: {
    id: "anmolsethi374@okhdfcbank",
    payeeName: "Anmol Sethi",
  },

  /**
   * Launch pricing. `listPrice` is what the slot is meant to cost and what the
   * strikethrough shows; `price` is what is actually charged today and what
   * every UPI link and QR is built from. Keeping both here rather than in
   * sponsors.json means the strip, the /advertise page and the payment can
   * never quote three different numbers.
   */
  ads: {
    tilePrice: 1999,
    tileListPrice: 5000,
    tileDays: 7,
    flashPrice: 999,
    flashListPrice: 2500,
    flashHours: 24,
    reviewHours: 12,
  },

  /**
   * Support tiers, priced against what the site actually costs to run rather
   * than picked to look nice. Every line here is checkable: the LinkedIn pull
   * is metered per job at $0.0007, and the geocoding figure is Google's list
   * price for the pins still marked approximate.
   */
  coffee: [
    { amount: 49, label: "A day of scraping", note: "Covers one daily LinkedIn pull — about 400 fresh roles." },
    { amount: 99, label: "A week of pins", note: "Turns roughly 100 guessed map pins into verified street addresses." },
    { amount: 249, label: "A month of running", note: "Four weeks of the paid pull, with room for a re-sweep when one fails." },
  ],
} as const;

/** UPI deep link — every Indian UPI app understands this scheme. */
export function upiLink(amount: number, note: string) {
  const p = new URLSearchParams({
    pa: SITE.upi.id,
    pn: SITE.upi.payeeName,
    am: String(amount),
    cu: "INR",
    tn: note,
  });
  return `upi://pay?${p}`;
}
