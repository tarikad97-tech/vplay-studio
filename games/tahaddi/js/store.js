"use strict";
/* ==========================================================
   store.js — حفظ المسيرات محلياً بأمان
   • IndexedDB هو المخزن الرئيسي (مسيرات متعددة، بيانات كبيرة)
   • كل حفظ يُبقي نسخة سابقة (backup) + جمعاً اختبارياً (checksum) للتحقق
   • نسخة احتياطية ثانية في localStorage إن توفّر
   • تصدير/استيراد ملف JSON يدوي
   ========================================================== */
(function (G) {
  const LG = G.LG;
  const DB = "tahaddi-al-ostora", VER = 1;
  let db = null, memory = {}, useIDB = false;

  // FNV-1a hash للتحقق من سلامة البيانات
  const sum = s => { let h = 0x811c9dc5; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return (h >>> 0).toString(16); };
  const ls = {
    get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } },
    set(k, v) { try { localStorage.setItem(k, v); return true; } catch (e) { return false; } },
    del(k) { try { localStorage.removeItem(k); } catch (e) {} }
  };

  const open = () => new Promise(res => {
    if (!G.indexedDB) return res(null);
    let rq;
    try { rq = indexedDB.open(DB, VER); } catch (e) { return res(null); }
    rq.onupgradeneeded = () => {
      const d = rq.result;
      ["careers", "backups", "board"].forEach(n => { if (!d.objectStoreNames.contains(n)) d.createObjectStore(n, { keyPath: "id" }); });
    };
    rq.onsuccess = () => res(rq.result);
    rq.onerror = rq.onblocked = () => res(null);
  });
  const req = r => new Promise((res, rej) => { r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });
  const tx = (stores, mode) => db.transaction(stores, mode);

  // بيانات تعريفية خفيفة للقائمة
  function metaOf(c) {
    const t = LG.totals(c), K = LG.CL[c.cid];
    return {
      id: c.id, name: c.name, av: c.av, pos: c.pos, nat: c.nat, age: c.age, cid: c.cid, ovr: LG.ovr(c), goals: t.g,
      seasons: c.log.length, status: c.status, cash: c.fin ? c.fin.cash : 0, updated: Date.now(), created: c.created,
      club: K ? K.ar : "", leg: c.status === "retired" ? LG.legacy(c).t : ""
    };
  }

  // ترقية البيانات القديمة عند تغيّر الإصدار
  function migrate(c) {
    if (!c.v) c.v = 1;
    c.deals = c.deals || []; c.xfers = c.xfers || []; c.rec = c.rec || {}; c.inj = c.inj || { wk: 0, kind: "" };
    c.tr = Object.assign({ lg: 0, cup: 0, ct: 0, af: 0, wc: 0 }, c.tr);
    c.aw = Object.assign({ bo: 0, gb: 0, poty: 0, yp: 0, toty: 0 }, c.aw);
    return c;
  }

  const Store = {
    ready: false,
    async init() {
      db = await open();
      useIDB = !!db;
      this.ready = true;
      return useIDB;
    },
    get mode() { return useIDB ? "IndexedDB" : "localStorage"; },

    async save(c) {
      const meta = metaOf(c), data = JSON.stringify(c), rec = { id: c.id, meta, data, sum: sum(data), t: Date.now() };
      let ok = false;
      if (useIDB) {
        try {
          const t = tx(["careers", "backups"], "readwrite");
          const cur = await req(t.objectStore("careers").get(c.id));
          if (cur) t.objectStore("backups").put(cur);                 // النسخة السابقة تصبح احتياطية
          t.objectStore("careers").put(rec);
          await new Promise((res, rej) => { t.oncomplete = res; t.onerror = t.onabort = () => rej(t.error); });
          ok = true;
        } catch (e) { ok = false; }
      }
      // نسخة localStorage (إن كان الحجم مقبولاً) كخط دفاع إضافي
      if (data.length < 1.8e6) {
        const prev = ls.get("lg.c." + c.id);
        if (prev) ls.set("lg.p." + c.id, prev);
        ls.set("lg.c." + c.id, JSON.stringify(rec)) && (ok = true);
      } else if (!ok) memory[c.id] = rec;
      // الفهرس
      const idx = this.idxLocal(); idx[c.id] = meta; ls.set("lg.idx", JSON.stringify(idx));
      return ok || !!memory[c.id];
    },
    idxLocal() { try { return JSON.parse(ls.get("lg.idx")) || {}; } catch (e) { return {}; } },

    async list() {
      const m = {};
      Object.assign(m, this.idxLocal());
      if (useIDB) {
        try {
          const all = await req(tx(["careers"], "readonly").objectStore("careers").getAll());
          all.forEach(r => { m[r.id] = r.meta; });
        } catch (e) {}
      }
      return Object.values(m).sort((a, b) => b.updated - a.updated);
    },

    // قراءة مع التحقق: الرئيسية ثم الاحتياطية ثم localStorage
    async load(id) {
      const tries = [];
      if (useIDB) {
        try { tries.push(await req(tx(["careers"], "readonly").objectStore("careers").get(id))); } catch (e) {}
        try { tries.push(await req(tx(["backups"], "readonly").objectStore("backups").get(id))); } catch (e) {}
      }
      [ls.get("lg.c." + id), ls.get("lg.p." + id)].forEach(s => { try { s && tries.push(JSON.parse(s)); } catch (e) {} });
      if (memory[id]) tries.push(memory[id]);
      let bestTime = -1, best = null;
      for (const r of tries) {
        if (!r || !r.data || sum(r.data) !== r.sum) continue;           // تالف
        if (r.t > bestTime) { bestTime = r.t; best = r; }
      }
      if (!best) throw new Error("تعذّر استرجاع المسيرة (بيانات تالفة أو مفقودة)");
      return migrate(JSON.parse(best.data));
    },

    async remove(id) {
      if (useIDB) { try { const t = tx(["careers", "backups"], "readwrite"); t.objectStore("careers").delete(id); t.objectStore("backups").delete(id); } catch (e) {} }
      ls.del("lg.c." + id); ls.del("lg.p." + id);
      const idx = this.idxLocal(); delete idx[id]; ls.set("lg.idx", JSON.stringify(idx));
      delete memory[id];
    },

    // تصدير كملف JSON (نسخة احتياطية يدوية)
    async exportJSON(id) {
      const c = await this.load(id), data = JSON.stringify(c);
      return JSON.stringify({ app: "tahaddi-al-ostora", v: 1, sum: sum(data), data });
    },
    async importJSON(text) {
      let o;
      try { o = JSON.parse(text); } catch (e) { throw new Error("الملف ليس بصيغة صحيحة"); }
      if (o.app !== "tahaddi-al-ostora" || !o.data || sum(o.data) !== o.sum) throw new Error("الملف تالف أو ليس نسخة من التطبيق");
      const c = migrate(JSON.parse(o.data));
      if (!c.id || !c.log) throw new Error("بنية المسيرة غير صالحة");
      c.id = LG.uid();                                              // معرّف جديد حتى لا نكتب فوق مسيرة موجودة
      await this.save(c);
      return c.id;
    },

    // ترتيب محلي للمسيرات المنتهية (على هذا الجهاز فقط)
    async board() {
      let rows = [];
      if (useIDB) { try { rows = await req(tx(["board"], "readonly").objectStore("board").getAll()); } catch (e) {} }
      else { try { rows = JSON.parse(ls.get("lg.board")) || []; } catch (e) {} }
      return rows.sort((a, b) => b.p - a.p).slice(0, 50);
    },
    async submitBoard(c) {
      const L = LG.legacy(c), t = LG.totals(c);
      const row = { id: c.id, n: c.name, av: c.av, pos: c.pos, p: L.p, t: L.t, g: t.g, a: t.a, bo: c.aw.bo, cash: c.fin.cash, ts: Date.now() };
      if (useIDB) { try { tx(["board"], "readwrite").objectStore("board").put(row); } catch (e) {} }
      else { const r = (await this.board()).filter(x => x.id !== row.id); r.push(row); ls.set("lg.board", JSON.stringify(r)); }
      const all = await this.board();
      return { pos: all.findIndex(x => x.id === c.id) + 1, n: all.length };
    },

    // طلب تخزين دائم كي لا يمسح المتصفح البيانات
    async persist() { try { return navigator.storage && navigator.storage.persist ? await navigator.storage.persist() : false; } catch (e) { return false; } },

    settings() { try { return JSON.parse(ls.get("lg.set")) || {}; } catch (e) { return {}; } },
    setSetting(k, v) { const s = this.settings(); s[k] = v; ls.set("lg.set", JSON.stringify(s)); },
    sum, migrate
  };
  LG.Store = Store;
})(typeof globalThis !== "undefined" ? globalThis : window);
