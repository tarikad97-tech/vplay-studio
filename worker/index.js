/* =========================================================
   VPLAY — الخادم الخفيف (Cloudflare Worker + Durable Object)
   المسارات:
     GET  /download/<id>  تمرير ملف اللعبة من موقعك + احتساب التحميل
     GET  /api/stats      عدد التحميلات ومتوسط التقييم لكل لعبة
     POST /api/rate       تسجيل تقييم زائر (1 إلى 5)
   كل ما عدا ذلك يُخدَّم كملفات ثابتة من الموقع.
   ========================================================= */
import { DurableObject } from "cloudflare:workers";
import { GAMES } from "./config.js";

const DEDUPE_MS = 10 * 60 * 1000;          // لا يُحتسب التحميل نفسه من الجهاز نفسه أكثر من مرة كل 10 دقائق
const DAY_MS = 24 * 60 * 60 * 1000;
const BOT_RE = /bot|crawl|spider|slurp|preview|facebookexternalhit|headless|monitor/i;

/* ---------------- التخزين: Durable Object (SQLite) ---------------- */
export class Stats extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.sql = ctx.storage.sql;
    this.sql.exec("CREATE TABLE IF NOT EXISTS downloads (game TEXT PRIMARY KEY, count INTEGER NOT NULL DEFAULT 0)");
    this.sql.exec("CREATE TABLE IF NOT EXISTS seen (key TEXT PRIMARY KEY, ts INTEGER NOT NULL)");
    this.sql.exec("CREATE TABLE IF NOT EXISTS ratings (game TEXT NOT NULL, voter TEXT NOT NULL, stars INTEGER NOT NULL, ts INTEGER NOT NULL, PRIMARY KEY (game, voter))");
  }

  recordDownload(game, voter) {
    const now = Date.now();
    const key = game + ":" + voter;
    const row = this.sql.exec("SELECT ts FROM seen WHERE key = ?", key).toArray()[0];
    if (row && now - row.ts < DEDUPE_MS) return false;
    this.sql.exec("INSERT INTO seen (key, ts) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET ts = excluded.ts", key, now);
    this.sql.exec("INSERT INTO downloads (game, count) VALUES (?, 1) ON CONFLICT(game) DO UPDATE SET count = count + 1", game);
    this.sql.exec("DELETE FROM seen WHERE ts < ?", now - DAY_MS);
    return true;
  }

  rate(game, voter, stars) {
    this.sql.exec(
      "INSERT INTO ratings (game, voter, stars, ts) VALUES (?, ?, ?, ?) ON CONFLICT(game, voter) DO UPDATE SET stars = excluded.stars, ts = excluded.ts",
      game, voter, stars, Date.now()
    );
    return this.summary(game, voter);
  }

  summary(game, voter) {
    const d = this.sql.exec("SELECT count FROM downloads WHERE game = ?", game).toArray()[0];
    const r = this.sql.exec("SELECT COUNT(*) AS n, AVG(stars) AS avg FROM ratings WHERE game = ?", game).toArray()[0];
    const mine = voter
      ? this.sql.exec("SELECT stars FROM ratings WHERE game = ? AND voter = ?", game, voter).toArray()[0]
      : null;
    return {
      downloads: d ? d.count : 0,
      rating: r && r.n > 0 ? { avg: Math.round(r.avg * 10) / 10, count: r.n } : null,
      mine: mine ? mine.stars : null
    };
  }

  all(ids, voter) {
    const out = {};
    for (const id of ids) out[id] = this.summary(id, voter);
    return out;
  }
}

/* ---------------- أدوات ---------------- */
function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" }
  });
}

async function voterId(request, env) {
  const ip = request.headers.get("CF-Connecting-IP") || "";
  const ua = request.headers.get("User-Agent") || "";
  const data = new TextEncoder().encode((env.HASH_SALT || "vplay") + "|" + ip + "|" + ua);
  const hash = await crypto.subtle.digest("SHA-256", data);
  return Array.from(new Uint8Array(hash)).slice(0, 16).map(b => b.toString(16).padStart(2, "0")).join("");
}

function stub(env) {
  return env.STATS.get(env.STATS.idFromName("global"));
}

/* ---------------- التحميل ---------------- */
async function handleDownload(request, env, ctx, id) {
  const game = Object.prototype.hasOwnProperty.call(GAMES, id) ? GAMES[id] : null;
  if (!game || !game.file || (request.method !== "GET" && request.method !== "HEAD")) {
    return new Response("Not found", { status: 404 });
  }

  const headers = new Headers();
  const range = request.headers.get("Range");
  if (range) headers.set("Range", range);

  let upstream;
  try {
    upstream = await fetch(game.file, {
      method: request.method,
      headers,
      redirect: "follow",
      cf: { cacheEverything: true, cacheTtl: 86400 }
    });
  } catch (err) {
    return new Response("الملف غير متاح مؤقتاً، حاول لاحقاً.", { status: 502 });
  }
  if (!upstream.ok) return new Response("الملف غير متاح مؤقتاً، حاول لاحقاً.", { status: 502 });

  const out = new Headers();
  for (const name of ["content-length", "content-range", "accept-ranges"]) {
    const v = upstream.headers.get(name);
    if (v) out.set(name, v);
  }
  out.set("content-type", "application/vnd.android.package-archive");
  out.set("content-disposition", 'attachment; filename="' + (game.filename || id + ".apk") + '"');
  out.set("cache-control", "no-store");
  out.set("x-content-type-options", "nosniff");

  /* يُحتسب التحميل عند بدء الملف فقط (وليس عند الاستئناف أو HEAD أو الزواحف) */
  const ua = request.headers.get("User-Agent") || "";
  const startsFromZero = !range || /^bytes=0-/.test(range);
  if (request.method === "GET" && startsFromZero && ua && !BOT_RE.test(ua)) {
    ctx.waitUntil(
      voterId(request, env).then(voter => stub(env).recordDownload(id, voter)).catch(() => {})
    );
  }

  return new Response(request.method === "HEAD" ? null : upstream.body, { status: upstream.status, headers: out });
}

/* ---------------- المسارات ---------------- */
export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    const path = url.pathname.replace(/\/+$/, "");

    if (path.startsWith("/download/")) {
      return handleDownload(request, env, ctx, decodeURIComponent(path.slice("/download/".length)));
    }

    if (path === "/api/stats" && request.method === "GET") {
      const voter = await voterId(request, env);
      return json(await stub(env).all(Object.keys(GAMES), voter));
    }

    if (path === "/api/rate" && request.method === "POST") {
      const origin = request.headers.get("Origin");
      if (!origin || new URL(origin).origin !== url.origin) return json({ error: "forbidden" }, 403);
      let body;
      try { body = JSON.parse((await request.text()).slice(0, 500)); } catch (e) { return json({ error: "bad_request" }, 400); }
      const id = body && body.id;
      const stars = body && body.stars;
      if (typeof id !== "string" || !Object.prototype.hasOwnProperty.call(GAMES, id)) return json({ error: "unknown_game" }, 404);
      if (!Number.isInteger(stars) || stars < 1 || stars > 5) return json({ error: "invalid_stars" }, 400);
      const voter = await voterId(request, env);
      return json(await stub(env).rate(id, voter, stars));
    }

    return env.ASSETS.fetch(request);
  }
};
