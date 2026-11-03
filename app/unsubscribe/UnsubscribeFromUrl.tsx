"use client";

import { useSearchParams } from "next/navigation";
import { UnsubscribeForm } from "./UnsubscribeForm";

export function UnsubscribeFromUrl() {
  const id = useSearchParams().get("id");
  return id ? (
    <UnsubscribeForm id={id} />
  ) : (
    <p className="mt-2 text-sm text-neutral-600">
      This link is missing its id. Use the unsubscribe link at the bottom of any digest, or reply
      to one and we&rsquo;ll remove you by hand.
    </p>
  );
}
