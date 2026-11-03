import type { Metadata } from "next";
import { Suspense } from "react";
import QRCode from "qrcode";
import { SITE, upiLink } from "@/lib/site";
import { AdvertiseBody, type AdvertiseQrs } from "./AdvertiseBody";
import { AdvertiseFromUrl } from "./AdvertiseFromUrl";

export const metadata: Metadata = {
  title: "Advertise",
  description:
    "Put your startup in front of everyone browsing the board. Launch pricing: ₹1,999 for 7 days.",
};

const qr = (amount: number, note: string) =>
  QRCode.toString(upiLink(amount, note), {
    type: "svg",
    margin: 1,
    width: 220,
    color: { dark: "#171717", light: "#ffffff" },
  });

export default async function AdvertisePage() {
  const { tilePrice, flashPrice } = SITE.ads;

  // Both offers are drawn at build so the page can be served as a plain file;
  // the URL chooses between them once it reaches the browser.
  const qrs: AdvertiseQrs = {
    tile: await qr(tilePrice, `Sponsor tile - ${SITE.name}`),
    flash: await qr(flashPrice, `Flash slot - ${SITE.name}`),
  };

  return (
    // The fallback is the default offer, so the prerendered HTML is already the
    // right page for a bare /advertise and only ?slot=flash swaps on load.
    <Suspense fallback={<AdvertiseBody flash={false} qrs={qrs} />}>
      <AdvertiseFromUrl qrs={qrs} />
    </Suspense>
  );
}
