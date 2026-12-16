"use strict";
/* ==========================================================
   app.js — الإقلاع: التخزين، Service Worker، التثبيت، حالة الاتصال
   ========================================================== */
(function (G) {
  const LG = G.LG;
  G.APP_VERSION = "2.0.0";

  // تقاط أخطاء JavaScript غير المتوقعة لعرضها بدل الصمت
  G.addEventListener("error", e => { try { LG.UI.toast("خطأ غير متوقع: " + (e.message || "")); } catch (_) {} });
  G.addEventListener("unhandledrejection", e => { try { console.error(e.reason); } catch (_) {} });

  G.addEventListener("beforeinstallprompt", e => { e.preventDefault(); G.__installEvt = e; const b = document.getElementById("installBtn"); if (b) b.classList.remove("hid"); });
  G.addEventListener("appinstalled", () => { G.__installEvt = null; });
  G.addEventListener("online", () => document.body.classList.remove("offline"));
  G.addEventListener("offline", () => { LG.UI.toast("أنت الآن بدون اتصال — اللعبة تعمل بشكل طبيعي"); });

  // حفظ فوري عند إخفاء الصفحة
  document.addEventListener("visibilitychange", () => { if (document.visibilityState === "hidden") LG.UI.save(); });

  (async function boot() {
    await LG.Store.init();
    const st = LG.Store.settings();
    LG.soundOn = st.sound !== false;
    LG.UI.go("menu");
    if ("serviceWorker" in navigator && location.protocol !== "file:") {
      try { await navigator.serviceWorker.register("sw.js"); } catch (e) { console.warn("SW", e); }
    }
    document.documentElement.dataset.ready = "1";
  })();
})(typeof globalThis !== "undefined" ? globalThis : window);
