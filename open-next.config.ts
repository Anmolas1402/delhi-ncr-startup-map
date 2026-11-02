import { defineCloudflareConfig } from "@opennextjs/cloudflare";
import r2IncrementalCache from "@opennextjs/cloudflare/overrides/incremental-cache/r2-incremental-cache";

/**
 * Workers has no ISR store of its own, so the on-demand company pages need
 * somewhere shared to live. Without this each request would regenerate the
 * page from scratch — fine for correctness, wasteful at 4,403 pages.
 */
export default defineCloudflareConfig({
  incrementalCache: r2IncrementalCache,
});
