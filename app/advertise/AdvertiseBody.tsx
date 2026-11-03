import Link from "next/link";
import { SITE, upiLink } from "@/lib/site";
import { AdvertiseForm } from "./AdvertiseForm";
import { UpiCard } from "@/components/UpiCard";

export type AdvertiseQrs = { tile: string; flash: string };

/**
 * The advertise page itself, for one offer.
 *
 * Which offer is showing used to be decided on the server from `?slot=`, which
 * needs a server on every request. The site is now a static export, so both
 * QR codes are drawn at build time and the URL picks between them in the
 * browser — see AdvertiseFromUrl.
 */
export function AdvertiseBody({ flash, qrs }: { flash: boolean; qrs: AdvertiseQrs }) {
  const { tilePrice, tileListPrice, tileDays, flashPrice, flashListPrice, flashHours, reviewHours } =
    SITE.ads;

  const price = flash ? flashPrice : tilePrice;
  const listPrice = flash ? flashListPrice : tileListPrice;
  const note = flash ? `Flash slot - ${SITE.name}` : `Sponsor tile - ${SITE.name}`;

  const qr = flash ? qrs.flash : qrs.tile;

  return (
    <div className="mx-auto max-w-xl px-5 py-10">
      <Link href="/" className="text-sm text-neutral-500 hover:text-neutral-900">
        ← Back to the map
      </Link>

      <h1 className="mt-6 text-2xl font-bold tracking-tight">Put your startup on the map</h1>
      <p className="mt-2 leading-relaxed text-neutral-600">
        Your logo in the sponsor panel — beside the jobs board, the company list and the map, on
        every screen of the site. The people looking at it are the ones already reading about
        startups hiring in NCR.
      </p>

      {/* Both offers are links, so the choice lives in the URL and the QR below
          always matches whichever one is highlighted. */}
      <div className="mt-5 grid gap-2 sm:grid-cols-2">
        <Link
          href="/advertise"
          className={`rounded-xl border px-4 py-3 transition ${
            flash ? "border-neutral-200 bg-white hover:bg-neutral-50" : "border-neutral-900 bg-neutral-900 text-white"
          }`}
        >
          <span className="block text-[11px] font-semibold uppercase tracking-wide opacity-70">
            Sponsor tile · {tileDays} days
          </span>
          <span className="mt-1 flex items-baseline gap-2">
            <span className="text-2xl font-bold">₹{tilePrice.toLocaleString("en-IN")}</span>
            <span className={`text-sm line-through ${flash ? "text-neutral-400" : "text-white/60"}`}>
              ₹{tileListPrice.toLocaleString("en-IN")}
            </span>
          </span>
        </Link>

        <Link
          href="/advertise?slot=flash"
          className={`rounded-xl border px-4 py-3 transition ${
            flash ? "border-orange-500 bg-orange-500 text-white" : "border-orange-200 bg-orange-50/60 hover:bg-orange-100/60"
          }`}
        >
          <span
            className={`block text-[11px] font-semibold uppercase tracking-wide ${
              flash ? "opacity-70" : "text-orange-600"
            }`}
          >
            ⚡ Flash slot · {flashHours} hours
          </span>
          <span className="mt-1 flex items-baseline gap-2">
            <span className={`text-2xl font-bold ${flash ? "" : "text-orange-700"}`}>
              ₹{flashPrice.toLocaleString("en-IN")}
            </span>
            <span className={`text-sm line-through ${flash ? "text-white/50" : "text-orange-400"}`}>
              ₹{flashListPrice.toLocaleString("en-IN")}
            </span>
          </span>
        </Link>
      </div>

      <p className="mt-3 rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-800">
        Launch pricing — {Math.round((1 - price / listPrice) * 100)}% off while the board is
        finding its first advertisers. It goes back to ₹{listPrice.toLocaleString("en-IN")} after
        that.
      </p>

      <ul className="mt-5 space-y-1.5 text-sm text-neutral-600">
        <li>
          • Your ad stays up for {flash ? `${flashHours} hours` : `${tileDays} days`} from the
          moment it goes live.
        </li>
        <li>• One-time cost, no subscription.</li>
        <li>
          • Adult, offensive or otherwise inappropriate content will not be accepted. If an ad
          breaks this, I&apos;ll cancel the placement and refund in full.
        </li>
      </ul>

      <section className="mt-9">
        <h2 className="text-xs font-semibold uppercase tracking-wide text-neutral-500">
          1 · Pay ₹{price.toLocaleString("en-IN")} via UPI
        </h2>
        <UpiCard qrSvg={qr} upiId={SITE.upi.id} amount={price} deepLink={upiLink(price, note)} />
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
