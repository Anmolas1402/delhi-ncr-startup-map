import { NextResponse } from "next/server";

/**
 * Accepts a submission from /submit and forwards it to whatever you have wired
 * up. Set SUBMIT_WEBHOOK_URL to a Slack/Discord/Zapier/Supabase-function URL;
 * without it we accept the submission and log it, so the form still works in dev.
 */
export async function POST(req: Request) {
  const form = await req.formData();
  const payload = Object.fromEntries(form.entries());

  if (!payload.name || !payload.website) {
    return NextResponse.json({ error: "name and website are required" }, { status: 400 });
  }

  const webhook = process.env.SUBMIT_WEBHOOK_URL;
  if (webhook) {
    await fetch(webhook, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ text: `New submission: ${JSON.stringify(payload, null, 2)}` }),
    });
  } else {
    console.log("[submit] no SUBMIT_WEBHOOK_URL set; submission:", payload);
  }

  return NextResponse.redirect(new URL("/submitted", req.url), 303);
}
