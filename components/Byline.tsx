import { SITE } from "@/lib/site";

/** Maker credit, bottom-left, mirroring how these city maps are usually signed. */
export function Byline() {
  return (
    <a
      href={SITE.authorUrl}
      target="_blank"
      rel="noopener noreferrer"
      className="pointer-events-auto flex items-center gap-1.5 rounded-full bg-white/95 px-3 py-1.5 text-xs text-neutral-500 shadow ring-1 ring-black/5 backdrop-blur transition hover:text-neutral-900"
    >
      by {SITE.author}
      <svg viewBox="0 0 24 24" className="h-3.5 w-3.5 fill-[#0A66C2]" aria-hidden>
        <path d="M20.45 20.45h-3.56v-5.57c0-1.33-.03-3.04-1.85-3.04-1.85 0-2.14 1.45-2.14 2.94v5.67H9.35V9h3.41v1.56h.05a3.74 3.74 0 0 1 3.37-1.85c3.6 0 4.27 2.37 4.27 5.46v6.28zM5.34 7.43a2.07 2.07 0 1 1 0-4.13 2.07 2.07 0 0 1 0 4.13zM7.12 20.45H3.55V9h3.57v11.45zM22.22 0H1.77C.79 0 0 .77 0 1.72v20.56C0 23.23.79 24 1.77 24h20.45c.98 0 1.78-.77 1.78-1.72V1.72C24 .77 23.2 0 22.22 0z" />
      </svg>
      <span className="sr-only">LinkedIn</span>
    </a>
  );
}
