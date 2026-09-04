import type { Metadata } from "next";
import Link from "next/link";
import QRCode from "qrcode";
import { SITE, upiLink } from "@/lib/site";
import { AdvertiseForm } from "./AdvertiseForm";
import { UpiCard } from "@/components/UpiCard";

export const metadata: Metadata = {
  title: "Advertise",
  description:
    "Put your startup in front of everyone browsing the Delhi NCR Startup Map. ₹5,000 for 7 days.",
};

export default async function AdvertisePage() {
  const { tilePrice, tileDays, flashPrice, reviewHours } = SITE.ads;

  // Rendered at build time — the payee and amount never change, so the QR is static.
  const qr = await QRCode.toString(upiLink(tilePrice, "Sponsor tile - NCR Startup Map"), {
    type: "svg",
    margin: 1,
    width: 220,
    color: { dark: "#171717", light: "#ffffff" },
  });

  return (
    <div className="mx-auto max-w-xl px-5 py-10">
      <Link href="/" className="text-sm text-neutral-500 hover:text-neutral-900">
        ← Back to the map
      </Link>

      <h1 className="mt-6 text-2xl font-bold tracking-tight">Promote your startup</h1>
      <p className="mt-2 text-neutral-600">
        A square banner in the sponsor bar, seen by everyone browsing the map.
      </p>

      <div className="mt-5 flex items-baseline gap-3 rounded-xl border border-neutral-200 bg-neutral-50 px-4 py-3">
        <span className="text-2xl font-bold">₹{tilePrice.toLocaleString("en-IN")}</span>
        <span className="text-sm text-neutral-500">· sponsor tile · {tileDays} days</span>
      </div>

      <p className="mt-3 rounded-lg bg-orange-50 px-3 py-2 text-sm text-orange-800">
        ⚡ There&apos;s also a 24-hour flash slot at ₹{flashPrice.toLocaleString("en-IN")} — mention
        it in the form and I&apos;ll confirm availability.
      </p>

      <ul className="mt-5 space-y-1.5 text-sm text-neutral-600">
        <li>• Your ad stays up for {tileDays} days from the moment it goes live.</li>
        <li>• One-time cost, no subscription.</li>
        <li>
          • Adult, offensive or otherwise inappropriate content will not be accepted. If an ad
          breaks this, I&apos;ll cancel the placement and refund in full.
        </li>
      </ul>

      <section className="mt-9">
        <h2 className="text-xs font-semibold uppercase tracking-wide text-neutral-500">
          1 · Pay ₹{tilePrice.toLocaleString("en-IN")} via UPI
        </h2>
        <UpiCard
          qrSvg={qr}
          upiId={SITE.upi.id}
          amount={tilePrice}
          deepLink={upiLink(tilePrice, "Sponsor tile - NCR Startup Map")}
        />
      </section>

      <section className="mt-9">
        <h2 className="text-xs font-semibold uppercase tracking-wide text-neutral-500">
          2 · Send your ad + payment proof
        </h2>
        <AdvertiseForm />
      </section>

      <p className="mt-8 text-xs text-neutral-400">
        Every ad is reviewed by hand before it goes live — usually within {reviewHours} hours. If
        it&apos;s rejected, you get a full refund.
      </p>
    </div>
  );
}
