const MAX_IMAGE_BYTES = 4 * 1024 * 1024;
const ALLOWED_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);
const TYPES = new Set(["slides", "partners", "news"]);\nconst ADMISSION_STATUSES = new Set(["pending", "verified", "approved", "rejected"]);
const cors = (request, env) => {
  const origin = request.headers.get("Origin") || "";
  const allowed = (env.ALLOWED_ORIGINS || "https://quranhub1.github.io").split(",").map(x => x.trim());
  const headers = { "Access-Control-Allow-Methods": "GET,POST,PATCH,DELETE,OPTIONS", "Access-Control-Allow-Headers": "Content-Type,Authorization,X-Setup-Token", "Access-Control-Max-Age": "86400", "Vary": "Origin" };
  if (allowed.includes(origin)) headers["Access-Control-Allow-Origin"] = origin;
  return headers;
};
function json(data, status, headers = {}) { return new Response(JSON.stringify(data), { status: status || 200, headers: { "Content-Type": "application/json; charset=utf-8", "X-Content-Type-Options": "nosniff", "Cache-Control": "no-store", ...headers } }); }
function fail(message, status = 400, headers = {}) { return json({ error: message }, status, headers); }
function b64(bytes) { let s = ""; for (const b of new Uint8Array(bytes)) s += String.fromCharCode(b); return btoa(s).replace(/\+/g,"-").replace(/\//g,"_").replace(/=+$/,""); }
function unb64(s) { let value=s.replace(/-/g,"+").replace(/_/g,"/"); value += "=".repeat((4-value.length%4)%4); const raw=atob(value); return Uint8Array.from(raw,c=>c.charCodeAt(0)); }
async function digest(text) { return b64(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text))); }
async function passwordHash(password, salt) { const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(password), "PBKDF2", false, ["deriveBits"]); return b64(await crypto.subtle.deriveBits({ name:"PBKDF2", salt:unb64(salt), iterations:100000, hash:"SHA-256" }, key, 256)); }
async function limited(env, key, max = 8) { const now = Math.floor(Date.now()/1000), row = await env.DB.prepare("SELECT attempts,window_start FROM rate_limits WHERE key=?").bind(key).first(); if (row && now-row.window_start < 900 && row.attempts >= max) return false; if (!row || now-row.window_start >= 900) await env.DB.prepare("INSERT OR REPLACE INTO rate_limits(key,attempts,window_start) VALUES(?,1,?)").bind(key,now).run(); else await env.DB.prepare("UPDATE rate_limits SET attempts=attempts+1 WHERE key=?").bind(key).run(); return true; }
async function auth(request, env) { const h=request.headers.get("Authorization")||"", token=h.startsWith("Bearer ")?h.slice(7):""; if(!token || token.length<30) return null; const row=await env.DB.prepare("SELECT admins.id,admins.username FROM sessions JOIN admins ON admins.id=sessions.admin_id WHERE sessions.token_hash=? AND sessions.expires_at>?").bind(await digest(token),Math.floor(Date.now()/1000)).first(); return row||null; }
function cleanText(v,max=500) { return String(v||"").trim().slice(0,max); }
async function publicContent(env) { const rows=await env.DB.prepare("SELECT id,type,title,body,url,media_key,sort_order,group_key FROM content WHERE published=1 ORDER BY type,group_key,sort_order,created_at").all(); return rows.results.map(r=>({...r,image:r.media_key?"/api/media/"+encodeURIComponent(r.media_key):"",media_key:undefined})); }
export default { async fetch(request, env) {
  const headers=cors(request,env); if(request.method==="OPTIONS") return new Response(null,{status:204,headers});
  try {
  const url=new URL(request.url), path=url.pathname;
  if(path==="/api/health" && request.method==="GET") return json({ok:true,service:"prosper-shs-api",imageLimitBytes:MAX_IMAGE_BYTES},200,headers);
  if(path==="/api/public/content" && request.method==="GET") { try { const data=await publicContent(env); return json({content:data},{headers:{"Cache-Control":"public, max-age=60, s-maxage=300",...headers}}); } catch(e) { return fail("Content service is not ready.",503,headers); } }\n  if(path==="/api/public/admissions" && request.method==="POST") { const ip=request.headers.get("CF-Connecting-IP")||"unknown"; if(!await limited(env,"admission:"+ip,5)) return fail("Too many submissions. Please try again later.",429,headers); const b=await request.json().catch(()=>null); if(!b) return fail("Invalid application data.",400,headers); const name=cleanText(b.name,150),email=cleanText(b.email,200).toLowerCase(),phone=cleanText(b.phone,40),program=cleanText(b.program,150),message=cleanText(b.message,2000); if(name.length<3||!/^\\S+@\\S+\\.\\S+$/.test(email)||!program) return fail("Enter your full name, a valid email address and a programme.",400,headers); const id=crypto.randomUUID(); await env.DB.prepare("INSERT INTO admissions(id,full_name,email,phone,program,message,status) VALUES(?,?,?,?,?,?,?)").bind(id,name,email,phone,program,message,"pending").run(); return json({ok:true,reference:id,message:"Application enquiry received. The admissions team will review it."},201,headers); }
  if(path==="/api/auth/setup" && request.method==="POST") {
    if(!env.BOOTSTRAP_TOKEN) return fail("Initial setup is disabled.",404,headers);
    const supplied=request.headers.get("X-Setup-Token")||""; if(supplied!==env.BOOTSTRAP_TOKEN) return fail("Setup token is invalid.",403,headers);
    const count=await env.DB.prepare("SELECT COUNT(*) AS n FROM admins").first(); if(count.n) return fail("Administrator setup has already been completed.",409,headers);
    const body=await request.json().catch(()=>null); if(!body) return fail("Invalid JSON.",400,headers);
    const username=cleanText(body.username,50), password=String(body.password||""); if(!/^[a-zA-Z0-9._-]{4,50}$/.test(username)||password.length<12||password.length>200) return fail("Use a 4–50 character username and a password of at least 12 characters.",400,headers);
    const salt=b64(crypto.getRandomValues(new Uint8Array(16))), hash=await passwordHash(password,salt), id=crypto.randomUUID();
    await env.DB.prepare("INSERT INTO admins(id,username,password_salt,password_hash) VALUES(?,?,?,?)").bind(id,username,salt,hash).run(); return json({ok:true,message:"Administrator created. Remove the BOOTSTRAP_TOKEN secret after setup."},201,headers);
  }
  if(path==="/api/auth/login" && request.method==="POST") {
    const ip=request.headers.get("CF-Connecting-IP")||"unknown"; if(!await limited(env,"login:"+ip,8)) return fail("Too many login attempts. Try again in 15 minutes.",429,headers);
    const body=await request.json().catch(()=>null); if(!body) return fail("Invalid JSON.",400,headers);
    const username=cleanText(body.username,50), password=String(body.password||""); const row=await env.DB.prepare("SELECT id,username,password_salt,password_hash FROM admins WHERE username=?").bind(username).first();
    const hash=row?await passwordHash(password,row.password_salt):await passwordHash(password,"c2FtcGxlLXNhbHQ"); if(!row||hash!==row.password_hash) return fail("Incorrect username or password.",401,headers);
    const token=b64(crypto.getRandomValues(new Uint8Array(32))), expires=Math.floor(Date.now()/1000)+8*60*60; await env.DB.prepare("INSERT INTO sessions(token_hash,admin_id,expires_at) VALUES(?,?,?)").bind(await digest(token),row.id,expires).run();
    return json({token,expiresAt:expires,username:row.username},200,headers);
  }
  if(path==="/api/auth/logout" && request.method==="POST") { const token=(request.headers.get("Authorization")||"").replace(/^Bearer /,""); if(token) await env.DB.prepare("DELETE FROM sessions WHERE token_hash=?").bind(await digest(token)).run(); return json({ok:true},200,headers); }
  if(path.startsWith("/api/admin/")) {
    const user=await auth(request,env); if(!user) return fail("Administrator sign-in required.",401,headers);
    if(path==="/api/admin/content" && request.method==="GET") return json({content:await publicContent(env)},200,headers);\n    if(path==="/api/admin/admissions" && request.method==="GET") { const rows=await env.DB.prepare("SELECT id,full_name,email,phone,program,message,status,admin_note,created_at,updated_at FROM admissions ORDER BY created_at DESC LIMIT 500").all(); return json({admissions:rows.results},200,headers); }\n    const admissionMatch=path.match(/^\\/api\\/admin\\/admissions\\/([a-zA-Z0-9-]+)$/); if(admissionMatch && request.method==="PATCH") { const b=await request.json().catch(()=>null); if(!b||!ADMISSION_STATUSES.has(b.status)) return fail("Choose a valid admissions status.",400,headers); const note=cleanText(b.admin_note,2000); const result=await env.DB.prepare("UPDATE admissions SET status=?,admin_note=?,updated_at=CURRENT_TIMESTAMP WHERE id=?").bind(b.status,note,admissionMatch[1]).run(); if(!result.meta.changes) return fail("Application not found.",404,headers); return json({ok:true},200,headers); }
    if(path==="/api/admin/content" && request.method==="POST") {
      const body=await request.json().catch(()=>null); if(!body||!TYPES.has(body.type)) return fail("Invalid content type or JSON.",400,headers);
      const id=crypto.randomUUID(), title=cleanText(body.title,150), bodyText=cleanText(body.body,1000), link=cleanText(body.url,500), mediaKey=cleanText(body.media_key,300), order=Number.isFinite(body.sort_order)?Math.max(0,Math.min(10000,body.sort_order)):0;
      if(!title) return fail("A title is required.",400,headers); if(link && !link.startsWith("https://")) return fail("Links must use https://.",400,headers);
      await env.DB.prepare("INSERT INTO content(id,type,title,body,url,media_key,sort_order,published,group_key) VALUES(?,?,?,?,?,?,?,?,?)").bind(id,body.type,title,bodyText,link,mediaKey,order,body.published===false?0:1,groupKey).run(); return json({ok:true,id},201,headers);
    }
    const match=path.match(/^\/api\/admin\/content\/([a-zA-Z0-9-]+)$/); if(match && request.method==="DELETE") { const row=await env.DB.prepare("SELECT media_key FROM content WHERE id=?").bind(match[1]).first(); if(row?.media_key) await env.MEDIA.delete(row.media_key); await env.DB.prepare("DELETE FROM content WHERE id=?").bind(match[1]).run(); return json({ok:true},200,headers); }
    const mediaMatch=path.match(/^\/api\/admin\/media\/([a-zA-Z0-9-]+)$/); if(mediaMatch && request.method==="DELETE") { const key=decodeURIComponent(mediaMatch[1]); await env.MEDIA.delete(key); await env.DB.prepare("UPDATE content SET media_key='' WHERE media_key=?").bind(key).run(); return json({ok:true},200,headers); }
    if(path==="/api/admin/media" && request.method==="POST") {
      const type=request.headers.get("Content-Type")||""; if(!ALLOWED_TYPES.has(type)) return fail("Only JPEG, PNG and WebP images are accepted.",415,headers);
      const declared=Number(request.headers.get("Content-Length")||0); if(declared>MAX_IMAGE_BYTES) return fail("Image exceeds the 4 MB limit.",413,headers);
      const bytes=await request.arrayBuffer(); if(bytes.byteLength===0||bytes.byteLength>MAX_IMAGE_BYTES) return fail("Image must be between 1 byte and 4 MB.",413,headers);
      const sig=new Uint8Array(bytes.slice(0,12)); const valid=type==="image/jpeg"?sig[0]===255&&sig[1]===216&&sig[2]===255:type==="image/png"?sig[0]===137&&sig[1]===80&&sig[2]===78&&sig[3]===71:sig[0]===82&&sig[1]===73&&sig[2]===70&&sig[3]===70&&sig[8]===87&&sig[9]===69&&sig[10]===66&&sig[11]===80; if(!valid) return fail("The uploaded file does not match its image format.",415,headers);
      const ext=type==="image/jpeg"?"jpg":type==="image/png"?"png":"webp", key="uploads/"+crypto.randomUUID()+"."+ext; await env.MEDIA.put(key,bytes,{httpMetadata:{contentType:type,cacheControl:"public, max-age=31536000, immutable"}}); return json({ok:true,key,bytes:bytes.byteLength,url:"/api/media/"+encodeURIComponent(key)},201,headers);
    }
  }
  const media=url.pathname.match(/^\/api\/media\/(.+)$/); if(media && request.method==="GET") { const key=decodeURIComponent(media[1]); const obj=await env.MEDIA.get(key); if(!obj) return new Response("Not found",{status:404}); const h=new Headers(); obj.writeHttpMetadata(h); h.set("ETag",obj.httpEtag); h.set("X-Content-Type-Options","nosniff"); h.set("Cache-Control","public, max-age=31536000, immutable"); return new Response(obj.body,{headers:h}); }
  return fail("Not found.",404,headers);
  } catch (error) { console.error("Prosper SHS API error:", error?.stack || error); return fail("Internal server error. Check Worker logs.",500,headers); }
} };
