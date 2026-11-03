import type { Metadata } from "next";
import { Suspense } from "react";
import { UnsubscribeFromUrl } from "./UnsubscribeFromUrl";

export const metadata: Metadata = {
  title: "Unsubscribe",
  robots: { index: false, follow: false },
};

/**
 * Reached from the footer of every digest. The id is opaque and per-subscriber,
 * so the address itself never travels in a URL.
 *
 * The id is read in the browser rather than on the server: the site is a
 * static export, so there is no request-time render to read it in.
 */
export default function UnsubscribePage() {
  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col justify-center px-6 py-16">
      <h1 className="text-lg font-semibold text-neutral-900">Unsubscribe</h1>
      <Suspense fallback={null}>
        <UnsubscribeFromUrl />
      </Suspense>
    </main>
  );
}
