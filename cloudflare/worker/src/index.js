const MAX_IMAGE_BYTES = 4 * 1024 * 1024;
const ALLOWED_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);
const CONTENT_TYPES = new Set(["slides", "partners", "news"]);
const CAROUSEL_GROUPS = new Set(["home", "admissions", "campus", "student-life", "facilities"]);
const ADMISSION_STATUSES = new Set(["pending", "verified", "approved", "rejected"]);

const cors = (request, env) => {
  const origin = request.headers.get("Origin") || "";
  const allowed = (env.ALLOWED_ORIGINS || "https://quranhub1.github.io").split(",").map(x => x.trim());
  const headers = {
    "Access-Control-Allow-Methods": "GET,POST,PATCH,DELETE,OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type,Authorization,X-Setup-Token",
    "Access-Control-Max-Age": "86400",
    "Vary": "Origin"
  };
  if (allowed.includes(origin)) headers["Access-Control-Allow-Origin"] = origin;
  return headers;
};
function json(data, status = 200, headers = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8", "X-Content-Type-Options": "nosniff", "Cache-Control": "no-store", ...headers }
  });
}
function fail(message, status = 400, headers = {}) { return json({ error: message }, status, headers); }
function b64(bytes) {
  let s = "";
  for (const b of new Uint8Array(bytes)) s += String.fromCharCode(b);
  return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}
function unb64(s) {
  let value = s.replace(/-/g, "+").replace(/_/g, "/");
  value += "=".repeat((4 - value.length % 4) % 4);
  return Uint8Array.from(atob(value), c => c.charCodeAt(0));
}
async function digest(value) {
  return b64(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value)));
}
async function passwordHash(password, salt) {
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(password), "PBKDF2", false, ["deriveBits"]);
  return b64(await crypto.subtle.deriveBits({ name: "PBKDF2", salt: unb64(salt), iterations: 100000, hash: "SHA-256" }, key, 256));
}
async function limited(env, key, max = 8) {
  const now = Math.floor(Date.now() / 1000);
  const row = await env.DB.prepare("SELECT attempts,window_start FROM rate_limits WHERE key=?").bind(key).first();
  if (row && now - row.window_start < 900 && row.attempts >= max) return false;
  if (!row || now - row.window_start >= 900) {
    await env.DB.prepare("INSERT OR REPLACE INTO rate_limits(key,attempts,window_start) VALUES(?,1,?)").bind(key, now).run();
  } else {
    await env.DB.prepare("UPDATE rate_limits SET attempts=attempts+1 WHERE key=?").bind(key).run();
  }
  return true;
}
async function auth(request, env) {
  const header = request.headers.get("Authorization") || "";
  const token = header.startsWith("Bearer ") ? header.slice(7) : "";
  if (!token || token.length < 30) return null;
  return await env.DB.prepare(
    "SELECT admins.id,admins.username FROM sessions JOIN admins ON admins.id=sessions.admin_id WHERE sessions.token_hash=? AND sessions.expires_at>?"
  ).bind(await digest(token), Math.floor(Date.now() / 1000)).first();
}
function cleanText(value, max = 500) { return String(value ?? "").trim().slice(0, max); }
function mediaUrl(key) { if (!key) return ""; if (key.startsWith("static:")) return "/" + key.slice(7).replace(/^\\/+/, ""); return "/api/media/" + encodeURIComponent(key); }
async function publicContent(env) {
  const rows = await env.DB.prepare(
    "SELECT id,type,title,body,url,media_key,sort_order,group_key FROM content WHERE published=1 ORDER BY type,group_key,sort_order,created_at"
  ).all();
  return rows.results.map(row => ({ ...row, image: mediaUrl(row.media_key), media_key: undefined }));
}
async function adminContent(env) {
  const rows = await env.DB.prepare(
    "SELECT id,type,title,body,url,media_key,sort_order,group_key,published,created_at,updated_at FROM content ORDER BY type,group_key,sort_order,created_at"
  ).all();
  return rows.results.map(row => ({ ...row, image: mediaUrl(row.media_key), media_key: undefined }));
}
function validEmail(value) { return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value); }

export default {
  async fetch(request, env) {
    const headers = cors(request, env);
    if (request.method === "OPTIONS") return new Response(null, { status: 204, headers });
    try {
      const url = new URL(request.url);
      const path = url.pathname;

      if (path === "/api/health" && request.method === "GET") {
        return json({ ok: true, service: "prosper-shs-api", imageLimitBytes: MAX_IMAGE_BYTES }, 200, headers);
      }
      if (path === "/api/public/content" && request.method === "GET") {
        try {
          return json({ content: await publicContent(env) }, 200, { "Cache-Control": "public, max-age=60, s-maxage=300", ...headers });
        } catch (error) {
          console.error("Public content query failed:", error);
          return fail("Content service is not ready. Apply the latest database migration.", 503, headers);
        }
      }

      if (path === "/api/public/admissions" && request.method === "POST") {
        const ip = request.headers.get("CF-Connecting-IP") || "unknown";
        if (!await limited(env, "admission:" + ip, 5)) return fail("Too many submissions. Please try again later.", 429, headers);
        const body = await request.json().catch(() => null);
        if (!body || typeof body !== "object") return fail("Invalid application data.", 400, headers);
        if (cleanText(body.website, 200)) return fail("Application could not be accepted.", 400, headers);
        const name = cleanText(body.name, 150);
        const email = cleanText(body.email, 200).toLowerCase();
        const phone = cleanText(body.phone, 40);
        const program = cleanText(body.program, 150);
        const message = cleanText(body.message, 2000);
        if (name.length < 3 || !validEmail(email) || !program) {
          return fail("Enter your full name, a valid email address and a programme.", 400, headers);
        }
        const id = crypto.randomUUID();
        await env.DB.prepare(
          "INSERT INTO admissions(id,full_name,email,phone,program,message,status) VALUES(?,?,?,?,?,?,?)"
        ).bind(id, name, email, phone, program, message, "pending").run();
        await env.DB.prepare(
          "INSERT INTO admission_status_history(id,application_id,from_status,to_status,admin_note,changed_by) VALUES(?,?,?,?,?,?)"
        ).bind(crypto.randomUUID(), id, "", "pending", "Application received", "system").run();
        return json({ ok: true, reference: "PSH-" + id.slice(0, 8).toUpperCase(), message: "Application enquiry received. The admissions team will review it." }, 201, headers);
      }

      if (path === "/api/public/enquiries" && request.method === "POST") {
        const ip = request.headers.get("CF-Connecting-IP") || "unknown";
        if (!await limited(env, "enquiry:" + ip, 8)) return fail("Too many enquiries. Please try again later.", 429, headers);
        const body = await request.json().catch(() => null);
        if (!body || typeof body !== "object") return fail("Invalid enquiry data.", 400, headers);
        if (cleanText(body.website, 200)) return fail("Enquiry could not be accepted.", 400, headers);
        const name = cleanText(body.name, 150);
        const email = cleanText(body.email, 200).toLowerCase();
        const phone = cleanText(body.phone, 40);
        const subject = cleanText(body.subject, 180);
        const message = cleanText(body.message, 3000);
        if (name.length < 3 || !validEmail(email) || message.length < 5) return fail("Enter your name, a valid email address and a message.", 400, headers);
        const id = crypto.randomUUID();
        await env.DB.prepare("INSERT INTO enquiries(id,full_name,email,phone,subject,message,status) VALUES(?,?,?,?,?,?,?)")
          .bind(id, name, email, phone, subject, message, "pending").run();
        await env.DB.prepare("INSERT INTO enquiry_status_history(id,enquiry_id,from_status,to_status,admin_note,changed_by) VALUES(?,?,?,?,?,?)")
          .bind(crypto.randomUUID(), id, "", "pending", "Enquiry received", "system").run();
        return json({ ok: true, reference: "ENQ-" + id.slice(0, 8).toUpperCase(), message: "Your enquiry has been received." }, 201, headers);
      }

      if (path === "/api/auth/setup" && request.method === "POST") {
        if (!env.BOOTSTRAP_TOKEN) return fail("Initial setup is disabled.", 404, headers);
        const supplied = request.headers.get("X-Setup-Token") || "";
        if (supplied !== env.BOOTSTRAP_TOKEN) return fail("Setup token is invalid.", 403, headers);
        const count = await env.DB.prepare("SELECT COUNT(*) AS n FROM admins").first();
        if (count.n) return fail("Administrator setup has already been completed.", 409, headers);
        const body = await request.json().catch(() => null);
        if (!body) return fail("Invalid JSON.", 400, headers);
        const username = cleanText(body.username, 50);
        const password = String(body.password || "");
        if (!/^[a-zA-Z0-9._-]{4,50}$/.test(username) || password.length < 12 || password.length > 200) {
          return fail("Use a 4–50 character username and a password of at least 12 characters.", 400, headers);
        }
        const salt = b64(crypto.getRandomValues(new Uint8Array(16)));
        const hash = await passwordHash(password, salt);
        await env.DB.prepare("INSERT INTO admins(id,username,password_salt,password_hash) VALUES(?,?,?,?)")
          .bind(crypto.randomUUID(), username, salt, hash).run();
        return json({ ok: true, message: "Administrator created. Remove the BOOTSTRAP_TOKEN secret after setup." }, 201, headers);
      }

      if (path === "/api/auth/login" && request.method === "POST") {
        const ip = request.headers.get("CF-Connecting-IP") || "unknown";
        if (!await limited(env, "login:" + ip, 8)) return fail("Too many login attempts. Try again in 15 minutes.", 429, headers);
        const body = await request.json().catch(() => null);
        if (!body) return fail("Invalid JSON.", 400, headers);
        const username = cleanText(body.username, 50);
        const password = String(body.password || "");
        const row = await env.DB.prepare("SELECT id,username,password_salt,password_hash FROM admins WHERE username=?").bind(username).first();
        const hash = row ? await passwordHash(password, row.password_salt) : await passwordHash(password, "c2FtcGxlLXNhbHQ");
        if (!row || hash !== row.password_hash) return fail("Incorrect username or password.", 401, headers);
        const token = b64(crypto.getRandomValues(new Uint8Array(32)));
        const expires = Math.floor(Date.now() / 1000) + 8 * 60 * 60;
        await env.DB.prepare("INSERT INTO sessions(token_hash,admin_id,expires_at) VALUES(?,?,?)").bind(await digest(token), row.id, expires).run();
        return json({ token, expiresAt: expires, username: row.username }, 200, headers);
      }
      if (path === "/api/auth/logout" && request.method === "POST") {
        const token = (request.headers.get("Authorization") || "").replace(/^Bearer /, "");
        if (token) await env.DB.prepare("DELETE FROM sessions WHERE token_hash=?").bind(await digest(token)).run();
        return json({ ok: true }, 200, headers);
      }

      if (path.startsWith("/api/admin/")) {
        const user = await auth(request, env);
        if (!user) return fail("Administrator sign-in required.", 401, headers);

        if (path === "/api/admin/content" && request.method === "GET") {
          return json({ content: await adminContent(env) }, 200, headers);
        }
        if (path === "/api/admin/content" && request.method === "POST") {
          const body = await request.json().catch(() => null);
          if (!body || !CONTENT_TYPES.has(body.type)) return fail("Invalid content type or JSON.", 400, headers);
          const title = cleanText(body.title, 150);
          const bodyText = cleanText(body.body, 1000);
          const link = cleanText(body.url, 500);
          const mediaKey = cleanText(body.media_key, 300);
          const groupKey = body.type === "slides" ? cleanText(body.group_key || "home", 40) : cleanText(body.group_key || "home", 40);
          const sortOrder = Number.isFinite(body.sort_order) ? Math.max(0, Math.min(10000, body.sort_order)) : 0;
          if (!title) return fail("A title is required.", 400, headers);
          if (link && !/^https:\/\//i.test(link)) return fail("Links must use https://.", 400, headers);
          if (body.type === "slides" && !CAROUSEL_GROUPS.has(groupKey)) return fail("Choose a valid carousel section.", 400, headers);
          await env.DB.prepare(
            "INSERT INTO content(id,type,title,body,url,media_key,sort_order,published,group_key) VALUES(?,?,?,?,?,?,?,?,?)"
          ).bind(crypto.randomUUID(), body.type, title, bodyText, link, mediaKey, sortOrder, body.published === false ? 0 : 1, groupKey).run();
          return json({ ok: true }, 201, headers);
        }

        const contentMatch = path.match(/^\/api\/admin\/content\/([a-zA-Z0-9-]+)$/);
        if (contentMatch && request.method === "PATCH") {
          const body = await request.json().catch(() => null);
          if (!body || typeof body !== "object") return fail("Invalid content update.", 400, headers);
          const existing = await env.DB.prepare("SELECT * FROM content WHERE id=?").bind(contentMatch[1]).first();
          if (!existing) return fail("Content item not found.", 404, headers);
          const title = cleanText(body.title ?? existing.title, 150);
          const bodyText = cleanText(body.body ?? existing.body, 1000);
          const link = cleanText(body.url ?? existing.url, 500);
          const mediaKey = cleanText(body.media_key ?? existing.media_key, 300);
          const groupKey = cleanText(body.group_key ?? existing.group_key ?? "home", 40);
          const sortOrder = Number.isFinite(body.sort_order) ? Math.max(0, Math.min(10000, body.sort_order)) : existing.sort_order;
          const published = body.published === undefined ? existing.published : (body.published ? 1 : 0);
          if (!title) return fail("A title is required.", 400, headers);
          if (link && !/^https:\/\//i.test(link)) return fail("Links must use https://.", 400, headers);
          if (existing.type === "slides" && !CAROUSEL_GROUPS.has(groupKey)) return fail("Choose a valid carousel section.", 400, headers);
          await env.DB.prepare(
            "UPDATE content SET title=?,body=?,url=?,media_key=?,group_key=?,sort_order=?,published=?,updated_at=CURRENT_TIMESTAMP WHERE id=?"
          ).bind(title, bodyText, link, mediaKey, groupKey, sortOrder, published, contentMatch[1]).run();
          if (existing.media_key && mediaKey !== existing.media_key) await env.MEDIA.delete(existing.media_key);
          return json({ ok: true }, 200, headers);
        }
        if (contentMatch && request.method === "DELETE") {
          const row = await env.DB.prepare("SELECT media_key FROM content WHERE id=?").bind(contentMatch[1]).first();
          if (!row) return fail("Content item not found.", 404, headers);
          if (row.media_key) await env.MEDIA.delete(row.media_key);
          await env.DB.prepare("DELETE FROM content WHERE id=?").bind(contentMatch[1]).run();
          return json({ ok: true }, 200, headers);
        }

        if (path === "/api/admin/admissions" && request.method === "GET") {
          const rows = await env.DB.prepare(
            "SELECT id,full_name,email,phone,program,message,status,admin_note,created_at,updated_at FROM admissions ORDER BY created_at DESC LIMIT 500"
          ).all();
          return json({ admissions: rows.results }, 200, headers);
        }
        const historyMatch = path.match(/^\/api\/admin\/admissions\/([a-zA-Z0-9-]+)\/history$/);
        if (historyMatch && request.method === "GET") {
          const rows = await env.DB.prepare(
            "SELECT id,from_status,to_status,admin_note,changed_by,created_at FROM admission_status_history WHERE application_id=? ORDER BY created_at DESC LIMIT 100"
          ).bind(historyMatch[1]).all();
          return json({ history: rows.results }, 200, headers);
        }
        const admissionMatch = path.match(/^\/api\/admin\/admissions\/([a-zA-Z0-9-]+)$/);
        if (admissionMatch && request.method === "PATCH") {
          const body = await request.json().catch(() => null);
          if (!body || !ADMISSION_STATUSES.has(body.status)) return fail("Choose a valid admissions status.", 400, headers);
          const current = await env.DB.prepare("SELECT status FROM admissions WHERE id=?").bind(admissionMatch[1]).first();
          if (!current) return fail("Application not found.", 404, headers);
          const note = cleanText(body.admin_note, 2000);
          await env.DB.prepare("UPDATE admissions SET status=?,admin_note=?,updated_at=CURRENT_TIMESTAMP WHERE id=?")
            .bind(body.status, note, admissionMatch[1]).run();
          await env.DB.prepare(
            "INSERT INTO admission_status_history(id,application_id,from_status,to_status,admin_note,changed_by) VALUES(?,?,?,?,?,?)"
          ).bind(crypto.randomUUID(), admissionMatch[1], current.status, body.status, note, user.username).run();
          return json({ ok: true }, 200, headers);
        }

        if (path === "/api/admin/enquiries" && request.method === "GET") {
          const rows = await env.DB.prepare("SELECT id,full_name,email,phone,subject,message,status,admin_note,created_at,updated_at FROM enquiries ORDER BY created_at DESC LIMIT 500").all();
          return json({ enquiries: rows.results }, 200, headers);
        }
        if (path.startsWith("/api/admin/enquiries/")) {
          const parts = path.split("/").filter(Boolean);
          const isHistory = parts[4] === "history";
          const enquiryId = parts[3];
          if (isHistory && request.method === "GET") {
            const rows = await env.DB.prepare("SELECT id,from_status,to_status,admin_note,changed_by,created_at FROM enquiry_status_history WHERE enquiry_id=? ORDER BY created_at DESC LIMIT 100").bind(enquiryId).all();
            return json({ history: rows.results }, 200, headers);
          }
          if (!isHistory && request.method === "PATCH") {
            const body = await request.json().catch(() => null);
            const allowed = new Set(["pending", "reviewed", "responded", "closed"]);
            if (!body || !allowed.has(body.status)) return fail("Choose a valid enquiry status.", 400, headers);
            const current = await env.DB.prepare("SELECT status FROM enquiries WHERE id=?").bind(enquiryId).first();
            if (!current) return fail("Enquiry not found.", 404, headers);
            const note = cleanText(body.admin_note, 2000);
            await env.DB.prepare("UPDATE enquiries SET status=?,admin_note=?,updated_at=CURRENT_TIMESTAMP WHERE id=?").bind(body.status, note, enquiryId).run();
            await env.DB.prepare("INSERT INTO enquiry_status_history(id,enquiry_id,from_status,to_status,admin_note,changed_by) VALUES(?,?,?,?,?,?)").bind(crypto.randomUUID(), enquiryId, current.status, body.status, note, user.username).run();
            return json({ ok: true }, 200, headers);
          }
        }

        if (path === "/api/admin/media" && request.method === "POST") {
          const type = (request.headers.get("Content-Type") || "").split(";")[0].trim();
          if (!ALLOWED_TYPES.has(type)) return fail("Only JPEG, PNG and WebP images are accepted.", 415, headers);
          const declared = Number(request.headers.get("Content-Length") || 0);
          if (declared > MAX_IMAGE_BYTES) return fail("Image exceeds the 4 MB limit.", 413, headers);
          const bytes = await request.arrayBuffer();
          if (bytes.byteLength === 0 || bytes.byteLength > MAX_IMAGE_BYTES) return fail("Image must be between 1 byte and 4 MB.", 413, headers);
          const sig = new Uint8Array(bytes.slice(0, 12));
          const valid = type === "image/jpeg" ? sig[0] === 255 && sig[1] === 216 && sig[2] === 255 :
            type === "image/png" ? sig[0] === 137 && sig[1] === 80 && sig[2] === 78 && sig[3] === 71 :
            sig[0] === 82 && sig[1] === 73 && sig[2] === 70 && sig[3] === 70 && sig[8] === 87 && sig[9] === 69 && sig[10] === 66 && sig[11] === 80;
          if (!valid) return fail("The uploaded file does not match its image format.", 415, headers);
          const ext = type === "image/jpeg" ? "jpg" : type === "image/png" ? "png" : "webp";
          const key = "uploads/" + crypto.randomUUID() + "." + ext;
          await env.MEDIA.put(key, bytes, { httpMetadata: { contentType: type, cacheControl: "public, max-age=31536000, immutable" } });
          return json({ ok: true, key, bytes: bytes.byteLength, url: mediaUrl(key) }, 201, headers);
        }
      }

      const media = path.match(/^\/api\/media\/(.+)$/);
      if (media && request.method === "GET") {
        const key = decodeURIComponent(media[1]);
        const object = await env.MEDIA.get(key);
        if (!object) return new Response("Not found", { status: 404 });
        const responseHeaders = new Headers();
        object.writeHttpMetadata(responseHeaders);
        responseHeaders.set("ETag", object.httpEtag);
        responseHeaders.set("X-Content-Type-Options", "nosniff");
        responseHeaders.set("Cache-Control", "public, max-age=31536000, immutable");
        return new Response(object.body, { headers: responseHeaders });
      }
      return fail("Not found.", 404, headers);
    } catch (error) {
      console.error("Prosper SHS API error:", error?.stack || error);
      return fail("Internal server error. Check Worker logs.", 500, headers);
    }
  }
};