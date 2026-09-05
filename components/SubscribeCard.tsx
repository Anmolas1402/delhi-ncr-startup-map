"use client";

import { useEffect, useState } from "react";
import { INTERESTS, isEmail } from "@/lib/subscribe";

const DISMISSED_KEY = "ncr-digest-dismissed";
const SUBSCRIBED_KEY = "ncr-digest-subscribed";

/**
 * Corner signup for the 8am digest.
 *
 * Renders nothing until after mount. Two reasons: it reads localStorage, which
 * does not exist on the server, and a component whose first paint differs
 * between the static build and the browser triggers the hydration error that
 * silently killed every filter on /jobs once already.
 *
 * `enabled` is passed from the server, true only when the subscriber sheet is
 * actually configured. Without that gate the form would still accept signups
 * and drop them into a server log — collecting an address and then never
 * writing to anyone is worse than not asking.
 */
export function SubscribeCard({ enabled }: { enabled: boolean }) {
  const [mounted, setMounted] = useState(false);
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [interests, setInterests] = useState<string[]>([]);
  const [state, setState] = useState<"idle" | "sending" | "done" | "error">("idle");
  const [error, setError] = useState("");

  useEffect(() => {
    if (!enabled) return;
    try {
      if (localStorage.getItem(DISMISSED_KEY) || localStorage.getItem(SUBSCRIBED_KEY)) return;
    } catch {
      // Private browsing throws on access. A blocked read is not a reason to
      // hide the form, only a reason not to remember the answer.
    }
    // Late enough that the map has painted and the visitor has seen what this
    // is, early enough to catch them before they leave.
    const t = setTimeout(() => setMounted(true), 6000);
    return () => clearTimeout(t);
  }, [enabled]);

  /**
   * The header's "Daily digest" button. It has to bypass the localStorage
   * check above: someone clicking it is asking for the form, and refusing
   * because they once closed the popup would be absurd.
   */
  useEffect(() => {
    if (!enabled) return;
    const open = () => setMounted(true);
    window.addEventListener("ncr-open-digest", open);
    return () => window.removeEventListener("ncr-open-digest", open);
  }, [enabled]);

  if (!mounted) return null;

  const toggle = (i: string) =>
    setInterests((prev) => (prev.includes(i) ? prev.filter((x) => x !== i) : [...prev, i]));

  const remember = (key: string) => {
    try {
      localStorage.setItem(key, "1");
    } catch {
      /* nothing to do — the visitor sees the form again next time */
    }
  };

  const close = () => {
    remember(DISMISSED_KEY);
    setMounted(false);
  };

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!isEmail(email)) {
      setError("That email doesn't look right");
      return;
    }
    setState("sending");
    setError("");
    try {
      const res = await fetch("/api/subscribe", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ name, email, interests }),
      });
      const out = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(out.error || "Could not sign you up");
      remember(SUBSCRIBED_KEY);
      setState("done");
    } catch (err) {
      setState("error");
      setError(err instanceof Error ? err.message : "Could not sign you up");
    }
  }

  const shell =
    "fixed bottom-3 right-3 z-[600] max-w-[calc(100vw-1.5rem)] rounded-xl bg-white shadow-lg ring-1 ring-black/5";

  if (state === "done") {
    return (
      <aside className={`${shell} w-[330px] p-4`}>
        <p className="text-sm font-semibold text-neutral-900">You&rsquo;re in.</p>
        <p className="mt-1 text-xs leading-relaxed text-neutral-600">
          Tomorrow at 8am you&rsquo;ll get the roles posted across Delhi NCR in the previous 24
          hours{interests.length ? ", filtered to what you picked" : ""}. Every email has a
          one-click unsubscribe.
        </p>
        <button
          onClick={() => setMounted(false)}
          className="mt-3 text-xs font-medium text-neutral-500 transition hover:text-neutral-900"
        >
          Close
        </button>
      </aside>
    );
  }

  if (!open) {
    return (
      <div className="fixed bottom-3 right-3 z-[600] flex items-center gap-1">
        <button
          onClick={() => setOpen(true)}
          className="flex items-center gap-1.5 rounded-lg bg-white px-3 py-2 text-xs font-medium text-neutral-700 shadow ring-1 ring-black/5 transition hover:bg-neutral-50"
        >
          <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
          Fresh NCR jobs, 8am daily
        </button>
        <button
          onClick={close}
          aria-label="No thanks"
          className="rounded-lg bg-white px-2 py-2 text-xs text-neutral-400 shadow ring-1 ring-black/5 transition hover:text-neutral-900"
        >
          ✕
        </button>
      </div>
    );
  }

  return (
    <aside className={`${shell} w-[330px]`}>
      <header className="flex items-start justify-between border-b border-neutral-100 px-3.5 py-2.5">
        <div>
          <h2 className="text-xs font-semibold uppercase tracking-wide text-neutral-500">
            Daily job digest
          </h2>
          <p className="mt-0.5 text-[11px] text-neutral-500">
            Yesterday&rsquo;s new NCR roles, in your inbox at 8am.
          </p>
        </div>
        <button
          onClick={close}
          aria-label="Close"
          className="pl-2 text-neutral-400 transition hover:text-neutral-900"
        >
          ✕
        </button>
      </header>

      <form onSubmit={submit} className="px-3.5 py-3">
        <div className="flex gap-2">
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Name"
            autoComplete="name"
            className="w-1/3 rounded-lg border border-neutral-200 px-2.5 py-1.5 text-xs outline-none transition focus:border-neutral-400"
          />
          <input
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@email.com"
            type="email"
            autoComplete="email"
            required
            className="w-2/3 rounded-lg border border-neutral-200 px-2.5 py-1.5 text-xs outline-none transition focus:border-neutral-400"
          />
        </div>

        <p className="mt-3 text-[11px] font-medium text-neutral-500">
          What should we send? <span className="font-normal">Leave blank for everything.</span>
        </p>
        <div className="mt-1.5 flex flex-wrap gap-1">
          {INTERESTS.map((i) => (
            <button
              key={i}
              type="button"
              onClick={() => toggle(i)}
              className={`rounded-full px-2 py-0.5 text-[11px] transition ${
                interests.includes(i)
                  ? "bg-neutral-900 text-white"
                  : "bg-neutral-100 text-neutral-600 hover:bg-neutral-200"
              }`}
            >
              {i}
            </button>
          ))}
        </div>

        {error && <p className="mt-2 text-[11px] text-red-600">{error}</p>}

        <button
          type="submit"
          disabled={state === "sending"}
          className="mt-3 w-full rounded-lg bg-neutral-900 py-2 text-xs font-medium text-white transition hover:bg-neutral-700 disabled:opacity-50"
        >
          {state === "sending" ? "Signing you up…" : "Send me the daily digest"}
        </button>
        <p className="mt-2 text-[10px] leading-relaxed text-neutral-400">
          One email a day, only when there are new roles. Unsubscribe in one click.
        </p>
      </form>
    </aside>
  );
}
