import { NextResponse } from "next/server";
import { SITE } from "@/lib/site";

export const runtime = "nodejs";

const MAX_FILE_BYTES = 2 * 1024 * 1024;

/**
 * Receives an ad submission and forwards it wherever it can.
 *
 * Set RESEND_API_KEY to get the banner and payment screenshot as email
 * attachments; otherwise the text fields go to SUBMIT_WEBHOOK_URL and the
 * images are dropped, with the advertiser told to email them. Without either,
 * the submission is logged so the form still works in development.
 */
export async function POST(req: Request) {
  let form: FormData;
  try {
    form = await req.formData();
  } catch {
    return NextResponse.json({ error: "Could not read the form" }, { status: 400 });
  }

  const text = Object.fromEntries(
    [...form.entries()].filter(([, v]) => typeof v === "string"),
  ) as Record<string, string>;

  for (const required of ["company", "website", "cta", "poc", "email"]) {
    if (!text[required]?.trim())
      return NextResponse.json({ error: `Missing ${required}` }, { status: 400 });
  }

  const files: { name: string; file: File }[] = [];
  for (const key of ["banner", "proof"]) {
    const f = form.get(key);
    if (f instanceof File && f.size > 0) {
      if (f.size > MAX_FILE_BYTES)
        return NextResponse.json({ error: `${key} must be under 2 MB` }, { status: 400 });
      files.push({ name: key, file: f });
    }
  }

  const summary = Object.entries(text)
    .map(([k, v]) => `${k}: ${v}`)
    .join("\n");

  const resendKey = process.env.RESEND_API_KEY;
  if (resendKey) {
    const attachments = await Promise.all(
      files.map(async ({ name, file }) => ({
        filename: `${name}-${file.name}`,
        content: Buffer.from(await file.arrayBuffer()).toString("base64"),
      })),
    );
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${resendKey}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        from: "NCR Startup Map <onboarding@resend.dev>",
        to: [SITE.contactEmail],
        reply_to: text.email,
        subject: `Ad submission — ${text.company}`,
        text: summary,
        attachments,
      }),
    });
    if (!res.ok) {
      console.error("[advertise] resend failed:", await res.text());
      return NextResponse.json({ error: "Could not send. Please email instead." }, { status: 502 });
    }
    return NextResponse.json({ ok: true });
  }

  const webhook = process.env.SUBMIT_WEBHOOK_URL;
  if (webhook) {
    await fetch(webhook, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        text: `New ad submission\n${summary}\n\n(images not forwarded — no RESEND_API_KEY set)`,
      }),
    });
    return NextResponse.json({ ok: true });
  }

  console.log("[advertise] no RESEND_API_KEY or SUBMIT_WEBHOOK_URL set. Submission:", text);
  return NextResponse.json({ ok: true });
}
