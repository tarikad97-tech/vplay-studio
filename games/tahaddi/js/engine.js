"use strict";
/* ==========================================================
   engine.js — محرك المسيرة (بدون أي رسم أو صوت)
   ينشئ المسيرة ويحاكي موسماً كاملاً: نمو بالسمات، إصابات، ترتيب دوري فعلي،
   كؤوس، بطولات قارية، منتخب، أهداف وتمريرات، جوائز، أحداث.
   العقود والمال والانتقالات في econ.js
   ========================================================== */
(function (G) {
  const LG = G.LG;
  const { R, RI, cl, c01, pr, pk, sigm, gauss, nbin, poi, wpick, shuffle, clone } = LG;
  const { LEAGUES, COMPS, NATS, CL, ROWS, POSW, POSOFF, PEAK, DIFFS } = LG;

  const SEASON_WEEKS = 42;          // أسابيع الموسم المتاحة للإصابات
  const START_YEAR = 2026;          // أول موسم في اللعبة (2026-27)
  const RETIRE_MAX = 45;            // أقصى عمر ممكن

  /* ---------- 1) السمات والتقييم ---------- */
  const ATTRS = ["pac", "sho", "pas", "dri", "def", "phy"];
  const ovrF = (c, a = c.attrs) => ATTRS.reduce((t, k) => t + POSW[c.pos][k] * a[k], 0);
  const ovr = c => Math.round(ovrF(c));

  function genAttrs(pos, o) {
    const a = {};
    ATTRS.forEach(k => a[k] = o + POSOFF[pos][k] + gauss(0, 2.2));
    const diff = o - ATTRS.reduce((t, k) => t + POSW[pos][k] * a[k], 0);
    ATTRS.forEach(k => a[k] = cl(a[k] + diff, 25, 99));
    return a;
  }

  /* ---------- 2) الدور ونسبة المشاركة ---------- */
  const ROLES = ["نجم الفريق", "لاعب أساسي", "بديل متناوب", "احتياطي", "مهمَّش"];
  const role = (o, s) => {
    const d = o - s;
    return d >= 3 ? ["نجم الفريق", .92] : d >= -2 ? ["لاعب أساسي", .8] : d >= -6 ? ["بديل متناوب", .56]
         : d >= -11 ? ["احتياطي", .3] : ["مهمَّش", .12];
  };

  /* ---------- 3) إنشاء مسيرة جديدة ---------- */
  function newWorld() {
    const W = { s: {}, rich: {}, rank: {}, champ: {}, bo: 0 };
    ROWS.forEach(c => { W.s[c.id] = c.s0; W.rich[c.id] = c.rich0; });
    Object.keys(LEAGUES).forEach(cc => {
      LG.clubsOf(cc).sort((a, b) => b.s0 - a.s0).forEach((c, i) => W.rank[c.id] = i + 1);
    });
    return W;
  }

  function createCareer(o) {
    const diff = DIFFS[o.diff || "normal"];
    const pot = Math.round(cl(o.pot != null ? o.pot : 68 + 30 * Math.pow(Math.random(), 2.7) + diff.pot + (LG.rnd() - .5) * 0, 66, 98));
    const start = o.ovr != null ? o.ovr : cl(R(53, 60) + (pot - 70) * .12, 50, 66);
    const pos = o.pos || "FW";
    const c = {
      v: 1, id: LG.uid(), name: o.name || "موهبة", av: o.av || 0, pos, nat: o.nat || "MA", diff: o.diff || "normal",
      age: 17, year: START_YEAR, attrs: genAttrs(pos, start), pot, bloom: RI(-2, 2),
      prone: Math.exp(gauss(0, .2)), scoutErr: Math.round(gauss(0, 2.5)),
      morale: 68, conf: 58, pressure: 28, chem: 55, tact: 50, prof: Math.round(cl(gauss(58, 9), 35, 80)), fit: 80, rep: 5,
      focus: o.focus || "train", life: "mid", cap: 0,
      cid: o.cid, loanFrom: null, adapt: 0, request: 0, wait: 0,
      world: newWorld(), log: [], tr: { lg: 0, cup: 0, ct: 0, af: 0, wc: 0 }, aw: { bo: 0, gb: 0, poty: 0, yp: 0, toty: 0 },
      rec: {}, inj: { wk: 0, kind: "" }, caps: 0, ntFirst: 0,
      peak: Math.round(start), pv: 0, phase: "pre", report: null, market: null, status: "active", created: Date.now(),
      fin: null, contract: null, xfers: [], deals: []
    };
    c.attrsStart = null;
    LG.initFinance(c);
    LG.signStart(c);
    c.pv = LG.value(c);
    c.focusHist = [];
    return c;
  }

  /* ---------- 4) معدلات الأداء ---------- */
  const POS_GOAL = { FW: 1, W: .6, MF: .3, DF: .09 };
  const POS_AST  = { FW: .3, W: .45, MF: .38, DF: .1 };
  const TUNE = { goal: .92, ast: 1 };
  const goalRate = (c, o) => TUNE.goal * POS_GOAL[c.pos] * Math.pow(Math.max(0, (o - 50) / 47), 1.45)
                              * (1 + (c.attrs.sho - o) * .012);
  const astRate  = (c, o) => TUNE.ast * POS_AST[c.pos] * Math.pow(Math.max(0, (o - 50) / 47), 1.4)
                              * (1 + ((c.attrs.pas + c.attrs.dri) / 2 - o) * .01);

  /* ---------- 5) محاكاة الدوريات: ترتيب فعلي لكل دوري ---------- */
  function simLeagues(W, pcid, bonus) {
    const out = {};
    Object.keys(LEAGUES).forEach(cc => {
      const L = LEAGUES[cc], cs = LG.clubsOf(cc);
      const low = Math.min(...cs.map(c => W.s[c.id])) - 3;
      const T = cs.map(c => ({ id: c.id, p: W.s[c.id] + (c.id === pcid ? bonus : 0) + gauss(0, 4.5) }));
      for (let i = cs.length; i < L.n; i++) T.push({ id: null, p: low - R(0, 10) + gauss(0, 4) });
      T.sort((a, b) => b.p - a.p);
      T.forEach((t, i) => { if (t.id) W.rank[t.id] = i + 1; });
      out[cc] = { champ: T[0].id, n: Math.max(L.n, cs.length), top: T[0].p, T };
    });
    return out;
  }

  // البطولة القارية المؤهَّل لها حسب ترتيب الموسم السابق
  function contOf(cc, rank) {
    let n = 0;
    for (const [k, cnt] of LEAGUES[cc].cont) { n += cnt; if (rank <= n) return k; }
    return null;
  }

  // مسابقة قارية للفريق بقوة S → نتيجة
  function simComp(key, S) {
    const C = COMPS[key];
    let games = C.grp, stage = "مرحلة المجموعات", won = false;
    if (pr(sigm((S - C.mean) / 6 + .9))) {
      stage = "خرج في " + C.ko[0][0];
      for (let i = 0; i < C.ko.length; i++) {
        const [nm, legs] = C.ko[i];
        const opp = gauss(C.mean + 1.5 + 2 * i, C.sd);
        games += legs;
        if (pr(sigm((S - opp) / 7))) {
          stage = i === C.ko.length - 1 ? "بطل" : "بلغ " + C.ko[i + 1][0];
          if (i === C.ko.length - 1) won = true;
        } else { stage = "خرج في " + nm; break; }
      }
    }
    return { key, name: C.ar, games, stage, won };
  }

  // الكأس المحلية
  function simCup(cc, S, rank) {
    const L = LEAGUES[cc], R0 = L.cup[1], lm = LG.leagueMean[cc];
    let i = rank <= 4 ? 1 : 0, games = 0, stage = "";
    for (; i < R0; i++) {
      games++;
      const opp = gauss(lm - 9 + 3.2 * i, 6);
      if (!pr(sigm((S - opp) / 6.5))) { stage = i === R0 - 1 ? "وصيف" : "خرج في الدور " + (i + 1); return { name: L.cup[0], games, stage, won: false }; }
    }
    return { name: L.cup[0], games, stage: "بطل", won: true };
  }

  /* ---------- 6) المنتخب والبطولات الدولية ---------- */
  const CONT_MEAN = { CAF: 62, UEFA: 74, CONMEBOL: 72, AFC: 58, CONCACAF: 56 };
  function simTournament(kind, N, S) {
    const wc = kind === "wc";
    const base = wc ? 68 : CONT_MEAN[N.conf];
    const ko = wc ? ["دور الـ32", "دور الـ16", "ربع النهائي", "نصف النهائي", "النهائي"] : ["ربع النهائي", "نصف النهائي", "النهائي"];
    let pts = 0, games = 0;
    for (let g = 0; g < 3; g++) {
      games++;
      const opp = gauss(base + g, 4), pw = sigm((S - opp) / 8), r = LG.rnd();
      pts += r < pw ? 3 : r < pw + .22 * (1 - pw) ? 1 : 0;
    }
    if (pts < 4 && !(pts === 3 && pr(.4))) return { games, stage: "خرج من المجموعات", won: false };
    for (let i = 0; i < ko.length; i++) {
      games++;
      const opp = gauss(base + 3 + i * 3, 4);
      if (!pr(sigm((S - opp) / 8))) return { games, stage: "خرج في " + ko[i], won: false };
    }
    return { games, stage: "بطل", won: true };
  }

  /* ---------- 7) الأحداث: تؤثر قبل الموسم (X) أو بعده ---------- */
  const E = (k, t) => ({ k, t });

  /* ---------- 8) محاكاة موسم واحد ---------- */
  function playSeason(c) {
    if (c.phase !== "pre" || c.status !== "active") throw new Error("المرحلة غير صحيحة: " + c.phase);
    const W = c.world, K = CL[c.cid], L = LEAGUES[K.cc], S0 = W.s[K.id], diff = DIFFS[c.diff];
    const ev = [], aw = [], tr = [];
    const age = c.age, yr = c.year, o0 = ovrF(c);
    const calYear = yr + 1;                                    // السنة الميلادية لنهاية الموسم

    /* --- 8.1 أحداث قبل الموسم تؤثر في الدور والفريق --- */
    const X = { m: 0, S: 0, pen: 0 };
    if (c.adapt) { X.m -= c.focus === "abroad" ? .04 : .1; ev.push(E("info", "🌱 فترة تأقلم مع النادي الجديد")); }
    if (pr(.07)) {
      const good = pr(.5);
      X.m += good ? .06 : -.1;
      ev.push(E(good ? "good" : "bad", good ? "🧑‍🏫 مدرب جديد يضع ثقته فيك" : "🧑‍🏫 مدرب جديد يفضّل خيارات أخرى عليك"));
    }
    if (pr(.06)) { X.m -= .07; ev.push(E("bad", "🛒 النادي يضم لاعباً جديداً في مركزك")); }
    if (pr(.03)) { X.S += 2; W.rich[K.id] *= 1.12; ev.push(E("good", "💰 استحواذ جديد يضخ الأموال في النادي")); }
    if (pr(.03)) { X.S -= 2.5; ev.push(E("bad", "📉 أزمة مالية تضرب النادي")); }
    if (pr(.05)) { c.morale = cl(c.morale + 6, 0, 100); ev.push(E("good", "👶 فرحة عائلية ترفع معنوياتك")); }
    if (pr(.04)) { X.m -= .12; c.morale = cl(c.morale - 8, 0, 100); ev.push(E("bad", "🏥 ظروف شخصية أبعدتك عن الملاعب فترة")); }
    if (pr(.04)) { X.m *= .9; c.chem = cl(c.chem - 8, 0, 100); c.rep = cl(c.rep - 2, 0, 100); ev.push(E("bad", "💥 خلاف داخل غرفة الملابس")); }
    if (c.request === 2) { X.m -= .15; c.request = 0; ev.push(E("bad", "🪑 النادي أبعدك عن التشكيلة عقاباً على طلب الانتقال")); }
    else if (c.request === 1) c.request = 0;

    /* --- 8.2 الدور ونسبة المشاركة --- */
    const loan = !!c.loanFrom;
    const S = S0 + X.S;
    const [rl, mn] = role(o0, S);
    let m = cl(mn + R(-.08, .08) + X.m + (c.focus === "push" ? .05 : 0) + (c.focus === "home" && K.cc === c.nat ? .04 : 0)
             + (c.conf - 60) / 500 + (c.contract && c.contract.role ? (({ "نجم الفريق": .03, "لاعب أساسي": .01 })[c.contract.role] || 0) : 0), .05, .97);

    /* --- 8.3 الإصابات --- */
    const injBase = .78 * diff.inj * c.prone * (1 + Math.max(0, age - 29) * .075) * (1 + m * .35)
      * (c.focus === "rest" ? .72 : c.focus === "train" ? 1.1 : c.focus === "push" ? 1.1 : 1)
      * (1.22 - c.prof / 250) * (1.3 - c.fit / 200) * (c.life === "lux" ? 1.05 : 1);
    let wk = c.inj.wk, serious = c.inj.kind === "acl" ? "acl" : "";
    for (let i = poi(injBase); i > 0; i--) {
      const kind = wpick([["minor", 68], ["mod", 23], ["ser", 7.5], ["acl", 1.5]]);
      const w = kind === "minor" ? RI(1, 4) : kind === "mod" ? RI(5, 12) : kind === "ser" ? RI(13, 26) : RI(30, 44);
      if (c.focus === "rest") wk += Math.round(w * .85); else wk += w;
      if (kind === "acl") { serious = "acl"; ev.push(E("injury", "🤕 إصابة الرباط الصليبي: غياب طويل جداً")); }
      else if (kind === "ser") { serious = serious || "ser"; ev.push(E("injury", "🤕 إصابة خطيرة تبعدك " + w + " أسبوعاً")); }
      else if (kind === "mod") ev.push(E("injury", "🤕 إصابة عضلية تبعدك " + w + " أسابيع"));
      else if (pr(.5)) ev.push(E("injury", "🤕 إصابة طفيفة تغيّبك " + w + " أسابيع"));
    }
    const missed = Math.min(wk, SEASON_WEEKS);
    c.inj = { wk: Math.max(0, wk - SEASON_WEEKS), kind: wk > SEASON_WEEKS ? (serious || "ser") : "" };
    const avail = 1 - missed / SEASON_WEEKS;
    const cameBack = c.lastInjWk >= 14;                          // عاد من إصابة طويلة
    if (cameBack) ev.push(E("info", "🩹 موسم العودة من الإصابة: يحتاج وقتاً لاستعادة إيقاعه"));

    /* --- 8.4 تطور السمات --- */
    const ps = Math.min(1, m * avail * 1.15);
    const pot = c.pot, peakAge = PEAK[c.pos] + c.bloom;
    let d;
    if (age < peakAge) {
      const rate = age <= 18 ? .27 : age <= 20 ? .25 : age <= 22 ? .23 : age <= 24 ? .2 : .17;
      const gap = Math.max(0, pot + 1.5 - o0);
      const coach = cl(.92 + (S - 60) / 250, .9, 1.08);
      const fcs = c.focus === "train" ? 1.22 : c.focus === "tactics" ? 1.05 : c.focus === "rest" ? .95 : c.focus === "home" ? .94 : 1;
      d = gap * rate * (.45 + .55 * ps) * coach * (.86 + c.prof / 330) * fcs * (.96 + (c.morale - 50) / 1200) + gauss(0, .65);
      if (age <= 26 && pr(.06)) { d += 2.2; ev.push(E("good", "🔥 موسم انفجاري: قفزة مفاجئة في المستوى")); }
    } else {
      const yp = age - peakAge - 2;                                // سنوات بعد بدء التراجع (يبدأ بعد الذروة بسنتين)
      const base = yp <= 0 ? .1 : .45 + .3 * yp + .05 * yp * yp;
      const mit = 1 - .42 * c01((c.prof - 50) / 50) - .12 * c01((c.fit - 60) / 40) - (c.focus === "rest" || c.focus === "tactics" ? .06 : 0);
      d = -(base * mit) + gauss(0, .55) - (c.focus === "home" ? .1 : 0);
      if (age > 29 && pr(.04)) { d -= 1.8; ev.push(E("bad", "📉 تراجع مفاجئ في المستوى")); }
    }
    if (missed > 14) d -= (missed - 14) / 42 * 1.6;               // الغياب الطويل يخسّر مستوى
    if (c.focus === "team") d += .06;
    if (c.focus === "abroad" && c.adapt) d -= .2;
    d = cl(d, -6, 9);

    // توزيع التغيّر على السمات (الشباب: الجميع؛ الكبار: السرعة والقوة تتراجع أسرع)
    const sh = age < peakAge ? { pac: 1, sho: 1.1, pas: 1, dri: 1, def: .9, phy: 1.1 }
                             : { pac: 2.2, sho: .55, pas: .35, dri: 1.1, def: .5, phy: 1.5 };
    const old = { ...c.attrs };
    ATTRS.forEach(k => c.attrs[k] = cl(c.attrs[k] + sh[k] * d + gauss(0, .3), 25, 99));
    let adj = d - (ovrF(c) - ovrF({ pos: c.pos, attrs: old }));
    ATTRS.forEach(k => c.attrs[k] = cl(c.attrs[k] + adj, 25, 99));
    if (serious === "acl" && pr(.5)) { c.attrs.pac = cl(c.attrs.pac - RI(2, 4), 25, 99); ev.push(E("bad", "⚡ فقدت جزءاً من سرعتك بعد الإصابة الخطيرة")); }
    c.lastInjWk = missed;
    const o1 = ovrF(c), om = (o0 + o1) / 2;                       // مستوى الموسم الوسطي

    /* --- 8.5 الدوري والكؤوس والمسابقات القارية --- */
    const bonus = (om - S) * .05 * m * avail;
    const prevRank = W.rank[K.id];                              // ترتيب الموسم السابق (يحدد التأهل القاري)
    const Lg = simLeagues(W, K.id, bonus);
    const myLg = Lg[K.cc], pos = W.rank[K.id];
    const Sseason = S + bonus + gauss(0, 1.8);
    const cup = simCup(K.cc, Sseason, pos);
    const ck = contOf(K.cc, prevRank);
    const cont = ck ? simComp(ck, Sseason) : null;
    const gL = L.games;

    // مشاركة كل مسابقة
    const share = { lg: m, cup: m * (S - om > 8 ? .75 : .9), ct: m * .95 };
    const ap = {
      lg: Math.round(gL * share.lg * avail),
      cup: Math.round(cup.games * share.cup * (avail > .4 ? 1 : avail)),
      ct: cont ? Math.round(cont.games * share.ct * avail) : 0
    };

    /* --- 8.6 المنتخب --- */
    const N = NATS[c.nat] || NATS.MA, thr = N.s - 7 + (age < 20 ? 4 : 0);
    const nt = { ap: 0, g: 0, a: 0, res: null, called: false };
    let ntTour = null;
    const called = om >= thr && age >= 18 && avail > .3 && pr(.9);
    if (called) {
      nt.called = true;
      const starter = om >= N.s - 3;
      const gm = RI(6, 11);
      nt.ap = Math.round(gm * (starter ? .85 : .5) * (.6 + .4 * avail));
      if (!c.caps) ev.push(E("good", N.flag + " أول استدعاء للمنتخب الوطني"));
      const kinds = [];
      if (LG.wcYear(calYear)) kinds.push("wc");
      if (LG.contYear(N.conf, calYear)) kinds.push("cont");
      const Snat = N.s + cl((om - N.s) * .2, -2, 6);
      kinds.forEach(kd => {
        const t = simTournament(kd, N, Snat);
        const nm = kd === "wc" ? "كأس العالم" : LG.CONT_CUP[N.conf];
        const ta = Math.round(t.games * (starter ? .9 : .45) * (.7 + .3 * avail));
        nt.ap += ta; ntTour = ntTour || []; ntTour.push({ kind: kd, name: nm, ...t, ap: ta });
        ev.push(E(t.won ? "trophy" : "info", (t.won ? "🏆 بطل " : "") + nm + ": " + (t.won ? "" : t.stage)));
        if (t.won) { kd === "wc" ? c.tr.wc++ : c.tr.af++; tr.push(nm); }
      });
      if (pr(.03)) { ev.push(E("injury", "🤕 أُصبت خلال معسكر المنتخب")); }
      c.caps += nt.ap;
    }

    /* --- 8.7 الأهداف والتمريرات --- */
    const form = Math.exp(gauss(0, .13)) * (1 + (c.conf - 60) / 500) * (c.pressure > 70 ? .94 : 1) * (cameBack ? .93 : 1);
    const hist = om >= 86 && pr(.05) && ["FW", "W", "MF"].includes(c.pos);
    const F = Math.min(1.4, form * (hist ? R(1.2, 1.35) : 1)) * diff.gl;
    if (hist) ev.push(E("good", "🌟 موسم تاريخي: أرقامك تتجاوز كل التوقعات"));
    const gr = goalRate(c, om), ar = astRate(c, om);
    const lm = LG.leagueMean[K.cc];
    const ctxL = cl(1 + (Sseason - lm) * .011, .75, 1.2);
    const ctxC = cl(1 + (Sseason - (cont ? COMPS[cont.key].mean : 70)) * .008, .8, 1.2);
    const pen = ["FW", "W", "MF"].includes(c.pos) && om >= S - 2 ? 1.05 : 1;
    const ctxN = cl(1 + (N.s - 72) * .01, .8, 1.2);
    const mk = (n, f) => ({ ap: n, g: nbin(n * Math.min(1.1, gr * f * F * pen), 28), a: nbin(n * Math.min(.9, ar * f * F), 28) });
    const st = {
      lg: mk(ap.lg, ctxL), cup: mk(ap.cup, ctxL * 1.2), ct: mk(ap.ct, ctxC * .88),
      nt: { ap: nt.ap, ...(() => { const x = mk(nt.ap, ctxN * .82); return { g: x.g, a: x.a }; })() }
    };
    const T = { ap: 0, g: 0, a: 0 };
    Object.values(st).forEach(x => { T.ap += x.ap; T.g += x.g; T.a += x.a; });
    const lgPos = pos;
    const clubAp = st.lg.ap + st.cup.ap + st.ct.ap;
    const clubG = st.lg.g + st.cup.g + st.ct.g;
    const clubA = st.lg.a + st.cup.a + st.ct.a;

    // التقييم، رجل المباراة، الشباك النظيفة
    let pf = 6.1 + (om - S) * .045 + (clubG + clubA) / Math.max(clubAp, 1) * (c.pos === "DF" ? 3 : c.pos === "MF" ? 2.2 : 1.8) + gauss(0, .32)
           + (pos <= 3 ? .15 : 0) + (c.conf - 60) / 300 + (c.focus === "mind" ? .1 : 0);
    if (c.pos === "DF") pf += (S - lm > 5 ? .2 : 0) + (om - 70) * .015;
    pf = cl(pf, 5.2, 9.5);
    const motm = Math.round(clubAp * c01((pf - 6.5) / 6) * R(.6, 1));
    const csh = ["DF", "MF"].includes(c.pos) ? Math.round(st.lg.ap * c01(.12 + (Sseason - lm) * .02 + (c.pos === "DF" ? .08 : 0))) : 0;

    // سمة التهديف ترتفع قليلاً بعد موسم تهديفي (النمو من الممارسة)
    if (age < 25 && pf >= 8 && c.pot < 99 && pr(.5)) c.pot++;
    if (age < 25 && pf < 6.2 && pr(.35)) c.pot = Math.max(c.pot - 1, Math.round(o1));

    /* --- 8.8 الألقاب --- */
    let titles = 0, bigTitles = 0;
    if (pos === 1 && ap.lg >= 8) { c.tr.lg++; titles++; bigTitles++; tr.push(L.league); ev.push(E("trophy", "🏆 بطل " + L.league)); }
    else if (pos === 1) ev.push(E("info", "🥈 فريقك بطل الدوري لكنك لعبت أقل من الحد الأدنى"));
    if (cup.won && ap.cup >= 2) { c.tr.cup++; titles++; tr.push(cup.name); ev.push(E("trophy", "🏆 بطل " + cup.name)); }
    if (cont && cont.won && ap.ct >= 3) { c.tr.ct++; titles++; bigTitles += 2; tr.push(cont.name); ev.push(E("trophy", "🏆 بطل " + cont.name)); }
    if (cont && !cont.won) ev.push(E("info", "🌍 " + cont.name + ": " + cont.stage));

    /* --- 8.9 الجوائز --- */
    const lgG = st.lg.g, bench = Math.max(10, gauss(12 + 14 * L.w, 3.2));
    if (c.pos !== "DF" && lgG >= bench && st.lg.ap >= 12) { c.aw.gb++; aw.push("الحذاء الذهبي"); ev.push(E("trophy", "👟 هداف " + L.league + " (حذاء ذهبي)")); }
    if (pf >= 7.9 && pos <= 4 && pr(.65)) { c.aw.poty++; aw.push("أفضل لاعب في الدوري"); ev.push(E("trophy", "⭐ أفضل لاعب في " + L.league)); }
    if (age <= 21 && pf >= 7.2 && pr(.4)) { c.aw.yp++; aw.push("أفضل لاعب شاب"); ev.push(E("good", "🏅 أفضل لاعب شاب في الدوري")); c.rep += 3; }
    if (pf >= 7.7 && pr(.45)) { c.aw.toty++; aw.push("تشكيلة العام"); }
    {
      // الكرة الذهبية: نقاط اللاعب مقابل أفضل منافس افتراضي في السنة
      const gsc = c.pos === "FW" ? (T.g - 28) * .3 : c.pos === "W" ? (T.g * 1.2 + T.a * .6 - 25) * .3 : c.pos === "MF" ? (T.g * 1.5 + T.a * .8 - 18) * .3 : (T.g * 3 - 6) * .3;
      const score = (om - 82) * 1.3 + gsc + (cont && cont.won ? (cont.key === "UCL" ? 14 : 6) : 0) + (ntTour ? ntTour.reduce((t, x) => t + (x.won ? (x.kind === "wc" ? 24 : 7) : x.stage.includes("النهائي") ? 4 : 0), 0) : 0)
        + (pos === 1 ? 3 : 0) + (cup.won ? 1.5 : 0) + (pf - 7.4) * 6 + L.w * 5 + (c.rep - 60) * .05 - c.aw.bo * 1.6;
      const rival = gauss(36, 7) + (pr(.25) ? R(8, 18) : 0);
      if (om >= 88 && score > rival && T.ap >= 30) { c.aw.bo++; aw.push("الكرة الذهبية"); ev.push(E("trophy", "🥇 فزت بالكرة الذهبية!")); c.rep += 6; }
    }

    /* --- 8.10 أحداث ما بعد الموسم --- */
    if (T.g >= 10 && pr(.3) && ["FW", "W", "MF"].includes(c.pos)) ev.push(E("good", "🎩 هاتريك في مباراة كبيرة"));
    if (T.g >= 6 && pr(.12)) { c.rep++; ev.push(E("good", "🎯 هدفك اختير هدف الموسم")); }
    if (T.g >= 30 && pr(.25)) ev.push(E("good", "🚀 تخطيت حاجز 30 هدفاً في موسم واحد"));
    if (pf >= 7.5 && pr(.35)) { c.rep++; ev.push(E("good", "📆 لاعب الشهر في الدوري")); }
    if (pr(.06) && T.ap > 15) { ev.push(E("bad", "🟥 بطاقة حمراء تحرمك من 3 مباريات")); st.lg.ap = Math.max(0, st.lg.ap - 1); }
    if (pr(.05)) { c.rep -= 2; ev.push(E("bad", "📱 جدل على مواقع التواصل يضر بصورتك")); }
    if (pr(.05)) { c.rep += 2; c.morale = cl(c.morale + 3, 0, 100); ev.push(E("good", "🤲 مبادرة خيرية تكسبك احترام الجماهير")); }
    if (c.rep >= 50 && pr(.1)) { c.rep += 2; ev.push(E("good", "📺 فيلم وثائقي عن مسيرتك")); }
    if (!c.cap && age >= 25 && rl === "نجم الفريق" && pr(.25)) { c.cap = 1; c.rep += 3; ev.push(E("good", "👑 أصبحت قائد الفريق")); }
    if (age <= 21 && om >= c.pot - 5 && pr(.15)) { c.rep += 4; ev.push(E("good", "⭐ ضجة حول الموهبة الصاعدة")); }
    if (age >= 34 && pr(.2)) ev.push(E("info", "📰 تكهنات حول موعد اعتزالك"));
    if (om >= 90 && pr(.2)) ev.push(E("good", "🐐 النقاد يضعونك في مصاف الأساطير"));
    if (pr(.07)) { c.rep++; ev.push(E("info", "📰 رُبط اسمك بالانتقال إلى " + pk(LG.BIG).ar)); }
    if (c.focus === "team" && pr(.2)) ev.push(E("good", "🤝 زملاؤك يشيدون بقيادتك"));
    if (cameBack && pf >= 7.2) { c.attrs.pac = Math.min(99, c.attrs.pac + 1); ev.push(E("good", "🩹 عودة قوية بعد الإصابة")); }

    /* --- 8.11 الحالة النفسية والبدنية --- */
    const dm = pf >= 7.4 ? 1 : pf < 6.1 ? -1 : 0;
    c.conf = cl(c.conf + dm * 5, 0, 100); c.morale = cl(c.morale + dm * 4 + titles * 3, 0, 100);
    const F2 = c.focus;
    if (F2 === "mind") { c.pressure = cl(c.pressure - 12, 0, 100); c.conf = cl(c.conf + 4, 0, 100); }
    else if (F2 === "push") { c.pressure = cl(c.pressure + 7, 0, 100); c.morale = cl(c.morale - 1, 0, 100); }
    else if (F2 === "rest") { c.pressure = cl(c.pressure - 8, 0, 100); c.morale = cl(c.morale + 5, 0, 100); c.fit = cl(c.fit + 4, 0, 100); }
    else if (F2 === "team") { c.chem = cl(c.chem + 8, 0, 100); c.morale = cl(c.morale + 3, 0, 100); }
    else if (F2 === "tactics") c.tact = cl(c.tact + 8, 0, 100);
    else if (F2 === "train") { c.prof = cl(c.prof + 4, 0, 100); c.fit = cl(c.fit + 1, 0, 100); }
    c.prof = cl(c.prof + (c.life === "sober" ? 2 : c.life === "lux" ? -3 : 0) + (age < 24 ? 1 : 0), 0, 100);
    c.fit = cl(c.fit - (age > 30 ? 2 : 0) - missed / 20 + (c.prof - 50) / 40, 30, 100);
    c.pressure = cl(c.pressure + (c.rep - 50) / 25 - 1, 0, 100);
    c.chem = cl(c.chem + (adaptOk(c) ? 2 : 0), 0, 100);

    // السمعة
    c.rep = cl(Math.round(c.rep + (F2 === "push" ? 1 : F2 === "mind" || F2 === "team" ? 2 : 0)
      + (pf - 6.8) * 3.2 * (.4 + L.w) + titles * 2.5 + bigTitles * 2 + aw.length * 2 - (age > 31 ? 1.5 : 0)
      + (c.life === "lux" ? 1 : 0)), 0, 100);

    /* --- 8.12 التسجيل في السجل --- */
    const out = {
      age, yr, cid: K.id, loan: loan ? 1 : 0, ovr: Math.round(o1), ovrS: Math.round(o0), pot: Math.round(c.pot),
      rank: pos, n: myLg.n, lg: L.league, champ: myLg.champ,
      st, T, ap: T.ap, g: T.g, a: T.a, pf: +pf.toFixed(2), motm, cs: csh,
      cup, cont, nt, tour: ntTour, role: rl, wk: missed, aw, tr, titles, ev,
      hist: !!hist, club: { ap: clubAp, g: clubG, a: clubA }
    };
    c.attrsNow = null;
    c.report = out;
    c.log.push(out);
    c.peak = Math.max(c.peak, Math.round(o1));
    LG.updateRecords(c, out);
    LG.seasonMoney(c, out);                                       // الرواتب والمكافآت والضرائب والمصاريف
    out.val = LG.value(c);
    c.pv = Math.max(c.pv, out.val);
    c.phase = "report";
    return out;
  }

  const adaptOk = c => !c.adapt;

  /* ---------- 9) تحديث العالم والعمر عند الانتقال للموسم التالي ---------- */
  function rollover(c) {
    const W = c.world;
    ROWS.forEach(k => {
      const s0 = k.s0;
      let s = W.s[k.id];
      s += .1 * (s0 - s) + gauss(0, 1.1);
      if (pr(.015)) s += R(-3, 3);
      W.s[k.id] = cl(s, 42, 95);
      W.rich[k.id] = cl(W.rich[k.id] * (1 + gauss(0, .015)) + .03 * (k.rich0 - W.rich[k.id]), .15, 2.4);
    });
    c.adapt = 0;
    // الإعارة: عند انتهاء مدتها يعود لناديه
    if (c.loanFrom) {
      c.loanFrom.yrs--;
      if (c.loanFrom.yrs <= 0) {
        const lf = c.loanFrom;
        c.cid = lf.cid; c.contract = lf.contract; c.loanFrom = null;
        if (c.contract.left < 2) c.contract.left = 2;            // النادي يمدّد العقد سنة عند عودة المعار
        c.report && c.report.ev.push(E("info", "↩️ عدت إلى ناديك بعد انتهاء الإعارة"));
      }
    }
    if (c.contract) c.contract.left--;
    c.age++; c.year++;
    c.market = null;
    c.phase = "pre";
  }

  /* ---------- 10) الاعتزال ---------- */
  function retire(c) {
    c.status = "retired"; c.phase = "done";
    c.retiredAge = c.log.length ? c.log[c.log.length - 1].age : c.age;
    c.report = c.report || null;
    c.log.length && c.log[c.log.length - 1].ev.push(E("info", "🎽 تعلّق حذاءك وتعتزل اللعب"));
    LG.finalizeFinance && LG.finalizeFinance(c);
  }

  // هل يُجبر اللاعب على الاعتزال؟ (مستوى متدنٍ جداً أو عمر أقصى)
  const mustRetire = c => c.age + 1 > RETIRE_MAX || (c.age >= 35 && ovrF(c) < 58) || (c.age >= 32 && ovrF(c) < 48);

  /* ---------- 11) إحصاءات المسيرة وأرقامها القياسية ---------- */
  function totals(c) {
    const t = { ap: 0, g: 0, a: 0, lg: { ap: 0, g: 0, a: 0 }, cup: { ap: 0, g: 0, a: 0 }, ct: { ap: 0, g: 0, a: 0 }, nt: { ap: 0, g: 0, a: 0 }, motm: 0, cs: 0, titles: 0, seasons: c.log.length };
    c.log.forEach(l => {
      t.ap += l.ap; t.g += l.g; t.a += l.a; t.motm += l.motm; t.cs += l.cs; t.titles += l.titles;
      ["lg", "cup", "ct", "nt"].forEach(k => { t[k].ap += l.st[k].ap; t[k].g += l.st[k].g; t[k].a += l.st[k].a; });
    });
    return t;
  }

  function updateRecords(c, o) {
    const r = c.rec, set = (k, v, extra) => { if (v > (r[k] ? r[k].v : -1)) r[k] = { v, age: o.age, yr: o.yr, cid: o.cid, ...extra }; };
    set("goals", o.g); set("assists", o.a); set("apps", o.ap); set("rating", o.pf); set("ovr", o.ovr);
    set("lgGoals", o.st.lg.g); set("ntGoals", o.st.nt.g); set("ctGoals", o.st.ct.g);
    set("contrib", o.g + o.a);
  }

  // ترتيب الهدافين التاريخي داخل المسيرة: الأندية والمواسم والمحطات
  function scorerBoard(c) {
    const by = {};
    c.log.forEach(l => { const b = by[l.cid] = by[l.cid] || { cid: l.cid, g: 0, a: 0, ap: 0, seasons: 0 }; b.g += l.club.g; b.a += l.club.a; b.ap += l.club.ap; b.seasons++; });
    const clubs = Object.values(by).sort((a, b) => b.g - a.g);
    const seasons = c.log.map(l => ({ age: l.age, yr: l.yr, cid: l.cid, g: l.g, a: l.a, ap: l.ap })).sort((a, b) => b.g - a.g).slice(0, 5);
    const t = totals(c), marks = [100, 200, 300, 400, 500, 600, 700, 800, 900, 1000].map(m => {
      let run = 0, hit = null;
      for (const l of c.log) { run += l.g; if (run >= m) { hit = { age: l.age, yr: l.yr }; break; } }
      return { m, hit };
    });
    return { clubs, seasons, marks, total: t.g };
  }

  // نقاط الإرث وتصنيف اللاعب
  function legacy(c) {
    const t = totals(c), tr = c.tr, aw = c.aw;
    const p = (c.peak - 60) * 1.2 + tr.lg * 3 + tr.cup * 1 + tr.ct * 8 + tr.af * 14 + tr.wc * 40 + aw.bo * 30 + aw.gb * 5
            + aw.poty * 3 + t.g / 10 + t.a / 25 + c.caps / 12;
    const g = t.g;
    return {
      p: Math.round(p),
      t: p >= 330 || aw.bo >= 5 ? "الأسطورة الخالدة"
       : p >= 220 || aw.bo >= 1 && tr.wc ? "أسطورة عالمية"
       : p >= 150 ? "أسطورة قارية"
       : p >= 100 ? "نجم كبير"
       : p >= 60 ? "لاعب محترف ناجح"
       : p >= 30 ? "لاعب عادي"
       : "موهبة ضائعة",
      g900: g >= 900
    };
  }

  Object.assign(LG, {
    TUNE, ATTRS, ovrF, ovr, role, ROLES, createCareer, playSeason, rollover, retire, mustRetire, totals, scorerBoard, legacy,
    updateRecords, simLeagues, contOf, simComp, goalRate, astRate, genAttrs, SEASON_WEEKS, START_YEAR, RETIRE_MAX
  });
})(typeof globalThis !== "undefined" ? globalThis : window);
