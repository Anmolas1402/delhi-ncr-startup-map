import { NextResponse } from "next/server";
import { SITE } from "@/lib/site";

export const runtime = "nodejs";

const MAX_FILE_BYTES = 2 * 1024 * 1024;

/**
 * Receives an ad submission and stores it.
 *
 * Primary route is the same Apps Script the digest subscribers use: the text
 * lands in an `ads` tab and the two uploads go to a Drive folder, so a payment
 * can actually be checked against a screenshot later.
 *
 * This used to fall through to console.log when nothing was configured, and
 * still answer the advertiser with `ok: true` — a form that takes someone's
 * money and then silently drops the submission. It now refuses in production
 * rather than pretending, and only logs when there is genuinely no store
 * configured *and* we are running locally.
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

  const store = process.env.SUBSCRIBERS_URL;
  const token = process.env.SUBSCRIBERS_TOKEN;
  if (store && token) {
    const encode = async (name: string) => {
      const f = files.find((x) => x.name === name);
      if (!f) return null;
      return {
        name: f.file.name,
        type: f.file.type,
        data: Buffer.from(await f.file.arrayBuffer()).toString("base64"),
      };
    };
    try {
      const res = await fetch(store, {
        method: "POST",
        headers: { "content-type": "application/json" },
        redirect: "follow",
        body: JSON.stringify({
          token,
          action: "ad",
          fields: text,
          banner: await encode("banner"),
          proof: await encode("proof"),
        }),
      });
      const out = (await res.json().catch(() => ({}))) as { ok?: boolean };
      if (res.ok && out.ok) return NextResponse.json({ ok: true });
      console.error("[advertise] store rejected the write:", res.status, out);
    } catch (err) {
      console.error("[advertise] store unreachable:", err);
    }
    return NextResponse.json(
      { error: "Could not save that. Please email it instead." },
      { status: 502 },
    );
  }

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

  // Nothing configured. In development that is expected; in production it
  // means an advertiser just paid and we have nowhere to put their ad, and
  // telling them "ok" would be the lie that costs the most.
  if (process.env.NODE_ENV !== "production") {
    console.log("[advertise] no store configured; submission:", text);
    return NextResponse.json({ ok: true });
  }
  console.error("[advertise] no store configured in production — submission dropped:", text.email);
  return NextResponse.json(
    { error: "Could not save that. Please email it instead." },
    { status: 503 },
  );
}
