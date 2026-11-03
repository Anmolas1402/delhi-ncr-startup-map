import { INTERESTS, isEmail } from "@/lib/subscribe";

export const runtime = "nodejs";

/**
 * Adds someone to the daily digest.
 *
 * Subscribers live in a Google Sheet behind an Apps Script web app — see
 * google-apps-script/subscribers.gs. They cannot live in data/*.json: that is
 * committed to the repo and rewritten by the daily refresh, and these are
 * personal data.
 *
 * Without SUBSCRIBERS_URL the signup is logged and accepted in development so
 * the form can be worked on, and refused in production — the same shape as
 * /api/submit and /api/advertise. It used to accept in production too, which
 * told every visitor they were subscribed while the address went nowhere.
 */
export async function POST(req: Request) {
  let body: { name?: string; email?: string; interests?: unknown };
  try {
    body = (await req.json()) as typeof body;
  } catch {
    return Response.json({ error: "Could not read the form" }, { status: 400 });
  }

  const name = String(body.name ?? "").trim().slice(0, 80);
  const email = String(body.email ?? "").trim().toLowerCase();
  if (!isEmail(email)) {
    return Response.json({ error: "That email doesn't look right" }, { status: 400 });
  }

  // Whitelist rather than trust: interests end up in a spreadsheet cell and are
  // read back by the send script, so only known values may pass.
  const interests = Array.isArray(body.interests)
    ? [...new Set(body.interests.map(String))].filter((i) =>
        (INTERESTS as readonly string[]).includes(i),
      )
    : [];

  const url = process.env.SUBSCRIBERS_URL;
  const token = process.env.SUBSCRIBERS_TOKEN;
  if (!url || !token) {
    if (process.env.NODE_ENV !== "production") {
      console.log("[subscribe] no SUBSCRIBERS_URL/TOKEN set; signup:", { name, email, interests });
      return Response.json({ ok: true });
    }
    console.error("[subscribe] no store configured in production — signup dropped");
    return Response.json({ error: "Could not save that. Try again shortly." }, { status: 503 });
  }

  let res: Response;
  try {
    res = await fetch(url, {
      method: "POST",
      headers: { "content-type": "application/json" },
      // Apps Script answers a POST with a 302 to its own storage host.
      redirect: "follow",
      body: JSON.stringify({ token, action: "subscribe", name, email, interests }),
    });
  } catch (err) {
    console.error("[subscribe] sheet unreachable:", err);
    return Response.json({ error: "Could not save that. Try again shortly." }, { status: 502 });
  }

  const out = (await res.json().catch(() => ({}))) as { ok?: boolean; error?: string };
  if (!res.ok || !out.ok) {
    console.error("[subscribe] sheet rejected the write:", res.status, out);
    return Response.json({ error: "Could not save that. Try again shortly." }, { status: 502 });
  }

  return Response.json({ ok: true });
}
