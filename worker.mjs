import { DurableObject } from "cloudflare:workers";

const TYPES = ["exam", "review", "job", "transit", "campus"];
const MAX = 1024 * 1024;
const FILES = { "application/pdf": "pdf", "image/jpeg": "jpg", "image/png": "png" };
const uuid = "[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}";
const HEADERS = { "cache-control": "no-store", "x-content-type-options": "nosniff" };
const json = (data, status = 200) => Response.json(data, { status, headers: HEADERS });
const fail = (error, code = 400) => json({ error }, code);
const clean = (form, key, max) => {
  const s = form.get(key);
  return typeof s === "string" ? s.trim().slice(0, max) : "";
};
const keyFor = async (secret, value) => {
  const encoder = new TextEncoder();
  const key = await crypto.subtle.importKey("raw", encoder.encode(secret), {name:"HMAC",hash:"SHA-256"}, false, ["sign"]);
  return new Uint8Array(await crypto.subtle.sign("HMAC", key, encoder.encode(value)));
};
async function authorized(req, secret) {
  const given = req.headers.get("authorization") || "";
  if (!secret || !/^Bearer [!-~]{24,160}$/.test(given)) return false;
  const expected = await keyFor(secret, "moderation:v1");
  const actual = await keyFor(given.slice(7), "moderation:v1");
  return crypto.subtle.timingSafeEqual(expected, actual);
}
function external(s) {
  if (!s) return "";
  try {
    const u = new URL(s);
    return u.protocol === "https:" && u.hostname.includes(".") && !u.username && !u.password ? u.href : null;
  } catch { return null; }
}
function checkFile(type, b) {
  if (type === "application/pdf") return [37,80,68,70,45].every((x,i)=>b[i]===x);
  if (type === "image/jpeg") return b[0]===255 && b[1]===216 && b[2]===255;
  return [137,80,78,71,13,10,26,10].every((x,i)=>b[i]===x);
}
async function limitedForm(req) {
  if (!req.headers.get("content-type")?.startsWith("multipart/form-data;") || !req.body) return null;
  const limit = MAX + 24 * 1024;
  if (Number(req.headers.get("content-length")) > limit) return null;
  const reader = req.body.getReader();
  let len = 0, chunks = [];
  for (;;) {
    const {value, done} = await reader.read();
    if (done) break;
    len += value.byteLength;
    if (len > limit) { await reader.cancel(); return null; }
    chunks.push(value);
  }
  try { return await new Response(new Blob(chunks), {headers:{"content-type":req.headers.get("content-type")}}).formData(); }
  catch { return null; }
}
export default {
  async fetch(req, env) {
    const u = new URL(req.url);
    if (!u.pathname.startsWith("/api/community/")) return env.ASSETS.fetch(req);
    const moderation = u.pathname.startsWith("/api/community/admin/");
    if (!["GET","POST"].includes(req.method)) return fail("この操作には対応していません。", 405);
    if (req.method === "POST" && req.headers.get("origin") !== u.origin) return fail("同じサイトから操作してください。", 403);
    const secret = /^[!-~]{24,160}$/.test(env.COMMUNITY_ADMIN || "") ? env.COMMUNITY_ADMIN : "";
    if (moderation && !await authorized(req, secret)) return fail("管理キーを確認してください。", 401);
    if (!moderation && req.method === "POST" && !secret) return fail("投稿受付の準備中です。", 503);
    const h = new Headers(req.headers);
    h.delete("authorization");
    h.delete("x-board-client");
    if (req.method === "POST" && !moderation) {
      const ip = req.headers.get("CF-Connecting-IP") || "local";
      h.set("x-board-client", [...await keyFor(secret, "limit:v1:"+ip)].map(x=>x.toString(16).padStart(2,"0")).join(""));
    }
    try {
      return await env.COMMUNITY.getByName("community:" + u.hostname).fetch(new Request(req,{headers:h}));
    } catch {
      return fail("一時的に接続できません。時間をおいて再度お試しください。", 503);
    }
  }
};
const fields = "id,kind,title,detail,body,year,exam_type,url,file_type,created,event_date";
function validEventDate(value) {
  if (!/^20\d{2}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(value + "T00:00:00Z");
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0,10) === value;
}
export class Community extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.storage = ctx.storage;
    this.sql = ctx.storage.sql;
    this.sql.exec(`CREATE TABLE IF NOT EXISTS posts (
      id TEXT PRIMARY KEY, kind TEXT NOT NULL, title TEXT NOT NULL, detail TEXT NOT NULL, body TEXT NOT NULL,
      year TEXT NOT NULL, exam_type TEXT NOT NULL, url TEXT NOT NULL, file_type TEXT NOT NULL,
      created INTEGER NOT NULL, status TEXT NOT NULL, file BLOB);
      CREATE INDEX IF NOT EXISTS published ON posts(status, kind, created DESC);
      CREATE TABLE IF NOT EXISTS limits (client TEXT NOT NULL, created INTEGER NOT NULL);
      CREATE TABLE IF NOT EXISTS reports (post_id TEXT PRIMARY KEY, created INTEGER NOT NULL);
      CREATE TABLE IF NOT EXISTS event_dates (post_id TEXT PRIMARY KEY, event_date TEXT NOT NULL);
      CREATE INDEX IF NOT EXISTS events_by_date ON event_dates(event_date);`);
  }
  async fetch(req) {
    const u = new URL(req.url);
    const route = u.pathname.slice("/api/community/".length);
    const s = this.sql;
    const now = Date.now();
    if (route === "posts" && req.method === "GET") {
      const kind = u.searchParams.get("kind") || "exam";
      if (!TYPES.includes(kind)) return fail("投稿の種類を確認してください。");
      const q = (u.searchParams.get("q") || "").trim().toLowerCase().slice(0, 100);
      const year = (u.searchParams.get("year") || "").slice(0,4);
      const eventDate = u.searchParams.get("date") || "";
      if (eventDate && (kind !== "campus" || !validEventDate(eventDate))) return fail("活動日を確認してください。");
      const page = Math.min(100, Math.max(0, Number.parseInt(u.searchParams.get("page"),10) || 0));
      const rows = s.exec(`SELECT ${fields} FROM posts LEFT JOIN event_dates ON event_dates.post_id=posts.id WHERE status='published' AND kind=?
        AND (?='' OR instr(lower(title || ' ' || detail || ' ' || body),?)>0)
        AND (?='' OR year=?) AND (?='' OR event_date=?) ORDER BY created DESC,id LIMIT 21 OFFSET ?`,kind,q,q,year,year,eventDate,eventDate,page*20).toArray();
      return json({ posts:rows.slice(0,20), next:rows.length>20 });
    }
    if (req.method === "GET" && new RegExp("^(?:admin/)?file/"+uuid+"$").test(route)) {
      const id = route.split("/").at(-1);
      const row = s.exec("SELECT file,file_type,status FROM posts WHERE id=?",id).toArray()[0];
      if (!row?.file || (row.status!=="published" && !route.startsWith("admin/"))) return fail("添付ファイルはありません。",404);
      return new Response(row.file, {headers:{...HEADERS, "content-type":"application/octet-stream",
        "content-disposition":`attachment; filename="campus-${id.slice(0,8)}.${FILES[row.file_type]}"`, "content-security-policy":"default-src 'none'; sandbox"}});
    }
    if (route === "admin/posts" && req.method === "GET") {
      const state = u.searchParams.get("state");
      const page = Math.min(100, Math.max(0, Number.parseInt(u.searchParams.get("page"),10) || 0));
      const rows = s.exec(`SELECT ${fields}, status, EXISTS (SELECT 1 FROM reports WHERE post_id=posts.id) AS reported FROM posts LEFT JOIN event_dates ON event_dates.post_id=posts.id
        WHERE status=? ORDER BY reported DESC,created DESC,id LIMIT 31 OFFSET ?`,state==="published"?"published":"pending",page*30).toArray();
      return json({posts:rows.slice(0,30),next:rows.length>30});
    }
    if (req.method === "POST" && new RegExp("^admin/(publish|delete)/"+uuid+"$").test(route)) {
      const [,action,id] = route.split("/");
      if (action==="publish") s.exec("UPDATE posts SET status='published' WHERE id=?",id);
      else this.storage.transactionSync(() => {
        s.exec("DELETE FROM posts WHERE id=?", id);
        s.exec("DELETE FROM event_dates WHERE post_id=?",id);
      });
      s.exec("DELETE FROM reports WHERE post_id=?",id);
      return json({ok:true});
    }
    const report = new RegExp("^report/"+uuid+"$").test(route);
    if (req.method !== "POST" || (route !== "posts" && !report)) return fail("ページが見つかりません。",404);
    const client = req.headers.get("x-board-client");
    if (!client) return fail("送信できません。",403);
    s.exec("DELETE FROM limits WHERE created<?", now-3600000);
    if (s.exec("SELECT count(*) n FROM limits WHERE client=?",client).one().n >= 6 ||
        s.exec("SELECT count(*) n FROM limits").one().n >= 100) return fail("送信が集中しています。時間をおいて再度お試しください。",429);
    s.exec("INSERT INTO limits VALUES (?,?)",client,now);
    if (report) {
      const id = route.split("/").at(-1);
      s.exec("INSERT OR IGNORE INTO reports SELECT id, ? FROM posts WHERE id=? AND status='published'",now,id);
      return json({ok:true});
    }
    if (s.exec("SELECT count(*) n FROM posts WHERE status='pending'").one().n >= 100 ||
        s.exec("SELECT count(*) n FROM posts").one().n >= 1000) return fail("投稿受付が一時停止中です。",503);
    const f = await limitedForm(req);
    if (!f) return fail("添付は1 MB以下にしてください。",413);
    const kind=clean(f,"kind",12), title=clean(f,"title",100), detail=clean(f,"detail",100),
      body=clean(f,"body",3000), year=clean(f,"year",4), examType=clean(f,"exam_type",16), url=external(clean(f,"url",500));
    if (!TYPES.includes(kind) || !title || !body || f.get("consent") !== "on" || url === null)
      return fail("必須項目・共有ルール・HTTPSリンクを確認してください。");
    if (kind==="exam" && (!/^(19|20)\d{2}$/.test(year) || Number(year)>new Date().getUTCFullYear() ||
        !["中間","期末","小テスト","その他"].includes(examType))) return fail("年度と試験区分を確認してください。");
    const eventDate = clean(f,"event_date",32);
    if (eventDate && (kind !== "campus" || !validEventDate(eventDate))) return fail("活動日を確認してください。");
    if (kind==="job" && !url) return fail("募集元の公式URLを入力してください。");
    const attachment = f.get("file");
    let blob = null, type = "";
    if (attachment && typeof attachment !== "string" && attachment.size) {
      if (kind!=="exam" || attachment.size>MAX || !Object.hasOwn(FILES,attachment.type)) return fail("PDF・JPEG・PNGのみ、1 MB以下です。");
      blob = await attachment.arrayBuffer();
      type = attachment.type;
      if (!checkFile(type,new Uint8Array(blob))) return fail("ファイル形式を確認してください。");
    }
    if (s.exec("SELECT count(*) n FROM posts WHERE status='pending'").one().n >= 100 ||
        s.exec("SELECT count(*) n FROM posts").one().n >= 1000) return fail("投稿受付が一時停止中です。",503);
    const id = crypto.randomUUID();
    this.storage.transactionSync(() => {
      s.exec("INSERT INTO posts VALUES (?,?,?,?,?,?,?,?,?,?,?,?)",id,kind,title,detail,body,kind==="exam"?year:"",
        kind==="exam"?examType:"",url,type,now,"pending",blob);
      if (eventDate) s.exec("INSERT INTO event_dates (post_id,event_date) VALUES (?,?)",id,eventDate);
    });
    return json({id},201);
  }
}
