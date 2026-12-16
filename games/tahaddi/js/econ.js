"use strict";
/* ==========================================================
   econ.js — القيمة السوقية، العقود، العروض، التفاوض، المال
   تمييز مهم:
   • القيمة السوقية  = تقدير سعر اللاعب (للأندية) — لا تدخل جيبه
   • رسوم الانتقال   = تدفع بين الأندية — لا تدخل جيب اللاعب
   • المال الشخصي    = راتب + مكافآت + رعاية − ضرائب − وكيل − مصاريف
   كل المبالغ بالمليون يورو (€M)
   ========================================================== */
(function (G) {
  const LG = G.LG;
  const { R, RI, cl, c01, pr, pk, sigm, gauss, wpick, shuffle, interpLog, uid } = LG;
  const { LEAGUES, NATS, CL, ROWS } = LG;

  /* ---------- 1) القيمة السوقية ---------- */
  const VAL_TBL = [[50, .15], [55, .4], [60, 1], [65, 3], [70, 9], [75, 24], [80, 55], [85, 105], [90, 170], [95, 230], [99, 280]];
  const ageVal = a => a <= 19 ? 1.2 : a <= 22 ? 1.15 : a <= 25 ? 1.08 : a === 26 ? 1.03 : a === 27 ? 1 : a === 28 ? .93 : a === 29 ? .84
    : a === 30 ? .72 : a === 31 ? .6 : a === 32 ? .48 : a === 33 ? .38 : a === 34 ? .3 : a === 35 ? .22 : a === 36 ? .16 : .1;
  const potW = a => a <= 18 ? .55 : a <= 20 ? .45 : a <= 22 ? .3 : a <= 24 ? .15 : a <= 26 ? .05 : 0;
  const effOvr = c => { const o = LG.ovrF(c); return o + Math.max(0, c.pot - o) * potW(c.age); };
  function value(c) {
    const v = interpLog(VAL_TBL, effOvr(c)) * ageVal(c.age) * (1 + c.rep / 250);
    return Math.max(.05, Math.round(v * 100) / 100);
  }

  /* ---------- 2) الأجور ---------- */
  const WAGE_TBL = [[50, .05], [55, .1], [60, .25], [65, .7], [70, 1.8], [75, 3.8], [80, 8], [85, 16], [90, 28], [95, 44], [99, 58]];
  // الراتب السنوي العادل لدى نادٍ معيّن (إجمالي قبل الضريبة)
  function wageFair(c, club) {
    const W = c.world, rich = W.rich[club.id];
    const eff = LG.ovrF(c) + Math.max(0, c.pot - LG.ovrF(c)) * potW(c.age) * .6;
    let w = interpLog(WAGE_TBL, eff) * Math.pow(rich, 1.25) * (1 + c.rep / 300)
          * (c.age <= 19 ? .6 : c.age <= 21 ? .8 : c.age >= 34 ? .85 : 1);
    const top = interpLog(WAGE_TBL, W.s[club.id] + 9) * Math.pow(rich, 1.25) * 1.3;   // سقف راتب النجم في النادي
    return Math.max(.02, Math.round(Math.min(w, top) * 100) / 100);
  }
  const wageParts = w => ({ week: w / 52, month: w / 12, year: w });

  /* ---------- 3) المال الشخصي ---------- */
  function initFinance(c) {
    c.fin = { cash: .01, sum: { wage: 0, bonus: 0, sponsor: 0, tax: 0, agent: 0, exp: 0, interest: 0, sign: 0 }, tx: [], nw: [] };
  }
  function tx(c, type, desc, amt) {
    if (!amt) return;
    c.fin.tx.push({ yr: c.year, age: c.age, type, desc, amt: Math.round(amt * 1000) / 1000, bal: Math.round(c.fin.cash * 1000) / 1000 });
    if (c.fin.tx.length > 600) c.fin.tx.splice(0, c.fin.tx.length - 600);
  }
  const taxRate = cc => (LEAGUES[cc] ? LEAGUES[cc].tax : .35);

  // حساب مالية الموسم بعد انتهائه
  function seasonMoney(c, out) {
    const f = c.fin, K = CL[c.cid], ct = c.contract, rate = taxRate(K.cc);
    const wage = ct ? ct.wage : 0;
    const bGoal = ct ? ct.bGoal * out.club.g : 0;
    const bTitle = ct ? ct.bTitle * Math.min(out.titles, 4) : 0;
    const bPerf = ct && out.pf >= 7.5 ? ct.bPerf : 0;
    const bonus = bGoal + bTitle + bPerf;
    const spon = c.deals.reduce((t, d) => t + d.val, 0);
    const gross = wage + bonus;
    const tax = gross * rate + spon * .3;
    const agent = (gross + spon) * .04;
    const net0 = gross + spon - tax - agent;
    const lvl = { sober: .06, mid: .12, lux: .28 }[c.life];
    const exp = .03 + (c.age >= 22 ? .05 : 0) + Math.max(0, net0) * lvl;
    const interest = Math.max(0, f.cash) * .035 * .8;
    const before = f.cash;
    f.cash += net0 - exp + interest;
    const S = f.sum;
    S.wage += wage; S.bonus += bonus; S.sponsor += spon; S.tax += tax; S.agent += agent; S.exp += exp; S.interest += interest;
    c.fin.cash = f.cash;
    const here = c.cid;
    const label = " — " + K.ar;
    // ترتيب القيود: ندخل الرصيد التقريبي بعد كل بند
    let bal = before;
    const push = (type, desc, amt) => { if (!amt) return; bal += amt; f.tx.push({ yr: c.year, age: c.age, type, desc, amt: Math.round(amt * 1000) / 1000, bal: Math.round(bal * 1000) / 1000 }); };
    push("wage", "راتب الموسم" + label, wage);
    push("bonus", "مكافآت الأهداف (" + out.club.g + ")", bGoal);
    push("bonus", "مكافآت الألقاب", bTitle);
    push("bonus", "مكافأة الأداء", bPerf);
    push("sponsor", "عقود الرعاية والإعلانات", spon);
    push("tax", "ضرائب الدخل", -tax);
    push("agent", "عمولة الوكيل", -agent);
    push("exp", "مصاريف المعيشة والأسلوب الشخصي", -exp);
    push("interest", "عوائد الاستثمار", interest);
    if (f.tx.length > 600) f.tx.splice(0, f.tx.length - 600);
    out.earn = { wage, bonus, spon, tax, agent, exp, interest, net: net0 - exp + interest, cash: f.cash };
    f.nw.push({ age: c.age, yr: c.year, v: f.cash });
    // تحديث عقود الرعاية
    c.deals.forEach(d => d.left--);
    c.deals = c.deals.filter(d => d.left > 0);
  }

  const netWorth = c => c.fin.cash;
  const lifetime = c => { const s = c.fin.sum; return s.wage + s.bonus + s.sponsor + s.sign; };

  /* ---------- 4) العقود ---------- */
  function mkContract(c, club, o) {
    return {
      cid: club.id, years: o.years, left: o.years, wage: o.wage, sign: o.sign || 0,
      bGoal: o.bGoal || 0, bTitle: o.bTitle || 0, bPerf: o.bPerf || 0,
      role: o.role, kind: o.kind || "perm", age0: c.age, yr0: c.year
    };
  }
  const bonusFor = (c, wage) => ({
    bGoal: Math.round(wage * ({ FW: .004, W: .0035, MF: .003, DF: .0015 })[c.pos] * 1000) / 1000,
    bTitle: Math.round(wage * .03 * 1000) / 1000,
    bPerf: Math.round(wage * .05 * 1000) / 1000
  });
  function signStart(c) {
    const K = CL[c.cid], w = Math.max(.02, wageFair(c, K) * .55);
    const b = bonusFor(c, w);
    c.contract = mkContract(c, K, { years: 3, wage: Math.round(w * 1000) / 1000, role: LG.role(LG.ovrF(c), c.world.s[K.id])[0], ...b });
    c.xfers.push({ yr: c.year, age: 17, from: null, to: K.id, fee: 0, kind: "start" });
  }
  const yearsFor = age => age <= 28 ? pk([3, 4, 5]) : age <= 31 ? pk([2, 3, 4]) : age <= 34 ? pk([1, 2, 3]) : age >= 36 ? 1 : pk([1, 2]);
  const maxYears = age => age >= 34 ? 2 : age >= 31 ? 3 : age >= 28 ? 4 : 5;

  /* ---------- 5) فتح سوق الانتقالات بعد الموسم ---------- */
  const clubBudget = (c, k) => 90 * Math.pow(c.world.rich[k.id], 1.5);        // سقف رسوم الانتقال التقريبي
  const attach = (c, left, ro, age) =>
    .88 + ({ "نجم الفريق": .35, "لاعب أساسي": .2, "بديل متناوب": 0, "احتياطي": -.2, "مهمَّش": -.4 })[ro] + (left > 2 ? .1 : 0) - (c.request === 1 ? .35 : 0) - (age >= 32 ? .15 : 0);

  function buildOffer(c, X, kind, o) {
    const W = c.world, cur = CL[c.cid], val = value(c);
    const exp = o.expired;
    const ovr = LG.ovrF(c), ro = LG.role(ovr, W.s[X.id])[0];
    let wage = wageFair(c, X) * R(.92, 1.06) * (o.wageMul || 1), years = kind === "loan" ? 1 : yearsFor(c.age);
    let fee = 0, sign = 0;
    if (kind === "loan") wage *= .6;
    else if (kind === "renew") { wage *= 1.04; sign = wage * R(.1, .25) * (exp ? 1.2 : .6); }
    else {
      if (!exp) fee = val * R(.85, 1.2) * (o.left >= 3 ? 1 : o.left === 2 ? .9 : .55);
      sign = wage * (exp ? R(.3, .6) : R(.1, .3));
    }
    wage = Math.round(wage * 1000) / 1000;
    const b = bonusFor(c, wage);
    const desire = o.desire == null ? .5 : o.desire;
    const off = {
      id: uid() + RI(0, 99), kind, cid: X.id, years, wage, sign: Math.round(sign * 1000) / 1000, ...b,
      fee: Math.round(fee * 10) / 10, role: ro, desire, patience: 3, status: "open", note: "", agreed: false
    };
    off.v0 = termValue(off);
    off.vmax = off.v0 * (1.1 + .3 * desire);
    // قرار النادي الحالي ببيع اللاعب
    if (kind === "move" && !exp && !c.loanFrom) {
      const myRole = LG.role(ovr, W.s[cur.id])[0];
      const need = val * attach(c, o.left, myRole, c.age);
      if (fee < need) { off.status = "blocked"; off.note = "ناديك رفض هذا العرض (الحد الأدنى المطلوب " + LG.fm(need) + ")"; }
    }
    return off;
  }
  // القيمة السنوية المكافئة لشروط العرض (لمقارنة التفاوض)
  const termValue = o => o.wage + o.sign / o.years + o.bGoal * 20 + o.bTitle * 1.2 + o.bPerf * .5;

  function openMarket(c) {
    const W = c.world, cur = CL[c.cid];
    const left = c.contract ? c.contract.left : 0;
    const onLoan = !!c.loanFrom;
    const expired = onLoan ? false : left <= 1;
    c.market = { expired, onLoan, offers: [], deals: [], rerolls: 0, requested: false, left, canRetire: c.age >= 33 || LG.mustRetire(c), forced: LG.mustRetire(c) };
    if (c.market.forced) { c.phase = "market"; return c.market; }
    genOffers(c, 0);
    genDeals(c);
    c.phase = "market";
    return c.market;
  }

  function genOffers(c, extraPenalty) {
    const M = c.market, W = c.world, cur = CL[c.cid], parentId = c.loanFrom ? c.loanFrom.cid : c.cid;
    const o = LG.ovrF(c), eff = effOvr(c), left = M.left, exp = M.expired;
    const offers = [];
    const mk = (kind, X, desire, extra) => offers.push(buildOffer(c, X, kind, { expired: exp, left, desire, wageMul: 1 - extraPenalty * .06, ...extra }));

    // أ) التجديد أو العودة
    if (!c.loanFrom) {
      const myRole = LG.role(o, W.s[cur.id])[0];
      const dropped = (o - W.s[cur.id] < -12 && c.age > 20) || (c.age >= 35 && o < 62);
      if (exp && !dropped) mk("renew", cur, .5);
      else if (!exp && left === 2 && myRole !== "مهمَّش" && pr(.5)) mk("renew", cur, .45);
    } else {
      // معار: خيار شراء من نادي الإعارة إن كان راضياً
      if (pr(.5 + c01(o - W.s[cur.id] + 3) * .05)) mk("move", cur, .6, { expired: false, left: 3 });
    }

    // ب) أندية مهتمة
    const wantAbroad = c.focus === "abroad", wantHome = c.focus === "home";
    const pool = ROWS.filter(X => {
      if (X.id === cur.id || X.id === parentId) return false;
      const s = W.s[X.id];
      if (c.age >= 31 ? s < o - 10 : eff < s - 3.5) return false;
      if (s > eff + 18 && c.age < 31) return false;
      if (X.cc === "SA" && !(c.age >= 28 || o >= 82 || c.rep >= 70)) return false;
      if (X.cc === "US" && !(c.age >= 28 || c.rep >= 60)) return false;
      if (c.age <= 18 && s > eff + 6) return false;
      return true;
    });
    const scored = pool.map(X => {
      const s = W.s[X.id];
      const desire = c01(.4 + (eff - s + 4) / 22 + c.rep / 250);
      let p = .18 + desire * .5 + (exp ? .3 : 0) + (wantAbroad && X.cc !== c.nat ? .2 : 0) - (wantHome && X.cc !== c.nat ? .15 : 0)
            - extraPenalty * .12 + (X.cc === cur.cc ? .05 : 0);
      if (X.cc === "SA") p += c.age >= 30 ? .1 : -.05;
      return { X, desire, p, s };
    }).filter(t => pr(c01(t.p)));
    // الأقوى أولاً ثم تنويع
    scored.sort((a, b) => b.s - a.s);
    const chosen = [];
    const top = scored.filter(t => t.s > cur.s0 - 1)[0];
    if (top) chosen.push(top);
    shuffle(scored.filter(t => !chosen.includes(t))).forEach(t => { if (chosen.length < (c.age < 21 ? 3 : 4)) chosen.push(t); });
    chosen.forEach(t => {
      // ميزانية النادي: رسوم أعلى من القدرة تُلغي العرض غير الحر
      mk("move", t.X, t.desire);
      const off = offers[offers.length - 1];
      if (off.fee > clubBudget(c, t.X) * 1.4) offers.pop();
    });

    // ج) الإعارة للشباب غير الأساسيين
    if (c.age <= 23 && !c.loanFrom) {
      const myRole = LG.role(o, W.s[cur.id])[0];
      if (["بديل متناوب", "احتياطي", "مهمَّش"].includes(myRole)) {
        const L = ROWS.filter(X => X.id !== cur.id && W.s[X.id] < W.s[cur.id] && W.s[X.id] >= o - 6 && W.s[X.id] <= o + 3);
        if (L.length) mk("loan", pk(L), .4, { expired: false, left });
      }
    }

    // د) ضمان وجود خيار: عند انتهاء العقد بلا أي عرض نضيف ناديًا مناسبًا المستوى
    if (exp && !offers.some(x => x.kind !== "loan")) {
      const f = ROWS.filter(X => X.id !== cur.id).sort((a, b) => Math.abs(W.s[a.id] - o) - Math.abs(W.s[b.id] - o))[0];
      mk("move", f, .3);
    }
    M.offers = offers;
  }

  /* ---------- 6) عروض الرعاية ---------- */
  const SPON_CATS = [
    ["معدات رياضية", "شركة معدات رياضية عالمية"], ["مشروبات", "علامة مشروبات رياضية"], ["اتصالات", "شركة اتصالات"],
    ["ساعات", "دار ساعات فاخرة"], ["ألعاب", "منصة ألعاب إلكترونية"], ["بنوك", "مصرف وتأمين"]
  ];
  const SPON_TBL = [[10, .02], [30, .15], [50, .8], [70, 3.5], [85, 10], [95, 22], [100, 28]];
  function genDeals(c) {
    if (c.rep < 25 || c.deals.length >= 4) return;
    const used = new Set(c.deals.map(d => d.cat));
    const K = CL[c.cid], L = LEAGUES[K.cc];
    const free = SPON_CATS.filter(x => !used.has(x[0]));
    const n = Math.min(free.length, 4 - c.deals.length, c.rep >= 60 ? 2 : 1);
    shuffle(free).slice(0, n).forEach(x => {
      if (!pr(.4 + c.rep / 200)) return;
      const val = interpLog(SPON_TBL, c.rep) * (.85 + L.w * .3) * R(.8, 1.2);
      c.market.deals.push({ id: uid() + RI(0, 99), cat: x[0], name: x[1], val: Math.round(val * 1000) / 1000, years: RI(1, 3) });
    });
  }
  function acceptDeal(c, id) {
    const M = c.market, i = M.deals.findIndex(d => d.id === id);
    if (i < 0 || c.deals.length >= 4) return false;
    const d = M.deals.splice(i, 1)[0];
    c.deals.push({ id: d.id, cat: d.cat, name: d.name, val: d.val, left: d.years, years: d.years });
    tx(c, "info", "توقيع عقد رعاية: " + d.name + " (" + LG.fm(d.val) + "/سنة)", 0);
    return true;
  }

  /* ---------- 7) التفاوض ---------- */
  function negotiate(c, id, ask) {
    const M = c.market, o = M.offers.find(x => x.id === id);
    if (!o || o.status !== "open") return { res: "closed", msg: "العرض لم يعد متاحاً" };
    const t = { ...o, wage: ask.wage != null ? ask.wage : o.wage, years: ask.years || o.years, sign: ask.sign != null ? ask.sign : o.sign,
                bGoal: ask.bGoal != null ? ask.bGoal : o.bGoal, bTitle: ask.bTitle != null ? ask.bTitle : o.bTitle };
    const my = maxYears(c.age);
    let clamped = false;
    if (t.years > my) { t.years = my; clamped = true; }
    if (o.kind === "loan") t.years = 1;
    const v = termValue(t);
    const apply = () => { Object.assign(o, { wage: t.wage, years: t.years, sign: t.sign, bGoal: t.bGoal, bTitle: t.bTitle }); };
    if (v <= o.v0 * 1.02) { apply(); o.agreed = true; return { res: "accepted", msg: "وافق النادي على شروطك" + (clamped ? " (مع تقليص المدة إلى " + my + " سنوات بسبب العمر)" : "") }; }
    if (v <= o.vmax) {
      const p = 1 - (v - o.v0) / (o.vmax - o.v0) * .7;
      if (pr(p)) { apply(); o.agreed = true; return { res: "accepted", msg: "وافق النادي بعد مفاوضات صعبة" }; }
      o.patience--;
      if (o.patience <= 0) { o.status = "withdrawn"; o.note = "انسحب النادي من المفاوضات"; return { res: "withdrawn", msg: "نفد صبر النادي وانسحب" }; }
      const k = (o.v0 + (v - o.v0) * .45) / v;                    // عرض مضاد في المنتصف
      const ct = { ...t, wage: Math.round(t.wage * k * 1000) / 1000, sign: Math.round(t.sign * k * 1000) / 1000 };
      return { res: "counter", msg: "النادي يعرض مبلغاً أقل: راتب " + LG.fm(ct.wage), counter: ct };
    }
    o.patience--;
    if (o.patience <= 0 || v > o.vmax * 1.25) { o.status = "withdrawn"; o.note = "انسحب النادي بعد طلب مبالغ فيه"; return { res: "withdrawn", msg: "طلبك مرتفع جداً فانسحب النادي" }; }
    return { res: "rejected", msg: "النادي رفض طلبك. المحاولات المتبقية: " + o.patience };
  }

  /* ---------- 8) توقيع عرض / رفض / طلب انتقال / اعتزال ---------- */
  function signOffer(c, id) {
    const M = c.market, o = M.offers.find(x => x.id === id);
    if (!o || o.status !== "open") return { ok: false, msg: "العرض غير متاح" };
    const X = CL[o.cid], cur = CL[c.cid];
    const rate = taxRate(X.cc);
    // مكافأة التوقيع (نتحمل ضريبة ووكيل)
    if (o.sign > 0) {
      const net = o.sign * (1 - rate - .1);
      c.fin.cash += net; c.fin.sum.sign += o.sign;
      tx(c, "sign", "مكافأة توقيع مع " + X.ar + " (بعد الضريبة وعمولة الوكيل)", net);
    }
    const prevContract = c.contract;
    if (o.kind === "renew") {
      c.contract = mkContract(c, X, o);
      c.contract.left = o.years + 1;                        // يُخصم في rollover
      c.xfers.push({ yr: c.year, age: c.age, from: cur.id, to: X.id, fee: 0, kind: "renew" });
    } else if (o.kind === "loan") {
      prevContract.left -= 1;                              // الموسم المنتهي استُهلك من عقده الأصلي
      c.loanFrom = { cid: cur.id, contract: prevContract, yrs: 2 };   // يُخصم مرة عند التوقيع ومرة بعد موسم الإعارة
      c.contract = mkContract(c, X, { ...o, kind: "loan" });
      c.contract.left = 2;
      c.cid = X.id;
      c.xfers.push({ yr: c.year, age: c.age, from: cur.id, to: X.id, fee: 0, kind: "loan" });
    } else {
      const foreign = X.cc !== cur.cc;
      c.xfers.push({ yr: c.year, age: c.age, from: cur.id, to: X.id, fee: o.fee, kind: M.expired ? "free" : "move" });
      c.loanFrom = null;
      c.cid = X.id;
      c.contract = mkContract(c, X, o);
      c.contract.left = o.years + 1;
      c.adapt = foreign ? 1 : 0;
      if (o.fee > (c.rec.fee ? c.rec.fee.v : 0)) c.rec.fee = { v: o.fee, age: c.age, yr: c.year, cid: X.id };
      c.cap = 0; c.chem = Math.max(35, c.chem - 15);
    }
    c.rec.wage = (c.rec.wage && c.rec.wage.v >= o.wage) ? c.rec.wage : { v: o.wage, age: c.age, yr: c.year, cid: X.id };
    return { ok: true, msg: "تم التوقيع مع " + X.ar };
  }

  // طلب انتقال: يؤثر في العروض المحجوبة
  function requestTransfer(c) {
    const M = c.market;
    if (M.expired || M.requested || c.loanFrom) return { ok: false, msg: "لا يمكن تقديم طلب الآن" };
    const ro = LG.role(LG.ovrF(c), c.world.s[c.cid])[0];
    const p = ({ "نجم الفريق": .2, "لاعب أساسي": .4, "بديل متناوب": .8, "احتياطي": .95, "مهمَّش": 1 })[ro] + (M.left <= 2 ? .15 : 0);
    M.requested = true;
    c.morale = cl(c.morale - 5, 0, 100);
    if (pr(p)) {
      c.request = 1;
      M.offers.forEach(o => {
        if (o.status === "blocked") {
          const val = value(c), need = val * attach(c, M.left, ro, c.age);
          if (o.fee >= need) { o.status = "open"; o.note = ""; }
          else o.note = "ناديك ما زال يطلب " + LG.fm(need);
        }
      });
      return { ok: true, msg: "وافق النادي على طلبك وفتح الباب أمام العروض المناسبة" };
    }
    c.request = 2;
    return { ok: false, msg: "رفض النادي طلبك وقد يعاقبك في الموسم القادم" };
  }

  // رفض كل العروض: عند انتهاء العقد يُعاد فتح السوق مرتين ثم يُوقَّع أفضل عرض متاح
  function declineAll(c) {
    const M = c.market;
    if (!M.expired) return { ok: true, stay: true };
    if (M.rerolls >= 2) {
      const best = M.offers.filter(o => o.status === "open" && o.kind !== "loan").sort((a, b) => b.wage - a.wage)[0];
      if (best) { signOffer(c, best.id); return { ok: true, forced: true, msg: "انتهت المهلة فوقّعت مع " + CL[best.cid].ar }; }
      return { ok: false };
    }
    M.rerolls++;
    genOffers(c, M.rerolls);
    return { ok: true, rerolled: true, msg: "السوق ما زال مفتوحاً لكن العروض الجديدة أقل" };
  }

  // إنهاء السوق والانتقال للموسم التالي
  function finishMarket(c) {
    if (c.phase !== "market") return;
    if (c.market.expired && !c.market.signed && !c.market.forced) {
      // لا عقد جديد: نلزمه بأفضل عرض
      const best = c.market.offers.filter(o => o.status === "open" && o.kind !== "loan").sort((a, b) => b.wage - a.wage)[0];
      if (best) signOffer(c, best.id);
    }
    LG.rollover(c);
  }

  Object.assign(LG, {
    value, wageFair, wageParts, initFinance, seasonMoney, netWorth, lifetime, signStart, mkContract, openMarket, genOffers,
    acceptDeal, negotiate, signOffer, requestTransfer, declineAll, finishMarket, termValue, maxYears, effOvr, taxRate,
    finalizeFinance: c => { c.fin.final = c.fin.cash; }
  });
})(typeof globalThis !== "undefined" ? globalThis : window);
