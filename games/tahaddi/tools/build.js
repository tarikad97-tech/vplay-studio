// يبني sw.js من قالب مع قائمة كل الملفات (للتخزين المسبق) ورقم إصدار جديد، ويولّد أيقونات PNG عند الطلب
const fs = require("fs"), path = require("path");
const root = path.join(__dirname, "..");
const skip = /^(_old|tests|tools|node_modules|\.vscode|sw\.js|offline-menu\.png|README.*|.*\.zip)$/;
const files = [];
(function walk(d, rel) {
  for (const f of fs.readdirSync(d)) {
    if (!rel && skip.test(f)) continue;
    const p = path.join(d, f), r = rel ? rel + "/" + f : f;
    fs.statSync(p).isDirectory() ? walk(p, r) : files.push(r);
  }
})(root, "");
const ver = Date.now().toString(36);
// "./" هو صفحة اللعبة نفسها. لا نخزّن index.html منفصلاً: بعض الاستضافات (مثل Cloudflare) تحوّله إلى "./" فيتخزّن كاستجابة محوَّلة ولا يعمل التطبيق المثبّت
const list = ["./", ...files.filter(f => f !== "index.html")];
fs.writeFileSync(path.join(root, "sw.js"), `"use strict";
/* Service Worker — يخزّن كل ملفات اللعبة محلياً للعمل بدون إنترنت. يُولَّد بالأمر: node tools/build.js */
const CACHE = "tahaddi-${ver}";
const FILES = ${JSON.stringify(list, null, 1)};
const SCOPE_PATH = new URL("./", self.location).pathname; // مثل /games/tahaddi/

// المتصفح يرفض تقديم استجابة "محوَّلة" لطلب تنقّل، فننسخها بلا علامة التحويل قبل تخزينها
async function clean(res) {
  if (!res.redirected) return res;
  return new Response(await res.blob(), { status: res.status, statusText: res.statusText, headers: res.headers });
}

self.addEventListener("install", e => {
  e.waitUntil(caches.open(CACHE).then(async c => {
    // نخزّن كل ملف على حدة كي لا يفشل التثبيت كله بسبب ملف اختياري مفقود
    await Promise.all(FILES.map(async f => {
      try {
        const req = new Request(f, { cache: "reload" });
        const res = await clean(await fetch(req));
        if (res.ok) await c.put(req, res);
      } catch (_) {}
    }));
  }).then(() => self.skipWaiting()));
});

self.addEventListener("activate", e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith("tahaddi-") && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});

self.addEventListener("fetch", e => {
  const r = e.request;
  if (r.method !== "GET") return;
  const u = new URL(r.url);
  if (u.origin !== location.origin || !u.pathname.startsWith(SCOPE_PATH)) return; // خارج مجلد اللعبة: لا نتدخل
  if (r.mode === "navigate") {
    // فتح اللعبة نفسها (من أيقونة التطبيق المثبّت أو الرابط): تُخدَّم دائماً من صفحة المجلد المخزّنة
    if (u.pathname === SCOPE_PATH || u.pathname === SCOPE_PATH + "index.html") {
      e.respondWith(caches.match("./").then(hit => hit || fetch(r)));
    }
    return; // أي صفحة أخرى داخل المجلد (مثل install.html) تذهب إلى الشبكة مباشرة
  }
  e.respondWith(caches.match(r, { ignoreSearch: true }).then(hit => hit || fetch(r).then(res => {
    if (res.ok && !res.redirected) { const cp = res.clone(); caches.open(CACHE).then(c => c.put(r, cp)); }
    return res;
  }).catch(() => Response.error())));
});
`);
console.log("sw.js built:", list.length, "files, version", ver);
