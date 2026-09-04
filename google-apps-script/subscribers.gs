/**
 * Subscriber store for the Delhi NCR Startup Map daily digest.
 *
 * The site has no database on purpose — data/*.json is committed and read at
 * build time. Subscriber emails cannot live there: they are personal data, and
 * the daily refresh rewrites that directory. So they live in a Google Sheet,
 * and this script is the only thing that touches it.
 *
 * ── Setup (about three minutes) ────────────────────────────────────────────
 * 1. Create a Google Sheet. Name the first tab `subscribers`.
 * 2. Extensions -> Apps Script. Delete the placeholder, paste this file.
 * 3. Replace SHARED_TOKEN below with a long random string. Generate one with:
 *      node -e "console.log(require('crypto').randomBytes(24).toString('hex'))"
 * 4. Deploy -> New deployment -> Web app.
 *      Execute as:        Me
 *      Who has access:    Anyone
 *    "Anyone" is required — Vercel and GitHub Actions call this unauthenticated.
 *    The URL is unguessable and every request must carry the token, so the URL
 *    plus the token together are the credential.
 * 5. Copy the deployment URL. Set it as SUBSCRIBERS_URL and the token as
 *    SUBSCRIBERS_TOKEN, in both Vercel and GitHub Actions secrets.
 *
 * Re-deploy after any edit: Deploy -> Manage deployments -> pencil -> Version:
 * New version. Editing the code alone changes nothing that is live.
 *
 * Do NOT test doPost with curl. Apps Script answers a POST with a 302 to
 * script.googleusercontent.com, and curl mishandles that redirect: it returns
 * Google's "Sorry, unable to open the file at present" HTML page *even though
 * the write succeeded*. An hour went into chasing a bug that was not there.
 * Node's fetch follows the same redirect correctly and returns the JSON, which
 * is what the site and the digest script both use:
 *
 *   node -e "fetch(URL,{method:'POST',headers:{'content-type':'application/json'},
 *     body:JSON.stringify({token:T,action:'subscribe',email:'x@y.com'})})
 *     .then(r=>r.json()).then(console.log)"
 *
 * GET is fine from curl.
 */

const SHARED_TOKEN = "PUT_A_LONG_RANDOM_STRING_HERE";
const SHEET_NAME = "subscribers";
const HEADERS = ["id", "name", "email", "interests", "status", "createdAt", "lastSentAt"];

function sheet_() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sh = ss.getSheetByName(SHEET_NAME) || ss.insertSheet(SHEET_NAME);
  if (sh.getLastRow() === 0) {
    sh.appendRow(HEADERS);
    sh.setFrozenRows(1);
  }
  return sh;
}

function rows_(sh) {
  const values = sh.getDataRange().getValues();
  return values.slice(1).map((r, i) => {
    const o = { _row: i + 2 };
    HEADERS.forEach((h, c) => (o[h] = r[c]));
    return o;
  });
}

const json_ = (obj) =>
  ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);

/** Apps Script has no crypto.randomUUID; Utilities.getUuid is the equivalent. */
const newId_ = () => Utilities.getUuid().replace(/-/g, "").slice(0, 20);

function doPost(e) {
  let body;
  try {
    body = JSON.parse(e.postData.contents);
  } catch (err) {
    return json_({ error: "bad json" });
  }
  if (body.token !== SHARED_TOKEN) return json_({ error: "unauthorised" });

  const sh = sheet_();
  const lock = LockService.getScriptLock();
  // Two people subscribing in the same second would otherwise write the same
  // row twice, or clobber each other's append.
  lock.waitLock(20000);
  try {
    if (body.action === "subscribe") {
      const email = String(body.email || "").trim().toLowerCase();
      if (!email) return json_({ error: "email required" });
      const interests = Array.isArray(body.interests) ? body.interests.join("|") : "";
      const existing = rows_(sh).find((r) => String(r.email).toLowerCase() === email);
      if (existing) {
        // Re-subscribing is how someone comes back after unsubscribing, and how
        // they change their interests. Never create a second row for one email.
        sh.getRange(existing._row, 2).setValue(body.name || existing.name);
        sh.getRange(existing._row, 4).setValue(interests);
        sh.getRange(existing._row, 5).setValue("active");
        return json_({ ok: true, id: existing.id, existing: true });
      }
      const id = newId_();
      sh.appendRow([id, body.name || "", email, interests, "active", new Date().toISOString(), ""]);
      return json_({ ok: true, id: id, existing: false });
    }

    if (body.action === "unsubscribe") {
      const row = rows_(sh).find((r) => r.id === body.id);
      if (!row) return json_({ error: "not found" });
      sh.getRange(row._row, 5).setValue("unsubscribed");
      return json_({ ok: true });
    }

    if (body.action === "mark-sent") {
      // Recorded after a digest goes out, so a half-failed send is visible in
      // the sheet rather than guessed at.
      const when = new Date().toISOString();
      const byId = {};
      rows_(sh).forEach((r) => (byId[r.id] = r._row));
      (body.ids || []).forEach((id) => {
        if (byId[id]) sh.getRange(byId[id], 7).setValue(when);
      });
      return json_({ ok: true });
    }

    return json_({ error: "unknown action" });
  } finally {
    lock.releaseLock();
  }
}

function doGet(e) {
  if (e.parameter.token !== SHARED_TOKEN) return json_({ error: "unauthorised" });
  const active = rows_(sheet_())
    .filter((r) => r.status === "active" && r.email)
    .map((r) => ({
      id: r.id,
      name: r.name,
      email: r.email,
      interests: String(r.interests || "").split("|").filter(Boolean),
    }));
  return json_({ subscribers: active });
}
