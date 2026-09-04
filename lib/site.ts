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

  ads: {
    tilePrice: 5000,
    tileDays: 7,
    flashPrice: 2500,
    reviewHours: 12,
  },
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
