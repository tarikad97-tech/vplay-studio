// مجموعة اختبارات النظام الرياضي والتعاقدي والمالي والحفظ — تشغّل في Node: node tests/run-tests.js
const fs = require("fs"), path = require("path");
const load = require("./load"), run = require("./bot");
const LG = load();
const out = []; let pass = 0, fail = 0;
const log = s => { out.push(s); console.log(s); };
const T = (name, fn) => { try { const r = fn(); if (r && r.then) throw new Error("async"); pass++; log("✔ " + name + (r ? "  → " + r : "")); } catch (e) { fail++; log("✘ " + name + "  → " + e.message); } };
const TA = async (name, fn) => { try { const r = await fn(); pass++; log("✔ " + name + (r ? "  → " + r : "")); } catch (e) { fail++; log("✘ " + name + "  → " + e.message); } };
const ok = (c, m) => { if (!c) throw new Error(m || "assertion failed"); };
const q = (a, p) => { a = a.slice().sort((x, y) => x - y); return a[Math.min(a.length - 1, Math.floor(a.length * p))]; };
const root = path.join(__dirname, "..");
const careerOf = (pos, cid, pot, seedN, pol) => { LG.seed(seedN); return run(LG, { name: "t", pos, cid, pot, nat: "MA" }, pol || { deals: 1 }); };

(async () => {
log("== 1) سلامة البيانات ==");
T("معرّفات الأندية فريدة والأسماء العربية كاملة", () => {
  ok(new Set(LG.ROWS.map(r => r.id)).size === LG.ROWS.length, "معرّف مكرر");
  const miss = LG.ROWS.filter(r => !LG.AR[r.id]); ok(!miss.length, "بلا اسم عربي: " + miss.map(r => r.id));
  return LG.ROWS.length + " نادياً في " + Object.keys(LG.LEAGUES).length + " دورياً";
});
T("الاختصارات فريدة (كان AHL مكرراً في النسخة القديمة)", () => ok(new Set(LG.ROWS.map(r => r.ab)).size === LG.ROWS.length, "اختصار مكرر"));
T("كل نادٍ له دولة ودوري وقوة ضمن 40–95 وألوان صحيحة", () => LG.ROWS.forEach(r => { ok(LG.LEAGUES[r.cc], r.id); ok(r.s0 >= 40 && r.s0 <= 95, r.id); ok(/^#[0-9a-f]{6}$/i.test(r.c1) && /^#[0-9a-f]{6}$/i.test(r.c2), r.id + " لون"); }));
T("لكل نادٍ شعار بديل وقميص محليان (SVG) داخل assets", () => LG.ROWS.forEach(r => { ok(fs.existsSync(path.join(root, "assets/crests", r.id + ".svg")), "شعار " + r.id); ok(fs.existsSync(path.join(root, "assets/kits", r.id + ".svg")), "قميص " + r.id); }));
T("لا اعتماد على روابط خارجية في ملفات التطبيق", () => {
  const files = ["index.html", "css/style.css", ...fs.readdirSync(path.join(root, "js")).map(f => "js/" + f), "manifest.json"];
  const bad = []; files.forEach(f => { const t = fs.readFileSync(path.join(root, f), "utf8"); (t.match(/https?:\/\/[^\s"'`)<>]+/g) || []).filter(u => !u.includes("www.w3.org")).forEach(u => bad.push(f + ": " + u)); });
  ok(!bad.length, bad.join(" | "));
});
T("أوزان السمات لكل مركز مجموعها 1", () => Object.entries(LG.POSW).forEach(([k, w]) => ok(Math.abs(Object.values(w).reduce((a, b) => a + b, 0) - 1) < 1e-9, k)));

log("\n== 2) مسيرة كاملة وسلامة القيم ==");
T("محاكاة مسيرة كاملة بدون NaN وبقيم ضمن الحدود", () => {
  const c = careerOf("FW", "raja", 90, 11);
  ok(c.status === "retired", "لم تنتهِ"); ok(c.log.length >= 15, "قصيرة جداً: " + c.log.length);
  c.log.forEach((l, i) => {
    ["ovr", "g", "a", "ap", "pf", "val"].forEach(k => ok(Number.isFinite(l[k]), `${k} غير رقمي عند ${l.age}`));
    ok(l.ovr >= 25 && l.ovr <= 99, "تقييم خارج الحدود");
    ok(l.g >= 0 && l.a >= 0 && l.ap >= 0, "قيمة سالبة");
    ok(l.pf >= 5 && l.pf <= 10, "تقييم أداء خارج الحدود");
    if (i) ok(l.age === c.log[i - 1].age + 1, "تسلسل العمر مكسور");
    ok(l.rank >= 1 && l.rank <= l.n, "ترتيب الدوري غير منطقي");
  });
  Object.values(c.attrs).forEach(v => ok(v >= 25 && v <= 99, "سمة خارج الحدود"));
  ok(Number.isFinite(c.fin.cash), "رصيد غير رقمي");
  return `${c.log.length} موسماً، اعتزل بعمر ${c.retiredAge}، أعلى تقييم ${c.peak}`;
});
T("الألقاب تُحسب بشكل منفصل: الكأس المحلية لا تزيد ألقاب الدوري (خطأ النسخة القديمة)", () => {
  let lgTitles = 0, cupTitles = 0, logLg = 0;
  for (let i = 0; i < 20; i++) { const c = careerOf("FW", "mancity", 92, 100 + i); lgTitles += c.tr.lg; cupTitles += c.tr.cup; c.log.forEach(l => { if (l.rank === 1 && l.st.lg.ap >= 8) logLg++; }); }
  ok(lgTitles === logLg, "عداد الدوري لا يساوي عدد مرات المركز الأول"); ok(cupTitles > 0, "لا كؤوس");
  return `دوري ${lgTitles} = مرات المركز الأول ${logLg}، كؤوس ${cupTitles}`;
});
T("عشوائية قابلة للتكرار بالبذرة (نفس البذرة = نفس المسيرة)", () => {
  const a = careerOf("FW", "real", 95, 5), b = careerOf("FW", "real", 95, 5);
  ok(LG.totals(a).g === LG.totals(b).g && a.peak === b.peak, "نتائج مختلفة");
});

log("\n== 3) التهديف: مهاجم استثنائي يمكنه بلوغ 900 ==");
let elite;
T("مهاجم استثنائي (سقف 95–98) — 300 مسيرة", () => {
  LG.seed(4242); elite = [];
  for (let i = 0; i < 300; i++) { const c = run(LG, { name: "e", pos: "FW", cid: LG.pk(LG.ROWS.filter(r => r.s0 >= 76)).id, pot: 95 + LG.RI(0, 3), nat: "MA" }, { deals: 1 }); const t = LG.totals(c); elite.push({ g: t.g, ms: Math.max(...c.log.map(l => l.g)), age: c.retiredAge, bo: c.aw.bo, seasons: c.log.length, a: t.a }); }
  const g = elite.map(x => x.g), n900 = g.filter(x => x >= 900).length;
  ok(n900 > 0, "لا أحد بلغ 900"); ok(n900 / 300 < .6, "900 أسهل من اللازم: " + n900);
  const ms = elite.map(x => x.ms); ok(Math.max(...ms) >= 60 && Math.max(...ms) <= 100, "أعلى موسم " + Math.max(...ms));
  return `بلغ 900: ${n900}/300 (${Math.round(n900 / 3)}%) · وسيط ${q(g, .5)} · أعلى ${Math.max(...g)} · أعلى موسم ${Math.max(...ms)} · وسيط أفضل موسم ${q(ms, .5)}`;
});
T("مواسم 50–70 هدفاً موجودة لدى الاستثنائي وليست عادية للجميع", () => {
  const withBig = elite.filter(x => x.ms >= 50).length; ok(withBig > 150, "نادرة جداً: " + withBig);
  return `${withBig}/300 لديهم موسم 50+`;
});
T("مهاجم عشوائي (توزيع الموهبة الافتراضي) — 400 مسيرة: 900 هدف نادر جداً", () => {
  LG.seed(777); const g = [];
  for (let i = 0; i < 400; i++) { const c = run(LG, { name: "r", pos: "FW", cid: LG.pk(LG.ROWS).id, nat: "MA" }, { deals: 1 }); g.push(LG.totals(c).g); }
  const n9 = g.filter(x => x >= 900).length, n7 = g.filter(x => x >= 700).length;
  ok(n9 / 400 <= .04, "كثيرون بلغوا 900: " + n9);
  return `وسيط ${q(g, .5)} · p90 ${q(g, .9)} · أعلى ${Math.max(...g)} · ≥700: ${n7} · ≥900: ${n9}`;
});
T("طول المسيرة: نسبة معتبرة من النجوم تلعب حتى 40+ وليس الجميع", () => {
  const ages = elite.map(x => x.age), n40 = ages.filter(a => a >= 40).length;
  ok(n40 > 0, "لا أحد بلغ 40"); ok(n40 < 300, "الجميع بلغ 40");
  return `وسيط الاعتزال ${q(ages, .5)} · بلغ 40+: ${n40}/300 · أقصى عمر ${Math.max(...ages)}`;
});
T("الكرة الذهبية: وفيرة لدى الأساطير نادرة لدى غيرهم", () => {
  const bo = elite.map(x => x.bo); ok(Math.max(...bo) <= 12 && q(bo, .5) <= 7, "كثيرة جداً: أقصى " + Math.max(...bo) + " وسيط " + q(bo, .5));
  LG.seed(31); let low = 0; for (let i = 0; i < 100; i++) { const c = run(LG, { name: "m", pos: "FW", cid: "getafe", pot: 80, nat: "MA" }, {}); low += c.aw.bo; }
  ok(low === 0, "لاعب متوسط نال كرة ذهبية: " + low);
  return `الاستثنائيون: متوسط ${(bo.reduce((a, b) => a + b, 0) / bo.length).toFixed(1)} · أقصى ${Math.max(...bo)} · المتوسطون 0`;
});

log("\n== 4) لاعب متوسط ومدافع وبقية المراكز ==");
T("لاعب متوسط (سقف 74–78) في نادٍ متوسط — 200 مسيرة", () => {
  LG.seed(99); const g = [], pk = [];
  for (let i = 0; i < 200; i++) { const c = run(LG, { name: "a", pos: "FW", cid: "getafe", pot: 74 + LG.RI(0, 4), nat: "MA" }, {}); g.push(LG.totals(c).g); pk.push(c.peak); }
  ok(q(g, .5) >= 60 && q(g, .5) <= 360, "وسيط غير منطقي " + q(g, .5)); ok(Math.max(...g) < 700, "متوسط بلغ 700");
  return `وسيط أهداف ${q(g, .5)} · p90 ${q(g, .9)} · أعلى تقييم وسيط ${q(pk, .5)}`;
});
T("مدافع — 200 مسيرة: أهداف قليلة وشباك نظيفة", () => {
  LG.seed(55); const g = [], cs = [], pk = [];
  for (let i = 0; i < 200; i++) { const c = run(LG, { name: "d", pos: "DF", cid: LG.pk(LG.ROWS).id, nat: "MA" }, {}); const t = LG.totals(c); g.push(t.g); cs.push(t.cs); pk.push(c.peak); }
  ok(Math.max(...g) < 160, "مدافع سجل " + Math.max(...g)); ok(q(cs, .5) > 20, "لا شباك نظيفة");
  return `وسيط أهداف ${q(g, .5)} (أعلى ${Math.max(...g)}) · وسيط شباك نظيفة ${q(cs, .5)}`;
});
T("جناح ووسط: مستوى أهداف وتمريرات وسط بين المهاجم والمدافع", () => {
  const stat = pos => { LG.seed(8); const a = [], s = []; for (let i = 0; i < 120; i++) { const c = run(LG, { name: "x", pos, cid: "real", pot: 93, nat: "MA" }, {}); const t = LG.totals(c); a.push(t.g); s.push(t.a); } return [q(a, .5), q(s, .5)]; };
  const fw = stat("FW"), w = stat("W"), mf = stat("MF"), df = stat("DF");
  ok(fw[0] > w[0] && w[0] > mf[0] && mf[0] > df[0], "ترتيب الأهداف حسب المركز مكسور"); ok(w[1] > fw[1], "الجناح يجب أن يصنع أكثر من المهاجم");
  return `أهداف(وسيط): مهاجم ${fw[0]} · جناح ${w[0]} · وسط ${mf[0]} · مدافع ${df[0]} | صناعة: ${fw[1]}/${w[1]}/${mf[1]}/${df[1]}`;
});
T("النمو بالعمر: الشباب يرتفعون والكبار يتراجعون والسرعة تتراجع قبل التسديد", () => {
  LG.seed(3); let paceDrop = 0, shoDrop = 0, n = 0, young = 0, old = 0;
  for (let i = 0; i < 60; i++) { const c = LG.createCareer({ name: "g", pos: "FW", cid: "real", pot: 94 }); c.attrs = LG.genAttrs("FW", 92); c.age = 33; c.prof = 60; c.fit = 70; const p0 = c.attrs.pac, s0 = c.attrs.sho, o0 = LG.ovrF(c); LG.playSeason(c); paceDrop += p0 - c.attrs.pac; shoDrop += s0 - c.attrs.sho; n++; old += o0 - LG.ovrF(c); }
  for (let i = 0; i < 60; i++) { const c = LG.createCareer({ name: "g", pos: "FW", cid: "raja", pot: 92 }); const o0 = LG.ovrF(c); LG.playSeason(c); young += LG.ovrF(c) - o0; }
  ok(young / 60 > 2, "نمو الشباب ضعيف " + young / 60); ok(old / n > 0, "الكبار لا يتراجعون"); ok(paceDrop > shoDrop, "السرعة يجب أن تتراجع أكثر من التسديد");
  return `نمو عمر 17: +${(young / 60).toFixed(1)} · تراجع عمر 33: −${(old / n).toFixed(1)} (سرعة −${(paceDrop / n).toFixed(1)} · تسديد −${(shoDrop / n).toFixed(1)})`;
});
T("الإصابات: خطيرة نادرة، وعودة من الإصابة الطويلة تُحتسب، والإصابة تنتقل للموسم التالي", () => {
  LG.seed(21); let serious = 0, seasons = 0, carry = 0;
  for (let i = 0; i < 200; i++) { const c = careerOf("FW", "real", 90, 1000 + i, {}); c.log.forEach(l => { seasons++; if (l.ev.some(e => /الصليبي|خطيرة/.test(e.t))) serious++; if (l.ev.some(e => /موسم العودة/.test(e.t))) carry++; }); }
  const r = serious / seasons; ok(r > .01 && r < .15, "نسبة الإصابات الخطيرة " + r); ok(carry > 0, "لا مواسم عودة");
  return `إصابة خطيرة في ${(r * 100).toFixed(1)}% من المواسم · مواسم عودة: ${carry}`;
});

log("\n== 5) العقود والانتقالات ==");
T("العقد الأولي منطقي ويتناقص سنوياً ويُعرض تجديد عند الانتهاء", () => {
  LG.seed(2); const c = LG.createCareer({ name: "c", pos: "FW", cid: "raja", pot: 92 });
  ok(c.contract.years === 3 && c.contract.left === 3 && c.contract.wage > 0, "عقد أولي");
  const lefts = []; let sawRenew = false;
  for (let i = 0; i < 3; i++) { LG.playSeason(c); LG.openMarket(c); lefts.push(c.market.left); if (c.market.expired) { sawRenew = c.market.offers.some(o => o.kind === "renew") || c.market.offers.length > 0; break; } LG.finishMarket(c); }
  ok(lefts.join() === "3,2,1", "تناقص العقد " + lefts); ok(c.market.expired, "لم ينتهِ العقد بعد 3 مواسم"); ok(sawRenew, "لا عروض عند الانتهاء");
  return "سنوات العقد المتبقية: " + lefts.join(" ← ");
});
T("تفاصيل العرض كاملة: مدة، راتب، مكافآت، رسوم، دور — ومتسقة", () => {
  LG.seed(5); const c = careerOf("FW", "raja", 94, 5, {}); LG.seed(5);
  const d = LG.createCareer({ name: "c", pos: "FW", cid: "raja", pot: 94 });
  for (let i = 0; i < 5; i++) { LG.playSeason(d); LG.openMarket(d); if (d.market.offers.length > 1) break; LG.finishMarket(d); }
  const os = d.market.offers; ok(os.length >= 1, "لا عروض");
  os.forEach(o => { ["years", "wage", "sign", "bGoal", "bTitle", "bPerf", "fee", "role", "desire"].forEach(k => ok(o[k] !== undefined && o[k] === o[k], "حقل " + k)); ok(o.wage > 0 && o.years >= 1 && o.years <= 5, "قيم العرض"); });
  return os.map(o => `${LG.CL[o.cid].id}/${o.kind}/${o.years}y/${LG.fm(o.wage)}/fee ${LG.fm(o.fee)}`).join(" · ");
});
T("التفاوض: قبول، رفض، عرض مضاد، انسحاب النادي، وقص المدة حسب العمر", () => {
  LG.seed(9); const res = {};
  for (let i = 0; i < 60; i++) {
    const c = LG.createCareer({ name: "n", pos: "FW", cid: "raja", pot: 94 }); for (let k = 0; k < 4 && !c.market; k++) { LG.playSeason(c); LG.openMarket(c); if (!c.market.offers.some(o => o.status === "open")) LG.finishMarket(c); }
    if (!c.market) continue; const o = c.market.offers.find(x => x.status === "open"); if (!o) continue;
    const mul = [1, 1.08, 1.3, 2][i % 4]; const r = LG.negotiate(c, o.id, { wage: o.wage * mul }); res[r.res] = (res[r.res] || 0) + 1;
  }
  ok(res.accepted && (res.counter || res.rejected || res.withdrawn), "لا تنوع في النتائج: " + JSON.stringify(res));
  const old = LG.createCareer({ name: "o", pos: "FW", cid: "real", pot: 90 }); old.age = 35; old.contract.left = 1; LG.playSeason(old); LG.openMarket(old);
  const oo = old.market.offers[0]; const r = LG.negotiate(old, oo.id, { years: 5 }); ok(oo.years <= 2 || r.res !== "accepted", "عقد 5 سنوات لعمر 35!");
  return JSON.stringify(res) + " · أقصى مدة لعمر 35 = " + LG.maxYears(35);
});
T("توقيع انتقال: ينقل اللاعب ويحدّث العقد والراتب والرسوم ومكافأة التوقيع في الرصيد", () => {
  LG.seed(13); let done = false, info = "";
  for (let t = 0; t < 40 && !done; t++) {
    const c = LG.createCareer({ name: "s", pos: "FW", cid: "raja", pot: 96 });
    for (let k = 0; k < 6 && !done; k++) {
      LG.playSeason(c); LG.openMarket(c); const o = c.market.offers.find(x => x.status === "open" && x.kind === "move");
      if (o) { const cash0 = c.fin.cash, from = c.cid; LG.signOffer(c, o.id); ok(c.cid === o.cid, "لم ينتقل"); ok(c.contract.wage === o.wage && c.contract.years === o.years, "شروط العقد"); ok(c.xfers.some(x => x.to === o.cid && x.from === from && x.fee === o.fee), "سجل الانتقال");
        if (o.sign > 0) ok(c.fin.cash > cash0, "مكافأة التوقيع لم تُضف"); LG.finishMarket(c); ok(c.phase === "pre" && c.age === 18 + k, "العمر/المرحلة"); done = true; info = `${from} → ${o.cid} · رسوم ${LG.fm(o.fee)} · راتب ${LG.fm(o.wage)} · توقيع ${LG.fm(o.sign)}`; }
      else LG.finishMarket(c);
    }
  }
  ok(done, "لم نجد عرض انتقال"); return info;
});
T("الإعارة: اللاعب يعود لناديه الأصلي بعد موسم الإعارة بعقده الأصلي", () => {
  LG.seed(17); let done = false, info = "";
  for (let t = 0; t < 120 && !done; t++) {
    const c = LG.createCareer({ name: "l", pos: "FW", cid: "real", pot: 85 });
    for (let k = 0; k < 4 && !done; k++) { LG.playSeason(c); LG.openMarket(c); const o = c.market.offers.find(x => x.kind === "loan" && x.status === "open");
      if (o) { const parent = c.cid, pc = c.contract; LG.signOffer(c, o.id); ok(c.loanFrom && c.loanFrom.cid === parent && c.cid === o.cid, "حالة الإعارة"); LG.finishMarket(c);
        ok(c.cid === o.cid && c.contract.kind === "loan", "ما زال معاراً"); LG.playSeason(c); ok(c.report.loan === 1, "الموسم لم يُسجّل كإعارة"); LG.openMarket(c); LG.finishMarket(c);
        ok(c.cid === parent && !c.loanFrom, "لم يعد لناديه"); ok(c.contract.wage === pc.wage, "العقد الأصلي"); done = true; info = `${parent} → إعارة ${o.cid} → عودة`; } else LG.finishMarket(c); } }
  ok(done, "لم نجد عرض إعارة"); return info;
});
T("طلب الانتقال: العرض المحجوب يُرفض من النادي ثم قد يُفتح بعد الطلب", () => {
  LG.seed(23); let blocked = 0, opened = 0, rejected = 0;
  for (let t = 0; t < 150; t++) { const c = LG.createCareer({ name: "q", pos: "FW", cid: "real", pot: 95 }); c.ovrForce = 0; for (let k = 0; k < 6; k++) { LG.playSeason(c); LG.openMarket(c); const M = c.market;
    if (!M.expired && M.offers.some(o => o.status === "blocked")) { blocked++; const r = LG.requestTransfer(c); if (r.ok) { if (M.offers.some(o => o.status === "open" && o.kind === "move")) opened++; } else rejected++; break; } LG.finishMarket(c); } }
  ok(blocked > 0, "لم يُحجب أي عرض"); return `عروض محجوبة: ${blocked} · طلبات رفضها النادي: ${rejected} · فتحت بعدها عروضاً: ${opened}`;
});
T("رفض العروض عند انتهاء العقد: يعاد فتح السوق مرتين ثم يُلزم بالأفضل", () => {
  LG.seed(29); const c = LG.createCareer({ name: "x", pos: "FW", cid: "raja", pot: 90 });
  for (let i = 0; i < 3; i++) { LG.playSeason(c); LG.openMarket(c); if (!c.market.expired) LG.finishMarket(c); }
  ok(c.market.expired, "العقد لم ينتهِ"); const r1 = LG.declineAll(c), r2 = LG.declineAll(c), r3 = LG.declineAll(c);
  ok(r1.rerolled && r2.rerolled && (r3.forced || r3.ok === false), "المتتالية"); return [r1, r2, r3].map(r => r.msg).join(" | ");
});
T("العروض مرتبطة بالمستوى: النجم يتلقى عروض كبار، والضعيف لا (ليست عشوائية بحتة)", () => {
  LG.seed(41); const best = (pot, cid) => { const arr = []; for (let i = 0; i < 40; i++) { const c = LG.createCareer({ name: "z", pos: "FW", cid, pot }); for (let k = 0; k < 8; k++) { LG.playSeason(c); LG.openMarket(c); c.market.offers.filter(o => o.kind === "move").forEach(o => arr.push(LG.CL[o.cid].s0)); LG.finishMarket(c); } } return arr; };
  const star = best(97, "raja"), weak = best(70, "raja");
  const m = a => a.reduce((x, y) => x + y, 0) / (a.length || 1);
  ok(m(star) > m(weak) + 4, "لا فرق بين النجم والضعيف"); ok(Math.max(...weak) < 82, "الضعيف تلقى عرض عملاق: " + Math.max(...weak));
  return `متوسط قوة الأندية المهتمة: نجم ${m(star).toFixed(1)} (أعلى ${Math.max(...star)}) · ضعيف ${m(weak).toFixed(1)} (أعلى ${Math.max(...weak)})`;
});
T("الانتقال الحر بلا رسوم، وانتقال منتصف العقد له رسوم مرتبطة بالقيمة السوقية", () => {
  LG.seed(61); let free = 0, paid = 0, freeFee = 0, ratio = [];
  for (let i = 0; i < 60; i++) { const c = LG.createCareer({ name: "f", pos: "FW", cid: "raja", pot: 94 }); for (let k = 0; k < 6; k++) { LG.playSeason(c); LG.openMarket(c); const v = LG.value(c);
    c.market.offers.filter(o => o.kind === "move").forEach(o => { if (c.market.expired) { free++; freeFee += o.fee; } else { paid++; ratio.push(o.fee / v); } }); LG.finishMarket(c); } }
  ok(freeFee === 0, "رسوم على لاعب حر"); const mr = ratio.reduce((a, b) => a + b, 0) / ratio.length; ok(mr > .3 && mr < 1.4, "نسبة الرسوم للقيمة " + mr);
  return `عروض حرة ${free} (رسوم 0) · عروض مدفوعة ${paid} · متوسط الرسوم/القيمة ${mr.toFixed(2)}`;
});

log("\n== 6) النظام المالي ==");
T("سجل المعاملات يطابق الرصيد (الدخل − الضرائب − المصاريف = الثروة)", () => {
  let worst = 0; for (let i = 0; i < 8; i++) { const c = careerOf("FW", "mancity", 93, 200 + i, { deals: 1 }); const s = c.fin.tx.reduce((t, x) => t + x.amt, 0); worst = Math.max(worst, Math.abs(s - c.fin.cash)); ok(c.fin.tx.length < 600, "سجل مقتطع"); }
  ok(worst < .05, "فرق " + worst); return "أكبر فرق بين مجموع القيود والرصيد: " + worst.toExponential(1) + " €M";
});
T("الأرباح الإجمالية = راتب + مكافآت + توقيع + رعاية، والضرائب غير سالبة", () => {
  const c = careerOf("FW", "real", 95, 9, { deals: 1 }), S = c.fin.sum; ok(S.tax > 0 && S.exp > 0 && S.wage > 0, "بنود"); ok(Math.abs(LG.lifetime(c) - (S.wage + S.bonus + S.sponsor + S.sign)) < 1e-9, "الإجمالي");
  ok(LG.value(c) > 0, "قيمة"); return `أرباح ${LG.fm(LG.lifetime(c))} · ضرائب ${LG.fm(S.tax)} · صافي ثروة ${LG.fm(c.fin.cash)}`;
});
T("تمييز القيمة السوقية عن المال الشخصي ورسوم الانتقال", () => {
  const c = careerOf("FW", "raja", 97, 12, { deals: 1 }); ok(c.pv > 100 && c.pv !== c.fin.cash, "قيمة سوقية قصوى " + c.pv);
  const fees = c.xfers.reduce((t, x) => t + x.fee, 0); return `أعلى قيمة ${LG.fm(c.pv)} · مجموع رسوم صفقاته ${LG.fm(fees)} (تدفعها الأندية) · ثروة اللاعب ${LG.fm(c.fin.cash)}`;
});
T("توازن الثروة: النجم العالمي ثري جداً، والمتوسط معقول، والضعيف متواضع", () => {
  const w = (pos, cid, pot, n) => { const a = []; for (let i = 0; i < n; i++) { LG.seed(500 + i); a.push(run(LG, { name: "w", pos, cid, pot, nat: "MA" }, { deals: 1 }).fin.cash); } return a; };
  const star = w("FW", "real", 97, 25), mid = w("FW", "getafe", 77, 25), weak = w("FW", "metz", 68, 25);
  ok(q(star, .5) > 500, "نجم غير ثري: " + q(star, .5)); ok(q(mid, .5) < q(star, .5) / 4, "المتوسط ثري"); ok(q(weak, .5) < 40, "الضعيف ثري " + q(weak, .5));
  return `وسيط الثروة: نجم ${LG.fm(q(star, .5))} · متوسط ${LG.fm(q(mid, .5))} · ضعيف ${LG.fm(q(weak, .5))}`;
});
T("القيمة السوقية: ترتفع مع التقييم وتنخفض مع العمر", () => {
  const c = LG.createCareer({ name: "v", pos: "FW", cid: "real", pot: 90 }); const v = (o, a) => { c.attrs = LG.genAttrs("FW", o); c.age = a; c.pot = Math.max(o, 70); c.rep = 40; return LG.value(c); };
  ok(v(90, 26) > v(80, 26) && v(80, 26) > v(70, 26), "ترتيب التقييم"); ok(v(88, 24) > v(88, 31) && v(88, 31) > v(88, 35), "ترتيب العمر");
  return `90→${LG.fm(v(90, 26))} · 80→${LG.fm(v(80, 26))} · 70→${LG.fm(v(70, 26))} | 88 بعمر 24/31/35: ${LG.fm(v(88, 24))}/${LG.fm(v(88, 31))}/${LG.fm(v(88, 35))}`;
});

log("\n== 7) الحفظ والاسترجاع ==");
const mem = {}; const lsMock = { getItem: k => (k in mem ? mem[k] : null), setItem: (k, v) => { mem[k] = String(v); }, removeItem: k => { delete mem[k]; } };
const L2 = load(["util.js", "data.js", "engine.js", "econ.js", "store.js"], { localStorage: lsMock });
await TA("حفظ مسيرة واسترجاعها مطابقة تماماً (localStorage كمخزن بديل)", async () => {
  L2.seed(3); const c = run(L2, { name: "ح", pos: "FW", cid: "real", pot: 95, nat: "MA" }, { deals: 1 }); await L2.Store.init(); await L2.Store.save(c);
  const r = await L2.Store.load(c.id); ok(JSON.stringify(r) === JSON.stringify(c), "اختلاف بعد الاسترجاع"); return `الوضع: ${L2.Store.mode} · ${c.log.length} موسماً · ${Math.round(JSON.stringify(c).length / 1024)}KB`;
});
await TA("تلف النسخة الرئيسية → الاسترجاع من النسخة الاحتياطية السابقة", async () => {
  L2.seed(4); const c = L2.createCareer({ name: "b", pos: "FW", cid: "raja", pot: 90 }); await L2.Store.save(c); L2.playSeason(c); await L2.Store.save(c);
  const key = "lg.c." + c.id, rec = JSON.parse(mem[key]); rec.data = rec.data.replace(/"age":\d+/, '"age":99'); mem[key] = JSON.stringify(rec);
  const r = await L2.Store.load(c.id); ok(r.log.length === 0 && r.age === 17, "لم يسترجع النسخة السابقة"); return "استرجعت النسخة الاحتياطية السليمة (قبل الموسم الأخير)";
});
await TA("تلف كل النسخ → خطأ واضح بدل بيانات فاسدة", async () => {
  const c = L2.createCareer({ name: "c", pos: "FW", cid: "raja", pot: 90 }); await L2.Store.save(c); for (const k of ["lg.c.", "lg.p."]) if (mem[k + c.id]) { const r = JSON.parse(mem[k + c.id]); r.sum = "bad"; mem[k + c.id] = JSON.stringify(r); }
  let err = ""; try { await L2.Store.load(c.id); } catch (e) { err = e.message; } ok(err, "لم يُرفض"); return err;
});
await TA("عدة مسيرات منفصلة + استكمال بعد إغلاق التطبيق (كائن جديد) + تصدير/استيراد", async () => {
  const L3 = load(["util.js", "data.js", "engine.js", "econ.js", "store.js"], { localStorage: lsMock }); await L3.Store.init();
  const a = L3.createCareer({ name: "A", pos: "FW", cid: "raja", pot: 90 }), b = L3.createCareer({ name: "B", pos: "DF", cid: "far", pot: 80 });
  for (let i = 0; i < 3; i++) { L3.playSeason(a); L3.openMarket(a); L3.finishMarket(a); } L3.playSeason(b); await L3.Store.save(a); await L3.Store.save(b);
  const L4 = load(["util.js", "data.js", "engine.js", "econ.js", "store.js"], { localStorage: lsMock }); await L4.Store.init();     // «إعادة تشغيل»
  const list = await L4.Store.list(); ok(list.some(m => m.id === a.id) && list.some(m => m.id === b.id), "المسيرتان غير موجودتين");
  const ra = await L4.Store.load(a.id); L4.playSeason(ra); ok(ra.log.length === 4, "الاستكمال فشل");
  const ex = await L4.Store.exportJSON(a.id), nid = await L4.Store.importJSON(ex); ok(nid !== a.id && (await L4.Store.load(nid)).name === "A", "استيراد");
  let bad = ""; try { await L4.Store.importJSON(ex.replace('"name', '"nome')); } catch (e) { bad = e.message; } ok(bad, "قبل ملفاً تالفاً");
  await L4.Store.remove(b.id); ok(!(await L4.Store.list()).some(m => m.id === b.id), "الحذف");
  return `مسيرتان محفوظتان، استُكملت إحداهما من الموسم 4، استيراد ناجح، ورفض الملف التالف`;
});

fs.writeFileSync(path.join(__dirname, "results-engine.txt"), out.join("\n") + `\n\nالنتيجة: ${pass} نجح · ${fail} فشل\n`);
console.log(`\nالنتيجة: ${pass} نجح · ${fail} فشل`);
process.exit(fail ? 1 : 0);
})();
