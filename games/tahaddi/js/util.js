"use strict";
/* ==========================================================
   util.js — أدوات مساعدة عامة (عشوائية قابلة للتثبيت، رياضيات، تنسيق)
   يعمل في المتصفح وفي Node (للاختبارات) عبر الكائن العام LG
   ========================================================== */
(function (G) {
  const LG = G.LG = G.LG || {};

  /* ---------- العشوائية ----------
     الإنتاج يستعمل Math.random؛ الاختبارات تستعمل LG.seed(n) لنتائج قابلة للتكرار */
  let _r = Math.random;
  LG.seed = function (s) {
    let a = s >>> 0;
    _r = function () {                       // mulberry32
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  };
  LG.unseed = () => { _r = Math.random; };

  const rnd   = () => _r();
  const R     = (a, b) => a + rnd() * (b - a);                       // رقم عشوائي بين a و b
  const RI    = (a, b) => Math.floor(R(a, b + 1));                   // عدد صحيح بين a و b
  const cl    = (x, a, b) => Math.max(a, Math.min(b, x));
  const c01   = x => cl(x, 0, 1);
  const pr    = p => rnd() < p;                                      // يعيد true باحتمال p
  const pk    = a => a[Math.floor(rnd() * a.length)];
  const lerp  = (a, b, t) => a + (b - a) * t;
  const sigm  = x => 1 / (1 + Math.exp(-x));

  // توزيع طبيعي (Box–Muller)
  const gauss = (m = 0, sd = 1) => {
    let u = 0, v = 0;
    while (!u) u = rnd();
    v = rnd();
    return m + sd * Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
  };

  // بواسون (للمتوسطات الكبيرة نستعمل تقريباً طبيعياً لتفادي underflow)
  const poi = l => {
    if (l <= 0) return 0;
    if (l > 30) return Math.max(0, Math.round(l + Math.sqrt(l) * gauss()));
    const L = Math.exp(-l);
    let k = 0, p = 1;
    do { k++; p *= rnd(); } while (p > L);
    return k - 1;
  };

  // عينة Gamma (Marsaglia–Tsang) لاستعمالها في التوزيع ذي التشتت الزائد
  const gamma = (k) => {
    if (k < 1) return gamma(k + 1) * Math.pow(rnd(), 1 / k);
    const d = k - 1 / 3, c = 1 / Math.sqrt(9 * d);
    for (;;) {
      let x, v;
      do { x = gauss(); v = 1 + c * x; } while (v <= 0);
      v = v * v * v;
      const u = rnd();
      if (u < 1 - .0331 * x * x * x * x) return d * v;
      if (Math.log(u) < .5 * x * x + d * (1 - v + Math.log(v))) return d * v;
    }
  };

  // ثنائي سالب: متوسط m وتشتت زائد (k أكبر = أقرب لبواسون)
  const nbin = (m, k = 20) => m <= 0 ? 0 : poi(m * cl(gamma(k) / k, .55, 1.4));

  // اختيار موزون: items = [[قيمة, وزن], ...]
  const wpick = items => {
    let t = 0;
    for (const it of items) t += it[1];
    let r = rnd() * t;
    for (const it of items) { r -= it[1]; if (r <= 0) return it[0]; }
    return items[items.length - 1][0];
  };

  const shuffle = a => {
    a = a.slice();
    for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
    return a;
  };

  // استيفاء لوغاريتمي على جدول [[x, y], ...] مرتب تصاعدياً
  const interpLog = (tbl, x) => {
    if (x <= tbl[0][0]) return tbl[0][1];
    for (let i = 1; i < tbl.length; i++) {
      if (x <= tbl[i][0]) {
        const [x0, y0] = tbl[i - 1], [x1, y1] = tbl[i], t = (x - x0) / (x1 - x0);
        return Math.exp(Math.log(y0) + (Math.log(y1) - Math.log(y0)) * t);
      }
    }
    return tbl[tbl.length - 1][1];
  };

  /* ---------- التنسيق ---------- */
  // مبلغ بالمليون يورو → نص مختصر (€12.5M · €1.2B · €350K)
  const fm = m => {
    const s = m < 0 ? "-" : "";
    m = Math.abs(m);
    if (m >= 1000) return s + "€" + (m / 1000).toFixed(m >= 10000 ? 1 : 2).replace(/\.?0+$/, "") + "B";
    if (m >= 100) return s + "€" + Math.round(m) + "M";
    if (m >= 10) return s + "€" + m.toFixed(1).replace(/\.0$/, "") + "M";
    if (m >= 1) return s + "€" + m.toFixed(2).replace(/0$/, "").replace(/\.0$/, "") + "M";
    if (m >= .001) return s + "€" + Math.round(m * 1000) + "K";
    return s + "€0";
  };
  const num = n => String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  const uid = () => Date.now().toString(36) + Math.floor(rnd() * 1e9).toString(36);

  // نسبة مئوية آمنة
  const pct = x => Math.round(x * 100) + "%";

  // نسخة عميقة (لحفظ/استرجاع آمن ولعدم تعديل الأصل)
  const clone = o => JSON.parse(JSON.stringify(o));

  // مجموع حقل في مصفوفة
  const sum = (a, f) => a.reduce((t, x) => t + (typeof f === "function" ? f(x) : (f ? x[f] : x)), 0);

  Object.assign(LG, { rnd, R, RI, cl, c01, pr, pk, lerp, sigm, gauss, poi, gamma, nbin, wpick, shuffle, interpLog, fm, num, uid, pct, clone, sum });
})(typeof globalThis !== "undefined" ? globalThis : window);
