/**
 * The only code that runs on a request.
 *
 * Every page is a file in out/ served straight from Workers static assets, so
 * a page view never reaches this worker and costs no CPU. What is left is the
 * four form endpoints, which need a server for one reason: they hold the
 * SUBSCRIBERS_TOKEN that lets them write to the Apps Script store, and that
 * token cannot be shipped to the browser.
 *
 * The handlers are the same files the Next server build uses, so the logic is
 * written once. Secrets reach them through process.env, which the nodejs_compat
 * flag populates from the worker's vars and secrets.
 */
import { POST as advertise } from "../app/api/advertise/route";
import { POST as submit } from "../app/api/submit/route";
import { POST as subscribe } from "../app/api/subscribe/route";
import { POST as unsubscribe } from "../app/api/unsubscribe/route";

type Env = { ASSETS: Fetcher };

const routes: Record<string, (req: Request) => Promise<Response>> = {
  "/api/advertise": advertise,
  "/api/submit": submit,
  "/api/subscribe": subscribe,
  "/api/unsubscribe": unsubscribe,
};

export default {
  async fetch(req, env) {
    const handler = routes[new URL(req.url).pathname];
    if (!handler) return env.ASSETS.fetch(req);
    if (req.method !== "POST") {
      return new Response("Method Not Allowed", { status: 405, headers: { Allow: "POST" } });
    }
    return handler(req);
  },
} satisfies ExportedHandler<Env>;
