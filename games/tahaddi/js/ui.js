"use strict";
/* ==========================================================
   ui.js — واجهة «تحدي الأسطورة» (DOM، RTL، موجّهة للهاتف)
   الشاشات: القائمة · مسيرة جديدة · اللعبة (5 تبويبات) · الخاتمة
   كل التفاعلات عبر data-act والدالة ACT (تفويض أحداث واحد)
   ========================================================== */
(function (G) {
  const LG = G.LG, { fm, num, cl } = LG, CL = LG.CL, Store = LG.Store;
  const $ = s => document.querySelector(s);
  const esc = s => String(s).replace(/[&<>"']/g, m => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[m]));
  const money = m => `<bdi>${fm(m)}</bdi>`;
  const N = n => `<bdi>${num(n)}</bdi>`;
  const sl = yr => `<bdi>${yr}-${String(yr + 1).slice(2)}</bdi>`;
  const FAN = new URLSearchParams(location.search).get("mode") === "fan";

  /* ---------- الأفاتار (SVG) ---------- */
  const AVS = [
    ["#f1c9a5", "#2b1b12", "s", "#c8102e"], ["#c68e6b", "#111", "c", "#0a7d3a"], ["#8d5a3b", "#111", "b", "#1b5fbf"],
    ["#f1c9a5", "#7a3b12", "l", "#ffd21a"], ["#e0ac86", "#111", "s", "#222"], ["#6f4a32", "#111", "c", "#d62027"],
    ["#f1c9a5", "#caa24a", "s", "#6cabdd"], ["#c68e6b", "#2b1b12", "l", "#7a263a"], ["#8d5a3b", "#111", "s", "#f28c28"],
    ["#e0ac86", "#5a2d12", "c", "#e8e8e8"], ["#6f4a32", "#111", "b", "#00a651"], ["#f1c9a5", "#111", "b", "#5b2d8e"]
  ];
  let avN = 0;
  function avSVG(i, cls = "av") {
    const id = "avc" + (++avN);
    const [skin, hair, st, kit] = AVS[i % AVS.length];
    let h = "";
    if (st === "l") h += `<rect x="-21" y="-14" width="42" height="40" fill="${hair}"/>`;
    h += `<ellipse cx="0" cy="-5" rx="18" ry="21" fill="${skin}"/>`;
    if (st === "c") for (let j = -2; j <= 2; j++) h += `<circle cx="${j * 8.5}" cy="${-23 + Math.abs(j) * 2.5}" r="10" fill="${hair}"/>`;
    else if (st === "b") h += `<path d="M-19 -17a19 12 0 0 1 38 0z" fill="${hair}"/><path d="M-14 10q14 20 28 0q-4 10-14 10q-10 0-14-10z" fill="${hair}" opacity=".9"/>`;
    else h += `<path d="M-19 -15a19 13 0 0 1 38 0z" fill="${hair}"/>`;
    return `<svg class="${cls}" viewBox="-50 -50 100 100" xmlns="http://www.w3.org/2000/svg" aria-hidden="true"><defs><clipPath id="${id}"><circle r="50"/></clipPath></defs><circle r="50" fill="#e8ecf3"/>
<g clip-path="url(#${id})"><ellipse cx="0" cy="48" rx="40" ry="25" fill="${kit}"/><rect x="-7" y="10" width="14" height="15" fill="${skin}"/>${h}
<circle cx="-6.5" cy="-4" r="2" fill="#1a1a1a"/><circle cx="6.5" cy="-4" r="2" fill="#1a1a1a"/><path d="M-6 2q6 6 12 0" stroke="#1a1a1a" stroke-width="2" fill="none" stroke-linecap="round"/></g></svg>`;
  }
  const crestImg = (id, cls = "") => `<img class="crest ${cls}" src="assets/crests/${id}.svg" alt="" width="40" height="40" onerror="this.style.visibility='hidden'">`;

  /* ---------- أدوات الواجهة ---------- */
  const U = { c: null, screen: "menu", tab: "home", wiz: null, neg: null, cmp: [], saveT: 0 };
  const view = () => $("#view");
  function toast(m, ms = 2400) {
    const t = $("#toast"); t.textContent = m; t.classList.remove("hid");
    clearTimeout(toast.t); toast.t = setTimeout(() => t.classList.add("hid"), ms);
  }
  function modal(html) { const m = $("#modal"); m.innerHTML = `<div class="sheet">${html}</div>`; m.classList.remove("hid"); document.body.style.overflow = "hidden"; }
  function closeModal() { $("#modal").classList.add("hid"); $("#modal").innerHTML = ""; document.body.style.overflow = ""; U.neg = null; }
  $("#modal").addEventListener("click", e => { if (e.target.id === "modal") closeModal(); });

  const posName = p => LG.POS[p];
  const natOf = c => LG.NATS[c.nat] || LG.NATS.MA;
  const ovrOf = c => LG.ovr(c);
  const T = LG.icon("trophy", "i");
  const ROLE_CLR = { "نجم الفريق": "green", "لاعب أساسي": "gold", "بديل متناوب": "", "احتياطي": "red", "مهمَّش": "red" };

  /* ---------- رسوم بيانية SVG بسيطة ---------- */
  function lineChart(vals, o = {}) {
    if (vals.length < 2) return `<p class="sub">لا توجد بيانات كافية بعد.</p>`;
    const W = 320, H = o.h || 120, p = 8, mx = Math.max(...vals), mn = Math.min(...vals, o.zero ? 0 : Infinity), rg = mx - mn || 1;
    const pts = vals.map((v, i) => [p + i * (W - 2 * p) / (vals.length - 1), H - p - (v - mn) / rg * (H - 2 * p)]);
    const d = pts.map((q, i) => (i ? "L" : "M") + q[0].toFixed(1) + " " + q[1].toFixed(1)).join("");
    const col = o.c || "#ffd21a";
    return `<svg class="chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="${o.label || "رسم بياني"}"><path d="${d}L${pts[pts.length - 1][0]} ${H}L${pts[0][0]} ${H}z" fill="${col}" opacity=".12"/>
<path d="${d}" fill="none" stroke="${col}" stroke-width="2.5" stroke-linejoin="round"/>${pts.map(q => `<circle cx="${q[0]}" cy="${q[1]}" r="2.6" fill="${col}"/>`).join("")}
<text x="${W - p}" y="12" font-size="10" fill="#93a89a" text-anchor="end">${o.max || Math.round(mx)}</text></svg>`;
  }
  function barChart(vals, o = {}) {
    if (!vals.length) return "";
    const W = 320, H = o.h || 110, p = 6, mx = Math.max(...vals, 1), bw = (W - 2 * p) / vals.length;
    return `<svg class="chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="${o.label || "رسم بياني"}">${vals.map((v, i) => {
      const h = v / mx * (H - 18);
      return `<rect x="${p + i * bw + 1}" y="${H - h - 4}" width="${Math.max(2, bw - 2)}" height="${h}" rx="2" fill="${o.c || "#12b76a"}"/>`;
    }).join("")}<text x="${W - p}" y="11" font-size="10" fill="#93a89a" text-anchor="end">${mx}</text></svg>`;
  }
  const meter = (v, cls = "") => `<div class="bar ${cls}"><i style="width:${cl(v, 0, 100)}%"></i></div>`;

  /* ---------- التوجيه ---------- */
  function setChrome(on) {
    $("#top").classList.toggle("hid", !on); $("#tabs").classList.toggle("hid", !on);
  }
  function render() {
    const s = U.screen;
    if (s === "menu") menuScreen();
    else if (s === "wiz") wizScreen();
    else if (s === "game") gameScreen();
    else if (s === "final") finalScreen();
    else if (s === "list") listScreen();
    else if (s === "board") boardScreen();
    else if (s === "settings") settingsScreen();
  }
  function go(s, keepScroll) { U.screen = s; render(); if (!keepScroll) window.scrollTo(0, 0); }

  /* ---------- القائمة الرئيسية ---------- */
  async function menuScreen() {
    setChrome(false);
    const list = await Store.list();
    const last = list.find(x => x.status === "active");
    view().innerHTML = `<div class="hero"><img class="logo" src="assets/icons/icon.svg" alt="شعار التطبيق"><h1>تحدي الأسطورة</h1><p>ابنِ مسيرتك. اصنع تاريخك.</p></div>
<div class="menu">
  ${last ? `<button class="btn" data-act="open" data-id="${last.id}">متابعة: ${esc(last.name)} <span class="sub" style="color:#3a2e00">(${last.age} سنة · ${esc(last.club)})</span></button>` : ""}
  <button class="btn ${last ? "o" : ""}" data-act="newCareer">${LG.icon("gamepad","i")}مسيرة جديدة</button>
  <button class="btn o" data-act="list">${LG.icon("medal","i")}مسيراتي (${list.length})</button>
  <button class="btn o" data-act="board">${LG.icon("podium","i")}ترتيب الأساطير</button>
  <button class="btn o" data-act="settings">${LG.icon("gear","i")}الإعدادات والنسخ الاحتياطي</button>
  <button class="btn w hid" id="installBtn" data-act="install">${LG.icon("install","i")}تثبيت التطبيق على الهاتف</button>
</div>
<p class="note" style="text-align:center;margin-top:22px">يعمل بالكامل بدون إنترنت بعد أول تحميل · يحفظ تلقائياً على جهازك<br><span id="offStat"></span></p>`;
    if (G.__installEvt) $("#installBtn").classList.remove("hid");
    $("#offStat").textContent = navigator.onLine ? "" : "أنت الآن بدون اتصال — اللعبة تعمل بشكل طبيعي";
  }

  async function listScreen() {
    setChrome(false);
    const list = await Store.list();
    view().innerHTML = `<div class="row" style="margin-bottom:12px"><button class="btn o s" data-act="menu">${LG.icon("back","i")}رجوع</button><h2 class="sp" style="text-align:center">مسيراتي</h2></div>
${list.length ? list.map(m => `<div class="card"><div class="cl">${avSVG(m.av)}<div class="meta"><b>${esc(m.name)}</b><small>${LG.POSAR[m.pos]} · ${m.age} سنة · ${esc(m.club)} · ${m.status === "retired" ? "معتزل — " + esc(m.leg) : "مسيرة جارية"}</small>
<small>${N(m.goals)} هدف · ${m.seasons} موسم · ${money(m.cash)}</small></div></div>
<div class="btns h"><button class="btn s" data-act="open" data-id="${m.id}">${m.status === "retired" ? "عرض" : "متابعة"}</button>
<button class="btn o s" data-act="export" data-id="${m.id}">تصدير</button></div>
<div class="btns"><button class="btn r s" data-act="del" data-id="${m.id}" style="width:100%">حذف</button></div></div>`).join("") : `<p class="sub">لا توجد مسيرات محفوظة.</p>`}`;
  }

  async function boardScreen() {
    setChrome(false);
    const rows = await Store.board();
    view().innerHTML = `<div class="row" style="margin-bottom:12px"><button class="btn o s" data-act="menu">${LG.icon("back","i")}رجوع</button><h2 class="sp" style="text-align:center">ترتيب الأساطير</h2></div>
<p class="note">الترتيب محلي على هذا الجهاز فقط (لا يحتاج إنترنت).</p>
${rows.length ? rows.map((r, i) => `<div class="card cl"><b style="width:26px;color:var(--gold)">${i + 1}</b>${avSVG(r.av)}<div class="meta"><b>${esc(r.n)}</b><small>${esc(r.t)} · ${N(r.g)} هدف · ${r.bo} كرة ذهبية</small></div><b style="color:var(--gold)">${N(r.p)}</b></div>`).join("") : `<p class="sub">أكمل مسيرة لتظهر هنا.</p>`}`;
  }

  async function settingsScreen() {
    setChrome(false);
    const st = Store.settings(), list = await Store.list();
    view().innerHTML = `<div class="row" style="margin-bottom:12px"><button class="btn o s" data-act="menu">${LG.icon("back","i")}رجوع</button><h2 class="sp" style="text-align:center">الإعدادات</h2></div>
<div class="card"><h3>الصوت</h3><button class="opt ${LG.soundOn ? "on" : ""}" data-act="sound"><span class="ic">${LG.icon("sound")}</span><span><b>المؤثرات الصوتية</b><small>${LG.soundOn ? "مفعّلة" : "متوقفة"}</small></span></button></div>
<div class="card"><h3>النسخ الاحتياطي</h3><p class="note">التخزين الحالي: <b>${esc(Store.mode)}</b>. يتم الحفظ تلقائياً بعد كل موسم، مع نسخة سابقة احتياطية. يمكنك أيضاً تصدير مسيرة إلى ملف واستيراده لاحقاً.</p>
<label class="btn o" style="display:block;text-align:center;margin-top:8px">استيراد مسيرة من ملف<input type="file" accept=".json,application/json" data-act-change="import" hidden></label>
<button class="btn o" style="margin-top:8px" data-act="persist">طلب تخزين دائم (لمنع مسح المتصفح للبيانات)</button></div>
<div class="card"><h3>عن الأصول المحلية</h3><p class="note">شعارات الأندية والقمصان المعروضة هنا <b>رسومات بديلة</b> بألوان كل نادٍ (وليست شعارات رسمية). لاستبدال أي شعار بالشعار الرسمي (إن كنت تملك حق استخدامه) ضع ملفاً بنفس معرّف النادي داخل <bdi>assets/crests/</bdi> مثل <bdi>real.svg</bdi>، وأعد بناء الحزمة بالأمر <bdi>node tools/build.js</bdi>.</p></div>
<div class="card"><h3>معلومات</h3><p class="note">الإصدار <bdi>${G.APP_VERSION || ""}</bdi> · عدد الأندية ${LG.ROWS.length} · ${navigator.onLine ? "متصل" : "غير متصل"}</p></div>`;
  }

  /* ---------- معالج المسيرة الجديدة ---------- */
  function newWiz() { return { step: 1, name: "", av: 0, nat: "MA", pos: "FW", diff: "normal", cid: null, league: "", q: "", draft: null, focus: "train", life: "mid" }; }
  function wizScreen() {
    setChrome(false);
    const w = U.wiz, d = w.draft;
    const bar = `<div class="steps">${[1, 2, 3].map(i => `<i class="${i <= w.step ? "on" : ""}"></i>`).join("")}</div>`;
    const head = (t) => `<div class="row" style="margin-bottom:10px"><button class="btn o s" data-act="wizBack">${LG.icon("back","i")}رجوع</button><h2 class="sp" style="text-align:center">${t}</h2><span style="width:70px"></span></div>`;
    if (w.step === 1) {
      view().innerHTML = head("لاعبك") + bar + `<div class="card">
<label class="f" for="wname">اسم اللاعب</label><input id="wname" type="text" maxlength="22" value="${esc(w.name)}" placeholder="اكتب اسمك" autocomplete="off">
<label class="f">الشخصية</label><div class="avs">${AVS.map((_, i) => `<button type="button" class="${w.av === i ? "on" : ""}" data-act="wav" data-i="${i}" aria-label="أفاتار ${i + 1}">${avSVG(i)}</button>`).join("")}</div>
<label class="f" for="wnat">المنتخب الوطني</label><select id="wnat">${Object.entries(LG.NATS).sort((a, b) => a[1].ar.localeCompare(b[1].ar, "ar")).map(([k, n]) => `<option value="${k}" ${w.nat === k ? "selected" : ""}>${n.flag} ${n.ar}</option>`).join("")}</select>
<label class="f">المركز</label><div class="opts c2">${Object.keys(LG.POS).map(k => `<button type="button" class="opt ${w.pos === k ? "on" : ""}" data-act="wpos" data-k="${k}"><span class="ic">${LG.icon(LG.POSI[k])}</span><span><b>${LG.POS[k]}</b><small>${({ FW: "أهداف وحسم", W: "سرعة ومراوغة", MF: "صناعة ولعب", DF: "دفاع وقوة" })[k]}</small></span></button>`).join("")}</div>
<label class="f" for="wdiff">مستوى التحدي</label><select id="wdiff">${Object.entries(LG.DIFFS).map(([k, v]) => `<option value="${k}" ${w.diff === k ? "selected" : ""}>${v.ar}</option>`).join("")}</select></div>
<button class="btn" data-act="wnext">التالي: اختيار النادي</button>`;
      return;
    }
    if (w.step === 2) {
      const stars = Math.max(1, Math.min(5, Math.round((d.pot + d.scoutErr - 66) / 6.5)));
      view().innerHTML = head("اختر ناديك الأول") + bar + `<div class="card"><div class="cl">${avSVG(w.av, "av l")}<div class="meta"><b style="font-size:18px">${esc(d.name)}</b><small>${posName(d.pos)} · 17 سنة · ${natOf(d).flag} ${natOf(d).ar}</small>
<div style="margin-top:4px">التقييم الحالي <b style="color:var(--gold)">${ovrOf(d)}</b> · تقدير الكشافين للموهبة <span class="stars">${"★".repeat(stars)}${"☆".repeat(5 - stars)}</span></div></div></div>
<p class="note" style="margin-top:8px">النادي القوي يعني تحدياً أكبر للمشاركة، والنادي الأضعف يمنحك دقائق أكثر لكن فرصاً أقل للألقاب.</p></div>
<div class="filters"><input type="search" id="wq" placeholder="ابحث عن نادٍ" value="${esc(w.q)}" aria-label="بحث"><select id="wlg" aria-label="الدوري"><option value="">كل الدوريات</option>${Object.entries(LG.LEAGUES).map(([k, l]) => `<option value="${k}" ${w.league === k ? "selected" : ""}>${l.flag} ${l.league}</option>`).join("")}</select></div>
<div id="clubList"></div><div class="stick"><button class="btn" data-act="wnext" id="wgo" ${w.cid ? "" : "disabled"}>التالي: عقلية المسيرة</button></div>`;
      fillClubs();
      return;
    }
    const K = CL[w.cid];
    view().innerHTML = head("عقلية المسيرة") + bar + `<div class="card cl">${crestImg(K.id, "l")}<div class="meta"><b>${esc(K.ar)}</b><small>${K.flag} ${esc(K.league)} · ${LG.TIER_AR[K.tier]}</small><small>دورك المتوقع: <span class="chip ${ROLE_CLR[LG.role(ovrOf(d), K.s0)[0]] || ""}">${LG.role(ovrOf(d), K.s0)[0]}</span></small></div></div>
<div class="card"><h3>العقلية (يمكن تغييرها كل موسم)</h3><div class="opts">${LG.FOC.map(f => `<button class="opt ${w.focus === f[3] ? "on" : ""}" data-act="wfocus" data-k="${f[3]}"><span class="ic">${LG.icon(LG.FOCI[f[3]])}</span><span><b>${f[0]}</b><small>${f[1]}</small></span></button>`).join("")}</div></div>
<div class="card"><h3>أسلوب الحياة</h3><div class="opts">${LG.LIFESTYLE.map(f => `<button class="opt ${w.life === f[2] ? "on" : ""}" data-act="wlife" data-k="${f[2]}"><span><b>${f[0]}</b><small>${f[1]}</small></span></button>`).join("")}</div></div>
<button class="btn g" data-act="wstart">ابدأ المسيرة</button>`;
  }
  function fillClubs() {
    const w = U.wiz, el = $("#clubList"); if (!el) return;
    const q = w.q.trim().toLowerCase();
    const rows = LG.ROWS.filter(k => (!w.league || k.cc === w.league) && (!q || k.ar.includes(q) || k.en.toLowerCase().includes(q)))
      .sort((a, b) => b.s0 - a.s0);
    const o = ovrOf(w.draft);
    el.innerHTML = rows.map(k => {
      const r = LG.role(o, k.s0)[0];
      return `<button class="club ${w.cid === k.id ? "on" : ""}" data-act="wclub" data-id="${k.id}">${crestImg(k.id)}<div class="meta"><b>${esc(k.ar)}</b><small>${k.flag} ${esc(k.league)} · ${LG.TIER_AR[k.tier]}</small><small>الدور المتوقع: <span class="chip ${ROLE_CLR[r] || ""}">${r}</span></small></div><div class="pw"><b>${k.s0}</b><small>القوة</small></div></button>`;
    }).join("") || `<p class="sub">لا توجد نتائج.</p>`;
  }

  /* ---------- شاشة اللعبة ---------- */
  function header(c) {
    const K = CL[c.cid], t = LG.totals(c);
    $("#top").innerHTML = `<div class="hd">${avSVG(c.av)}<div class="who"><b>${esc(c.name)}</b><small>${posName(c.pos)} · ${c.age} سنة · ${sl(c.year)}</small></div>
<div class="cash"><span>الرصيد</span><b>${money(c.fin.cash)}</b></div><div class="ovr">${ovrOf(c)}<small>OVR</small></div></div>`;
    const tabs = [["home", "ball", "الموسم"], ["player", "user", "اللاعب"], ["stats", "chart", "الأرقام"], ["fin", "wallet", "المال"], ["hist", "trophy", "السجل"]];
    $("#tabs").innerHTML = tabs.map(t => `<button class="${U.tab === t[0] ? "on" : ""}" data-act="tab" data-t="${t[0]}"><i>${LG.icon(t[1])}</i>${t[2]}</button>`).join("");
  }
  function gameScreen() {
    const c = U.c; if (!c) return go("menu");
    if (c.status === "retired" && !U.review) return go("final");
    setChrome(true); header(c);
    const T = { home: homeTab, player: playerTab, stats: statsTab, fin: finTab, hist: histTab }[U.tab];
    view().innerHTML = T(c);
  }

  function clubBanner(c) {
    const K = CL[c.cid], ct = c.contract, W = c.world, [ro] = LG.role(LG.ovrF(c), W.s[K.id]);
    return `<div class="card"><div class="cl">${crestImg(K.id, "l")}<div class="meta"><b style="font-size:18px">${esc(K.ar)}</b><small>${K.flag} ${esc(K.league)} · ${LG.TIER_AR[K.tier]}${c.loanFrom ? ' · <span class="chip gold">إعارة</span>' : ""}</small>
<div style="margin-top:4px"><span class="chip ${ROLE_CLR[ro] || ""}">${ro}</span> <span class="chip">قوة الفريق ${Math.round(W.s[K.id])}</span></div></div></div>
${ct ? `<div class="grid3" style="margin-top:12px"><div class="tile"><b>${Math.max(1, ct.left)}</b><small>سنوات متبقية</small></div><div class="tile"><b>${money(ct.wage)}</b><small>راتب سنوي</small></div><div class="tile"><b>${money(ct.wage / 52)}</b><small>راتب أسبوعي</small></div></div>` : ""}</div>`;
  }

  function homeTab(c) {
    if (c.phase === "pre") return preSeason(c);
    if (c.phase === "report") return reportView(c);
    if (c.phase === "market") return marketView(c);
    return `<div class="card"><p>انتهت هذه المسيرة.</p></div><button class="btn" data-act="toFinal">العودة إلى الخاتمة</button>`;
  }

  function preSeason(c) {
    const K = CL[c.cid], inj = c.inj.wk;
    return `${clubBanner(c)}
<div class="card"><h3>موسم ${sl(c.year)} <small>عمر ${c.age}</small></h3>
${inj ? `<div class="msg no">${LG.icon("cross","i")}ما زلت تتعافى من إصابة سابقة: يتبقى نحو ${inj} أسبوعاً من الغياب في هذا الموسم.</div>` : ""}
<label class="f">عقلية الموسم</label>
<div class="opts c2">${LG.FOC.map(f => `<button class="opt ${c.focus === f[3] ? "on" : ""}" data-act="focus" data-k="${f[3]}" style="padding:8px 10px"><span class="ic sm">${LG.icon(LG.FOCI[f[3]])}</span><span><b style="font-size:13.5px">${f[0]}</b></span></button>`).join("")}</div>
<p class="note" style="margin-top:6px">${LG.FOC.find(f => f[3] === c.focus)[1]}</p>
<label class="f">أسلوب الحياة</label>
<div class="opts" style="grid-template-columns:repeat(3,1fr)">${LG.LIFESTYLE.map(f => `<button class="opt ${c.life === f[2] ? "on" : ""}" data-act="life" data-k="${f[2]}" style="padding:8px;justify-content:center"><b style="font-size:13.5px">${f[0]}</b></button>`).join("")}</div></div>
<div class="btns"><button class="btn" data-act="play">ابدأ الموسم ${LG.icon("play","i")}</button><button class="btn o" data-act="quick">محاكاة سريعة حتى القرار التالي ${LG.icon("fwd","i")}</button></div>`;
  }

  function reportView(c) {
    const r = c.report, K = CL[r.cid], L = LG.LEAGUES[K.cc];
    const showCs = c.pos === "DF" || c.pos === "MF";
    return `<div class="card"><h3>نتيجة موسم ${sl(r.yr)} <small>${K.ar}</small></h3>
<div class="res"><div class="t"><b>${L.league}</b><small>المركز ${r.rank} من ${r.n}${r.rank === 1 ? " — بطل الدوري" : ""}</small></div>${crestImg(K.id, "s")}</div>
<div class="res"><div class="t"><b>${r.cup.name}</b><small>${r.cup.stage}</small></div>${r.cup.won ? '<span class="chip gold">' + T + '</span>' : ""}</div>
${r.cont ? `<div class="res"><div class="t"><b>${r.cont.name}</b><small>${r.cont.stage}</small></div>${r.cont.won ? '<span class="chip gold">' + T + '</span>' : ""}</div>` : `<div class="res"><div class="t"><b>البطولات القارية</b><small>لم يتأهل ناديك هذا الموسم</small></div></div>`}
${r.nt.called ? `<div class="res"><div class="t"><b>${natOf(c).flag} المنتخب الوطني</b><small>${r.tour ? r.tour.map(t => t.name + ": " + t.stage).join(" · ") : "مباريات التصفيات والودية"}</small></div></div>` : ""}</div>
<div class="grid3" style="margin-bottom:12px"><div class="tile"><b>${r.ap}</b><small>مباراة</small></div><div class="tile"><b>${r.g}</b><small>هدف</small></div><div class="tile"><b>${r.a}</b><small>تمريرة حاسمة</small></div>
<div class="tile"><b>${r.pf.toFixed(1)}</b><small>متوسط التقييم</small></div><div class="tile"><b>${r.motm}</b><small>رجل المباراة</small></div><div class="tile"><b>${showCs ? r.cs : r.wk}</b><small>${showCs ? "شباك نظيفة" : "أسابيع غياب"}</small></div></div>
<div class="card"><h3>التفصيل <small>العمر ${r.age} · التقييم <bdi>${r.ovrS}→${r.ovr}</bdi></small></h3><div class="scroll"><table class="t"><tr><th>المسابقة</th><th>مباريات</th><th>أهداف</th><th>صناعة</th></tr>
${[["lg", "الدوري"], ["cup", "الكأس"], ["ct", "القارية"], ["nt", "المنتخب"]].map(([k, n]) => `<tr><td>${n}</td><td>${r.st[k].ap}</td><td>${r.st[k].g}</td><td>${r.st[k].a}</td></tr>`).join("")}</table></div></div>
${r.aw.length || r.tr.length ? `<div class="card"><h3>الألقاب والجوائز</h3><div class="chips">${r.tr.map(t => `<span class="chip gold">${T} ${esc(t)}</span>`).join("")}${r.aw.map(t => `<span class="chip green">🏅 ${esc(t)}</span>`).join("")}</div></div>` : ""}
<div class="card"><h3>أحداث الموسم</h3>${r.ev.length ? r.ev.map(e => `<div class="ev ${e.k}">${esc(e.t)}</div>`).join("") : `<p class="sub">موسم هادئ بلا أحداث تُذكر.</p>`}</div>
<div class="card"><h3>المال هذا الموسم</h3><div class="grid3"><div class="tile"><b>${money(r.earn.wage + r.earn.bonus)}</b><small>راتب ومكافآت</small></div><div class="tile"><b>${money(r.earn.spon)}</b><small>رعاية</small></div><div class="tile"><b>${money(r.earn.net)}</b><small>الصافي</small></div></div>
<p class="note" style="margin-top:8px">الضرائب <b>${money(r.earn.tax)}</b> · الوكيل <b>${money(r.earn.agent)}</b> · المصاريف <b>${money(r.earn.exp)}</b></p></div>
<button class="btn" data-act="toMarket">متابعة إلى القرارات والانتقالات</button>`;
  }

  /* ---------- سوق الانتقالات والعقود ---------- */
  function offerKv(o) {
    const X = CL[o.cid], c = U.c, foreign = X.cc !== CL[c.loanFrom ? c.loanFrom.cid : c.cid].cc;
    return `<div class="kv"><div><span>المدة</span><b>${o.years} ${o.years === 1 ? "سنة" : "سنوات"}</b></div><div><span>الراتب السنوي</span><b>${money(o.wage)}</b></div>
<div><span>أسبوعي</span><b>${money(o.wage / 52)}</b></div><div><span>شهري</span><b>${money(o.wage / 12)}</b></div>
<div><span>مكافأة التوقيع</span><b>${money(o.sign)}</b></div><div><span>رسوم الانتقال</span><b>${o.fee ? money(o.fee) : "حر / لا توجد"}</b></div>
<div><span>مكافأة الهدف</span><b>${money(o.bGoal)}</b></div><div><span>مكافأة اللقب</span><b>${money(o.bTitle)}</b></div></div>`;
  }
  function offerCard(o, i) {
    const X = CL[o.cid], c = U.c, M = c.market, cur = CL[c.cid], blk = o.status !== "open";
    const kind = { renew: "تجديد العقد", move: M.expired ? "لاعب حر" : "عرض انتقال", loan: "إعارة" }[o.kind];
    const interest = Math.max(1, Math.round(o.desire * 5));
    return `<div class="offer ${blk ? "blk" : ""} ${U.cmp.includes(o.id) ? "sel" : ""}"><div class="cl">${crestImg(X.id)}<div class="meta"><b>${esc(X.ar)}</b><small>${X.flag} ${esc(X.league)} · ${LG.TIER_AR[X.tier]}${X.cc !== cur.cc ? " · تأقلم أصعب" : ""}</small></div>
<div style="text-align:end"><span class="chip ${o.kind === "renew" ? "green" : o.kind === "loan" ? "" : "gold"}">${kind}</span><div class="stars" style="font-size:12px">${"★".repeat(interest)}${"☆".repeat(5 - interest)}</div></div></div>
<div class="chips" style="margin-top:8px"><span class="chip ${ROLE_CLR[o.role] || ""}">دور: ${o.role}</span><span class="chip">قوة ${Math.round(c.world.s[X.id])}</span></div>
${offerKv(o)}${o.note ? `<div class="msg no">${esc(o.note)}</div>` : ""}
<div class="btns h">${blk ? `<button class="btn o s" disabled>غير متاح</button>` : `<button class="btn s" data-act="neg" data-id="${o.id}">تفاوض</button><button class="btn g s" data-act="sign" data-id="${o.id}">توقيع</button>`}
</div><label class="note" style="display:flex;gap:6px;margin-top:8px;align-items:center"><input type="checkbox" data-act-change="cmp" data-id="${o.id}" ${U.cmp.includes(o.id) ? "checked" : ""}> أضف للمقارنة</label></div>`;
  }
  function marketView(c) {
    const M = c.market;
    if (M.forced) return `<div class="card"><h3>نهاية الطريق</h3><p>مستواك البدني لم يعد يسمح بالاستمرار في اللعب الاحترافي. حان وقت إعلان الاعتزال.</p></div><button class="btn r" data-act="retire">إعلان الاعتزال</button>`;
    const open = M.offers.some(o => o.status === "open");
    return `${clubBanner(c)}
<div class="card"><h3>${M.expired ? "عقدك انتهى — اختر مستقبلك" : M.onLoan ? "نهاية الإعارة" : "نافذة الانتقالات"} <small>${M.expired ? "" : "العقد يتبقى له " + M.left + " سنوات"}</small></h3>
<p class="note">${M.expired ? "يمكنك التجديد أو الانتقال إلى نادٍ آخر. رفض كل العروض سيعيد فتح السوق بعروض أقل (حتى مرتين)." : "العروض أدناه اختيارية. رسوم الانتقال تُدفع بين الأندية ولا تدخل جيبك، أما مكافأة التوقيع فهي لك."}</p></div>
${M.offers.length ? M.offers.map(offerCard).join("") : `<div class="card"><p class="sub">لا توجد عروض حالياً.</p></div>`}
${U.cmp.length >= 2 ? `<button class="btn o" data-act="compare">مقارنة العروض المحددة (${U.cmp.length})</button>` : ""}
${M.deals.length ? `<div class="card" style="margin-top:12px"><h3>عروض الرعاية</h3>${M.deals.map(d => `<div class="res"><div class="t"><b>${esc(d.name)}</b><small>${esc(d.cat)} · ${d.years} سنوات · ${money(d.val)} سنوياً</small></div><button class="btn g s" data-act="deal" data-id="${d.id}">قبول</button></div>`).join("")}</div>` : ""}
<div class="btns" style="margin-top:12px">
${M.expired ? `<button class="btn o" data-act="declineAll" ${open ? "" : "disabled"}>رفض كل العروض</button>` : `<button class="btn" data-act="stay">البقاء مع ${esc(CL[c.cid].ar)} والمتابعة ${LG.icon("play","i")}</button>`}
${!M.expired && !M.requested && !c.loanFrom ? `<button class="btn o" data-act="request">طلب الانتقال من النادي</button>` : ""}
${M.canRetire ? `<button class="btn r" data-act="retire">إعلان الاعتزال</button>` : ""}</div>`;
  }

  /* ---------- تبويب اللاعب ---------- */
  function playerTab(c) {
    const o = LG.ovrF(c), A = LG.ATTRS, K = CL[c.cid];
    const stars = Math.max(1, Math.min(5, Math.round((c.pot + c.scoutErr - 66) / 6.5)));
    const st = (n, v, cls = "") => `<div class="attr"><span>${n}</span>${meter(v, cls)}<b>${Math.round(v)}</b></div>`;
    const hist = [c.log.length ? c.log[0].ovrS : ovrOf(c), ...c.log.map(l => l.ovr)];
    return `<div class="card"><div class="cl">${avSVG(c.av, "av l")}<div class="meta"><b style="font-size:19px">${esc(c.name)}</b><small>${posName(c.pos)} · ${natOf(c).flag} ${natOf(c).ar} · ${c.age} سنة</small>
<div class="chips" style="margin-top:6px"><span class="chip gold">OVR ${ovrOf(c)}</span><span class="chip">القيمة ${money(LG.value(c))}</span>${c.cap ? `<span class="chip green">${LG.icon("crown","i")}قائد</span>` : ""}</div></div></div>
<p class="note" style="margin-top:8px">تقدير الكشافين لسقف الموهبة: <span class="stars">${"★".repeat(stars)}${"☆".repeat(5 - stars)}</span> (تقدير غير مؤكد)</p></div>
<div class="card"><h3>السمات</h3>${A.map(k => st(LG.ATTR_AR[k], c.attrs[k], k === "sho" && c.pos === "FW" ? "gold" : "")).join("")}</div>
<div class="card"><h3>الحالة</h3>${st("المعنويات", c.morale)}${st("الثقة", c.conf)}${st("الضغط", c.pressure, "red")}${st("الانسجام", c.chem)}${st("التكتيك", c.tact)}${st("الاحتراف", c.prof)}${st("اللياقة", c.fit)}${st("السمعة", c.rep, "gold")}
${c.inj.wk ? `<div class="msg no">${LG.icon("cross","i")}إصابة مستمرة: ${c.inj.wk} أسبوعاً متبقياً</div>` : `<div class="msg ok">${LG.icon("check","i")}لا توجد إصابات حالية</div>`}</div>
<div class="card"><h3>تطور التقييم</h3>${lineChart(hist, { label: "تطور التقييم" })}</div>`;
  }

  /* ---------- تبويب الأرقام ---------- */
  function statsTab(c) {
    const t = LG.totals(c), sb = LG.scorerBoard(c), R = c.rec;
    const rec = (k, n, f) => R[k] ? `<tr><td>${n}</td><td><b>${f ? f(R[k].v) : R[k].v}</b></td><td>${R[k].age} سنة</td></tr>` : "";
    return `<div class="grid3" style="margin-bottom:12px"><div class="tile"><b>${N(t.ap)}</b><small>مباراة</small></div><div class="tile"><b>${N(t.g)}</b><small>هدف</small></div><div class="tile"><b>${N(t.a)}</b><small>صناعة</small></div></div>
<div class="card"><h3>إجمالي المسيرة</h3><div class="scroll"><table class="t"><tr><th>المسابقة</th><th>مباريات</th><th>أهداف</th><th>صناعة</th></tr>
${[["lg", "الدوري"], ["cup", "الكؤوس المحلية"], ["ct", "القارية"], ["nt", "المنتخب"]].map(([k, n]) => `<tr><td>${n}</td><td>${N(t[k].ap)}</td><td>${N(t[k].g)}</td><td>${N(t[k].a)}</td></tr>`).join("")}
<tr><td><b>المجموع</b></td><td><b>${N(t.ap)}</b></td><td><b>${N(t.g)}</b></td><td><b>${N(t.a)}</b></td></tr></table></div></div>
<div class="card"><h3>الطريق إلى 900 هدف <small>${N(t.g)} / 900</small></h3>${meter(t.g / 9, "gold")}
<div class="ladder" style="margin-top:10px">${sb.marks.map(m => `<span class="${m.hit ? "hit" : ""}">${m.m}${m.hit ? " · " + m.hit.age + "س" : ""}</span>`).join("")}</div></div>
<div class="card"><h3>الأهداف في كل موسم</h3>${barChart(c.log.map(l => l.g), { label: "الأهداف بكل موسم" })}</div>
<div class="card"><h3>الأرقام القياسية الشخصية</h3><div class="scroll"><table class="t"><tr><th>الرقم</th><th>القيمة</th><th>العمر</th></tr>
${rec("goals", "أهداف في موسم")}${rec("assists", "تمريرات حاسمة في موسم")}${rec("contrib", "مساهمات تهديفية في موسم")}${rec("apps", "مباريات في موسم")}${rec("rating", "أفضل متوسط تقييم", v => v.toFixed(2))}${rec("lgGoals", "أهداف الدوري في موسم")}${rec("ctGoals", "أهداف قارية في موسم")}${rec("ntGoals", "أهداف المنتخب في سنة")}${rec("wage", "أعلى راتب سنوي", v => fm(v))}${rec("fee", "أغلى صفقة انتقال", v => fm(v))}
</table></div></div>
<div class="card"><h3>ترتيب الهدافين التاريخي في مسيرتك</h3><p class="sub">الأندية حسب أهدافك معها</p>${sb.clubs.map((b, i) => `<div class="res"><b style="width:22px;color:var(--gold)">${i + 1}</b>${crestImg(b.cid, "s")}<div class="t"><b>${esc(CL[b.cid].ar)}</b><small>${b.seasons} موسم · ${N(b.ap)} مباراة</small></div><b>${N(b.g)}</b></div>`).join("") || `<p class="sub">لا بيانات بعد.</p>`}
${sb.seasons.length ? `<p class="sub" style="margin-top:10px">أفضل المواسم</p><div class="chips">${sb.seasons.map(s => `<span class="chip gold">${s.g} هدف · عمر ${s.age}</span>`).join("")}</div>` : ""}</div>
<div class="card"><h3>كل المواسم</h3><div class="scroll"><table class="t"><tr><th>العمر</th><th>النادي</th><th>مب</th><th>أه</th><th>صن</th><th>تقييم</th></tr>
${c.log.slice().reverse().map(l => `<tr><td>${l.age}</td><td>${crestImg(l.cid, "s")}</td><td>${l.ap}</td><td><b>${l.g}</b></td><td>${l.a}</td><td>${l.pf.toFixed(1)}</td></tr>`).join("")}</table></div></div>`;
  }

  /* ---------- تبويب المال ---------- */
  function finTab(c) {
    const f = c.fin, S = f.sum, ct = c.contract, val = LG.value(c);
    const life = S.wage + S.bonus + S.sponsor + S.sign;
    return `<div class="card" style="text-align:center"><div class="sub">صافي الثروة الشخصية</div><div style="font-size:34px;font-weight:900;color:var(--gold)">${money(f.cash)}</div>
<div class="sub">إجمالي الأرباح خلال المسيرة (قبل الضرائب): <b>${money(life)}</b></div></div>
<div class="card"><h3>القيمة السوقية ≠ أموالك</h3><div class="grid2"><div class="tile"><b>${money(val)}</b><small>قيمتك السوقية (تقدير سعرك للأندية)</small></div><div class="tile"><b>${money(f.cash)}</b><small>أموالك الشخصية</small></div></div>
<p class="note" style="margin-top:8px">رسوم الانتقال تُدفع بين الأندية ولا تدخل ثروتك. دخلك: الراتب والمكافآت والرعاية بعد الضرائب والوكيل.</p></div>
${ct ? `<div class="card"><h3>عقدك الحالي <small>${esc(CL[c.cid].ar)}</small></h3><div class="grid3"><div class="tile"><b>${money(ct.wage / 52)}</b><small>أسبوعي</small></div><div class="tile"><b>${money(ct.wage / 12)}</b><small>شهري</small></div><div class="tile"><b>${money(ct.wage)}</b><small>سنوي</small></div></div>
<div class="kv" style="display:grid;gap:6px;margin-top:10px;font-size:13.5px"><div class="row"><span class="sub">مكافأة الهدف</span><span class="sp"></span><b>${money(ct.bGoal)}</b></div><div class="row"><span class="sub">مكافأة اللقب</span><span class="sp"></span><b>${money(ct.bTitle)}</b></div><div class="row"><span class="sub">مكافأة الأداء (تقييم 7.5+)</span><span class="sp"></span><b>${money(ct.bPerf)}</b></div><div class="row"><span class="sub">السنوات المتبقية</span><span class="sp"></span><b>${Math.max(1, ct.left)}</b></div></div></div>` : ""}
<div class="card"><h3>الدخل والمصروفات الإجمالية</h3><div class="scroll"><table class="t"><tr><th>البند</th><th>المبلغ</th></tr><tr><td>الرواتب</td><td>${money(S.wage)}</td></tr><tr><td>المكافآت</td><td>${money(S.bonus)}</td></tr><tr><td>مكافآت التوقيع</td><td>${money(S.sign)}</td></tr><tr><td>الرعاية والإعلانات</td><td>${money(S.sponsor)}</td></tr><tr><td>عوائد الاستثمار</td><td>${money(S.interest)}</td></tr>
<tr><td>الضرائب</td><td>−${money(S.tax)}</td></tr><tr><td>الوكيل</td><td>−${money(S.agent)}</td></tr><tr><td>المصاريف الشخصية</td><td>−${money(S.exp)}</td></tr></table></div></div>
<div class="card"><h3>عقود الرعاية <small>${c.deals.length}/4</small></h3>${c.deals.length ? c.deals.map(d => `<div class="res"><div class="t"><b>${esc(d.name)}</b><small>${esc(d.cat)} · ${d.left} سنوات متبقية</small></div><b>${money(d.val)}</b></div>`).join("") : `<p class="sub">لا توجد عقود. ترتفع العروض مع شهرتك (السمعة 25+).</p>`}</div>
<div class="card"><h3>نمو الثروة</h3>${lineChart(f.nw.map(x => x.v), { c: "#12b76a", label: "صافي الثروة" })}</div>
<div class="card"><h3>القيمة السوقية عبر المواسم</h3>${lineChart(c.log.map(l => l.val || 0), { label: "القيمة السوقية" })}</div>
<div class="card"><h3>سجل المعاملات</h3><div class="scroll"><table class="t"><tr><th>الوصف</th><th>المبلغ</th><th>عمر</th></tr>${f.tx.slice(-60).reverse().map(t => `<tr><td style="font-size:12.5px">${esc(t.desc)}</td><td style="color:${t.amt < 0 ? "var(--red)" : "#5ee3a3"}">${money(t.amt)}</td><td>${t.age}</td></tr>`).join("") || `<tr><td colspan="3">لا معاملات بعد</td></tr>`}</table></div></div>`;
  }

  /* ---------- تبويب السجل ---------- */
  function histTab(c) {
    const tr = c.tr, aw = c.aw;
    return `<div class="card"><h3>الألقاب</h3><div class="grid3"><div class="tile"><b>${tr.lg}</b><small>الدوري</small></div><div class="tile"><b>${tr.cup}</b><small>الكؤوس</small></div><div class="tile"><b>${tr.ct}</b><small>قارية</small></div>
<div class="tile"><b>${tr.af}</b><small>قارية منتخبات</small></div><div class="tile"><b>${tr.wc}</b><small>كأس العالم</small></div><div class="tile"><b>${c.caps}</b><small>مباريات دولية</small></div></div></div>
<div class="card"><h3>الجوائز</h3><div class="grid3"><div class="tile"><b>${aw.bo}</b><small>الكرة الذهبية</small></div><div class="tile"><b>${aw.gb}</b><small>الحذاء الذهبي</small></div><div class="tile"><b>${aw.poty}</b><small>أفضل لاعب</small></div><div class="tile"><b>${aw.yp}</b><small>أفضل شاب</small></div><div class="tile"><b>${aw.toty}</b><small>تشكيلة العام</small></div></div></div>
<div class="card"><h3>محطات الانتقال</h3>${c.xfers.slice().reverse().map(x => `<div class="res">${crestImg(x.to, "s")}<div class="t"><b>${esc(CL[x.to].ar)}</b><small>${({ start: "البداية", free: "انتقال حر", move: "انتقال", renew: "تجديد", loan: "إعارة" })[x.kind]} · عمر ${x.age}${x.from ? " · من " + esc(CL[x.from].ar) : ""}</small></div><b>${x.fee ? money(x.fee) : ""}</b></div>`).join("")}</div>
<div class="card"><h3>مسيرة موسماً بموسم</h3>${c.log.slice().reverse().map(l => `<details style="margin-bottom:8px"><summary style="cursor:pointer">${l.age} سنة · ${sl(l.yr)} · ${esc(CL[l.cid].ar)} — ${l.g} هدف ${l.titles ? T.repeat(Math.min(l.titles, 4)) : ""}</summary><div style="margin-top:6px">${l.ev.map(e => `<div class="ev ${e.k}">${esc(e.t)}</div>`).join("") || `<p class="sub">لا أحداث</p>`}</div></details>`).join("") || `<p class="sub">لم تلعب أي موسم بعد.</p>`}</div>
<div class="btns"><button class="btn o" data-act="menu">القائمة الرئيسية</button></div>`;
  }

  /* ---------- الخاتمة ---------- */
  async function finalScreen() {
    const c = U.c; if (!c) return go("menu");
    setChrome(false);
    const L = LG.legacy(c), t = LG.totals(c), sb = LG.scorerBoard(c);
    if (!c.boardDone) { c.boardDone = 1; try { c.rank = await Store.submitBoard(c); await Store.save(c); } catch (e) {} }
    view().innerHTML = `<div class="legend"><div class="sub">اكتملت المسيرة</div>${avSVG(c.av, "av l")}<h2>${L.t}</h2><div class="sub">${esc(c.name)} · نقاط الإرث <b style="color:var(--gold)">${N(L.p)}</b>${c.rank ? ` · ترتيبك ${c.rank.pos} من ${c.rank.n}` : ""}</div>
${L.g900 ? `<div class="chip gold" style="margin-top:10px">${LG.icon("ball","i")}نادي الـ900 هدف</div>` : ""}</div>
<div class="grid3" style="margin-bottom:12px"><div class="tile"><b>${N(t.g)}</b><small>هدف</small></div><div class="tile"><b>${N(t.a)}</b><small>صناعة</small></div><div class="tile"><b>${N(t.ap)}</b><small>مباراة</small></div>
<div class="tile"><b>${c.peak}</b><small>أعلى تقييم</small></div><div class="tile"><b>${c.aw.bo}</b><small>كرة ذهبية</small></div><div class="tile"><b>${c.caps}</b><small>مع المنتخب</small></div>
<div class="tile"><b>${t.titles}</b><small>ألقاب</small></div><div class="tile"><b>${money(c.pv)}</b><small>أعلى قيمة</small></div><div class="tile"><b>${money(c.fin.cash)}</b><small>صافي الثروة</small></div></div>
<div class="card"><h3>الطريق إلى 900</h3><div class="ladder">${sb.marks.map(m => `<span class="${m.hit ? "hit" : ""}">${m.m}${m.hit ? " · " + m.hit.age + "س" : ""}</span>`).join("")}</div></div>
<div class="card"><h3>الألقاب</h3><div class="chips"><span class="chip gold">${T} دوري ${c.tr.lg}</span><span class="chip gold">${T} كؤوس ${c.tr.cup}</span><span class="chip gold">${T} قارية ${c.tr.ct}</span><span class="chip gold">🌍 منتخب ${c.tr.af}</span><span class="chip gold">🌎 كأس العالم ${c.tr.wc}</span><span class="chip green">👟 ${c.aw.gb}</span><span class="chip green">⭐ ${c.aw.poty}</span></div></div>
<div class="card"><h3>بطاقة المسيرة</h3><p class="note">احفظ بطاقتك كصورة، أو سجّل فيديو قصيراً لها بالصوت والمؤثرات ${FAN ? "" : "(الكاميرا والميكروفون اختياريان)"}.</p>
<div id="studioOut"></div><div class="btns"><button class="btn" data-act="png">حفظ البطاقة كصورة</button>
<button class="btn g" data-act="video" data-cam="0">تسجيل فيديو بدون كاميرا</button>${FAN ? "" : `<button class="btn o" data-act="video" data-cam="1">تسجيل فيديو بالكاميرا والميكروفون (اختياري)</button>`}</div></div>
<div class="btns"><button class="btn o" data-act="viewHist">استعراض سجل المسيرة</button><button class="btn" data-act="newCareer">${LG.icon("gamepad","i")}مسيرة جديدة</button><button class="btn o" data-act="menu">القائمة الرئيسية</button></div>`;
  }

  /* ---------- الحفظ التلقائي ---------- */
  let saving = Promise.resolve();
  function save() {
    if (!U.c) return saving;
    const snap = U.c;
    saving = saving.then(() => Store.save(snap)).then(ok => { if (!ok) toast("تعذّر الحفظ — صدّر نسخة احتياطية"); }).catch(() => toast("تعذّر الحفظ"));
    return saving;
  }

  /* ---------- مفاوضة ---------- */
  function negModal() {
    const n = U.neg, c = U.c, o = c.market.offers.find(x => x.id === n.id), X = CL[o.cid];
    const t = n.t, v = LG.termValue({ ...o, ...t });
    modal(`<div class="cl">${crestImg(X.id, "l")}<div class="meta"><b style="font-size:18px">${esc(X.ar)}</b><small>${o.kind === "renew" ? "تجديد" : o.kind === "loan" ? "إعارة" : "انتقال"} · صبر النادي: ${"●".repeat(o.patience)}${"○".repeat(3 - o.patience)}</small></div></div>
<label class="f">الراتب السنوي</label><div class="stepper"><button data-act="nstep" data-f="wage" data-d="-1">−</button><b>${money(t.wage)}</b><button data-act="nstep" data-f="wage" data-d="1">+</button></div>
<p class="note" style="margin-top:-8px">أسبوعي ${money(t.wage / 52)} · شهري ${money(t.wage / 12)}</p>
${o.kind === "loan" ? "" : `<label class="f">مدة العقد (سنوات) — الحد الأقصى لعمرك ${LG.maxYears(c.age)}</label><div class="stepper"><button data-act="nstep" data-f="years" data-d="-1">−</button><b>${t.years}</b><button data-act="nstep" data-f="years" data-d="1">+</button></div>
<label class="f">مكافأة التوقيع</label><div class="stepper"><button data-act="nstep" data-f="sign" data-d="-1">−</button><b>${money(t.sign)}</b><button data-act="nstep" data-f="sign" data-d="1">+</button></div>
<label class="f">مكافأة الهدف الواحد</label><div class="stepper"><button data-act="nstep" data-f="bGoal" data-d="-1">−</button><b>${money(t.bGoal)}</b><button data-act="nstep" data-f="bGoal" data-d="1">+</button></div>
<label class="f">مكافأة اللقب</label><div class="stepper"><button data-act="nstep" data-f="bTitle" data-d="-1">−</button><b>${money(t.bTitle)}</b><button data-act="nstep" data-f="bTitle" data-d="1">+</button></div>`}
<p class="note">القيمة الإجمالية سنوياً (للمقارنة): <b>${money(v)}</b> · العرض الأصلي <b>${money(o.v0)}</b></p>
${n.msg ? `<div class="msg ${n.res === "accepted" ? "ok" : "no"}">${esc(n.msg)}</div>` : ""}
<div class="btns h"><button class="btn s" data-act="nsend">أرسل المقترح</button>${o.agreed ? `<button class="btn g s" data-act="nsign">توقيع الآن</button>` : `<button class="btn o s" data-act="nclose">إغلاق</button>`}</div>
${o.agreed ? `<div class="btns"><button class="btn o s" data-act="nclose" style="width:100%">إغلاق</button></div>` : ""}`);
  }

  /* ---------- الأحداث ---------- */
  function doSign(id) {
    const c = U.c, o = c.market.offers.find(x => x.id === id);
    const r = LG.signOffer(c, id);
    if (!r.ok) return toast(r.msg);
    c.market.signed = true;
    closeModal();
    toast(r.msg);
    LG.finishMarket(c);
    U.cmp = [];
    afterStep();
  }
  function afterStep() { save(); U.tab = "home"; go("game"); }

  // محاكاة سريعة: مواسم متتالية حتى ظهور قرار مهم
  function quickSim() {
    const c = U.c; let n = 0, why = "";
    while (c.status === "active" && n < 10) {
      if (c.phase === "pre") LG.playSeason(c);
      n++;
      const r = c.report;
      LG.openMarket(c);
      const M = c.market, cur = CL[c.cid];
      const better = M.offers.some(o => o.status === "open" && o.kind === "move" && !M.expired && c.world.s[o.cid] > c.world.s[cur.id] + 2);
      const big = r.ev.some(e => e.k === "trophy" && /الكرة الذهبية|كأس العالم|أبطال/.test(e.t)) || r.ev.some(e => e.k === "injury" && /الصليبي|خطيرة/.test(e.t));
      if (M.forced) why = "نهاية المسيرة";
      else if (M.expired) why = "انتهى عقدك";
      else if (better) why = "عرض من نادٍ أقوى";
      else if (M.canRetire && c.age >= 34) why = "قرار الاعتزال متاح";
      else if (big) why = "حدث كبير";
      else if (n >= 10) why = "حد المحاكاة (10 مواسم)";
      if (why) break;
      LG.finishMarket(c);                 // لا قرار مهم: ننتقل للموسم التالي
    }
    c.phase = "report"; c.market = null;   // نعرض تقرير آخر موسم أولاً ثم القرارات
    toast(`${n} ${n === 1 ? "موسم" : "مواسم"} — توقفت عند: ${why}`, 3200);
    afterStep();
  }

  const ACT = {
    menu() { U.c = null; U.review = false; go("menu"); },
    list() { go("list"); },
    board() { go("board"); },
    settings() { go("settings"); },
    viewHist() { U.tab = "hist"; U.review = true; go("game"); },
    toFinal() { U.review = false; go("final"); },
    async open(el) {
      try { U.c = await Store.load(el.dataset.id); U.tab = "home"; U.c.status === "retired" ? go("final") : go("game"); }
      catch (e) { toast(e.message); }
    },
    newCareer() { U.wiz = newWiz(); go("wiz"); },
    async del(el) { if (confirm("حذف هذه المسيرة نهائياً؟")) { await Store.remove(el.dataset.id); go("list"); } },
    async export(el) {
      try { const txt = await Store.exportJSON(el.dataset.id); download(new Blob([txt], { type: "application/json" }), "legend-career.json"); toast("تم تصدير الملف"); }
      catch (e) { toast(e.message); }
    },
    sound() { LG.soundOn = !LG.soundOn; Store.setSetting("sound", LG.soundOn); if (LG.soundOn) { sfxInit(null); sfx("click"); } go("settings", true); },
    async persist() { toast((await Store.persist()) ? "تم تفعيل التخزين الدائم" : "لم يمنح المتصفح التخزين الدائم"); },
    async install() { const e = G.__installEvt; if (e) { e.prompt(); await e.userChoice; G.__installEvt = null; $("#installBtn").classList.add("hid"); } },

    // المعالج
    wizBack() { const w = U.wiz; if (w.step === 1) return go("menu"); if (w.step === 2) w.cid = null; w.step--; go("wiz", true); },
    wav(el) { U.wiz.av = +el.dataset.i; wizKeep(); go("wiz", true); },
    wpos(el) { U.wiz.pos = el.dataset.k; wizKeep(); go("wiz", true); },
    wnext() {
      const w = U.wiz;
      if (w.step === 1) {
        wizKeep(); if (!w.name.trim()) return toast("اكتب اسم اللاعب أولاً");
        w.draft = LG.createCareer({ name: w.name.trim(), av: w.av, pos: w.pos, nat: w.nat, diff: w.diff, cid: w.cid || "raja" });
        w.step = 2; go("wiz");
      } else if (w.step === 2) { if (!w.cid) return toast("اختر نادياً"); w.step = 3; go("wiz"); }
    },
    wclub(el) {
      const w = U.wiz; w.cid = el.dataset.id; fillClubs(); $("#wgo").disabled = false;
      const d = w.draft; d.cid = w.cid; d.xfers = []; LG.signStart(d);
    },
    wfocus(el) { U.wiz.focus = el.dataset.k; go("wiz", true); },
    wlife(el) { U.wiz.life = el.dataset.k; go("wiz", true); },
    async wstart() {
      const w = U.wiz, c = w.draft; c.cid = w.cid; c.xfers = []; LG.signStart(c); c.focus = w.focus; c.life = w.life;
      c.pv = LG.value(c); U.c = c; U.tab = "home"; U.wiz = null;
      Store.persist(); await Store.save(c); sfx("swoosh"); go("game");
    },

    // اللعبة
    tab(el) { U.tab = el.dataset.t; gameScreen(); window.scrollTo(0, 0); },
    focus(el) { U.c.focus = el.dataset.k; save(); gameScreen(); },
    life(el) { U.c.life = el.dataset.k; save(); gameScreen(); },
    play() { LG.playSeason(U.c); sfx("impact"); if (U.c.report.ev.some(e => e.k === "trophy")) setTimeout(() => sfx("roar", 1.5), 300); save(); go("game"); },
    quick() { quickSim(); },
    toMarket() { LG.openMarket(U.c); sfx("riser"); save(); go("game"); },
    stay() { LG.finishMarket(U.c); U.cmp = []; afterStep(); },
    deal(el) { if (LG.acceptDeal(U.c, el.dataset.id)) { toast("تم توقيع عقد الرعاية"); sfx("cash"); gameScreen(); } else toast("لا يمكن قبول العرض (حد 4 عقود)"); },
    request() { const r = LG.requestTransfer(U.c); toast(r.msg, 3500); save(); gameScreen(); },
    declineAll() {
      const r = LG.declineAll(U.c);
      if (r.forced) { U.c.market.signed = true; toast(r.msg); LG.finishMarket(U.c); return afterStep(); }
      toast(r.msg || "تم", 3000); gameScreen();
    },
    neg(el) { const o = U.c.market.offers.find(x => x.id === el.dataset.id); U.neg = { id: o.id, t: { wage: o.wage, years: o.years, sign: o.sign, bGoal: o.bGoal, bTitle: o.bTitle }, msg: "" }; negModal(); },
    nstep(el) {
      const n = U.neg, o = U.c.market.offers.find(x => x.id === n.id), f = el.dataset.f, d = +el.dataset.d;
      if (f === "years") n.t.years = cl(n.t.years + d, 1, 5);
      else { const base = f === "wage" ? o.wage : f === "sign" ? Math.max(o.sign, o.wage * .1) : f === "bGoal" ? Math.max(o.bGoal, o.wage * .002) : Math.max(o.bTitle, o.wage * .01);
        n.t[f] = Math.max(0, Math.round((n.t[f] + d * base * (f === "wage" ? .05 : .1)) * 1000) / 1000); }
      n.msg = ""; negModal();
    },
    nsend() {
      const n = U.neg, r = LG.negotiate(U.c, n.id, n.t);
      n.msg = r.msg; n.res = r.res;
      if (r.res === "counter") n.t = { wage: r.counter.wage, years: r.counter.years, sign: r.counter.sign, bGoal: r.counter.bGoal, bTitle: r.counter.bTitle };
      if (r.res === "withdrawn") { closeModal(); toast(r.msg); return gameScreen(); }
      sfx(r.res === "accepted" ? "cash" : "click"); negModal(); gameScreen();
    },
    nsign() { doSign(U.neg.id); },
    nclose() { closeModal(); },
    sign(el) {
      const o = U.c.market.offers.find(x => x.id === el.dataset.id), X = CL[o.cid];
      modal(`<h3>تأكيد التوقيع</h3><p>${esc(X.ar)} — ${o.years} سنوات · ${money(o.wage)} سنوياً${o.sign ? " · مكافأة توقيع " + money(o.sign) : ""}${o.fee ? " · رسوم انتقال " + money(o.fee) + " (للنادي)" : ""}</p>
<div class="btns h"><button class="btn g" data-act="doSign" data-id="${o.id}">تأكيد</button><button class="btn o" data-act="nclose">إلغاء</button></div>`);
    },
    doSign(el) { doSign(el.dataset.id); },
    compare() {
      const M = U.c.market, os = U.cmp.map(id => M.offers.find(o => o.id === id)).filter(Boolean);
      const row = (n, f) => `<tr><td>${n}</td>${os.map(o => `<td>${f(o)}</td>`).join("")}</tr>`;
      modal(`<h3>مقارنة العروض</h3><div class="scroll"><table class="t"><tr><th></th>${os.map(o => `<th>${crestImg(o.cid, "s")}<br>${esc(CL[o.cid].ar)}</th>`).join("")}</tr>
${row("الدوري", o => esc(CL[o.cid].league))}${row("الدور", o => o.role)}${row("المدة", o => o.years + " سنوات")}${row("الراتب/سنة", o => money(o.wage))}${row("الراتب/أسبوع", o => money(o.wage / 52))}
${row("مكافأة التوقيع", o => money(o.sign))}${row("رسوم الانتقال", o => o.fee ? money(o.fee) : "—")}${row("إجمالي العقد", o => money(o.wage * o.years + o.sign))}${row("الضريبة التقريبية", o => Math.round(LG.taxRate(CL[o.cid].cc) * 100) + "%")}${row("قوة النادي", o => Math.round(U.c.world.s[o.cid]))}</table></div>
<div class="btns"><button class="btn o" data-act="nclose">إغلاق</button></div>`);
    },
    retire() {
      modal(`<h3>إعلان الاعتزال</h3><p>هل أنت متأكد؟ ستنتهي مسيرتك وتظهر بطاقتها النهائية.</p><div class="btns h"><button class="btn r" data-act="doRetire">اعتزال</button><button class="btn o" data-act="nclose">تراجع</button></div>`);
    },
    async doRetire() { closeModal(); LG.retire(U.c); await save(); go("final"); },

    // الاستوديو
    async png() { try { const b = await LG.Studio.png(U.c); download(b, "legend-card.png"); toast("تم حفظ البطاقة"); } catch (e) { toast("تعذّر إنشاء الصورة: " + e.message); } },
    async video(el) {
      const out = $("#studioOut"), cam = el.dataset.cam === "1";
      out.innerHTML = `<p class="msg">جارٍ التسجيل… (نحو 14 ثانية)</p>`;
      try {
        sfxInit(null);
        const r = await LG.Studio.video(U.c, { camera: cam && !FAN });
        const url = URL.createObjectURL(r.blob);
        out.innerHTML = `<video class="pv" controls playsinline src="${url}"></video><div class="btns"><a class="btn g" href="${url}" download="legend-card.${r.ext}">تحميل الفيديو</a></div>`;
      } catch (e) { out.innerHTML = `<div class="msg no">${esc(e.message || "تعذّر التسجيل")}${cam ? "<br>يمكنك تجربة التسجيل بدون كاميرا." : ""}</div>`; }
    }
  };
  const ACTC = {
    cmp(el) { const id = el.dataset.id, i = U.cmp.indexOf(id); if (i >= 0) U.cmp.splice(i, 1); else { if (U.cmp.length >= 3) { el.checked = false; return toast("حتى 3 عروض للمقارنة"); } U.cmp.push(id); } gameScreen(); },
    async import(el) {
      const f = el.files[0]; if (!f) return;
      try { const id = await Store.importJSON(await f.text()); toast("تم الاستيراد"); ACT.open({ dataset: { id } }); }
      catch (e) { toast(e.message, 3500); }
    }
  };
  function wizKeep() {
    const w = U.wiz; if (!w) return;
    const n = $("#wname"); if (n) w.name = n.value;
    const a = $("#wnat"); if (a) w.nat = a.value;
    const d = $("#wdiff"); if (d) w.diff = d.value;
  }
  function download(blob, name) {
    const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click();
    setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 4000);
  }

  document.addEventListener("click", e => {
    const el = e.target.closest("[data-act]");
    if (!el || el.tagName === "INPUT") return;
    const f = ACT[el.dataset.act]; if (!f) return;
    try { LG.soundOn && sfxInit(null); const r = f(el); if (r && r.catch) r.catch(err => { console.error(err); toast("حدث خطأ: " + err.message); }); }
    catch (err) { console.error(err); toast("حدث خطأ: " + err.message); }
  });
  document.addEventListener("change", e => {
    const el = e.target.closest("[data-act-change]"); if (el && ACTC[el.dataset.actChange]) ACTC[el.dataset.actChange](el);
    if (e.target.id === "wnat" || e.target.id === "wdiff") wizKeep();
    if (e.target.id === "wlg") { U.wiz.league = e.target.value; fillClubs(); }
  });
  document.addEventListener("input", e => {
    if (e.target.id === "wq") { U.wiz.q = e.target.value; fillClubs(); }
    if (e.target.id === "wname") U.wiz.name = e.target.value;
  });

  LG.UI = { U, go, render, toast, save, avSVG, crestImg, ACT };
})(typeof globalThis !== "undefined" ? globalThis : window);
