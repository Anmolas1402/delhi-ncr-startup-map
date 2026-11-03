"use client";

import { useSearchParams } from "next/navigation";
import { AdvertiseBody, type AdvertiseQrs } from "./AdvertiseBody";

/**
 * `?slot=flash` arrives from the flash tile in the sponsor strip. Tapping a
 * price should open the page already set to that price — being shown ₹999 and
 * then handed a ₹1,999 QR is the kind of thing that loses the sale.
 */
export function AdvertiseFromUrl({ qrs }: { qrs: AdvertiseQrs }) {
  const flash = useSearchParams().get("slot") === "flash";
  return <AdvertiseBody flash={flash} qrs={qrs} />;
}
