/* VPLAY — أدوات مشتركة لبطاقات الألعاب وصفحة التفاصيل */
(function () {
  "use strict";

  function esc(value) {
    return String(value == null ? "" : value)
      .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;").replace(/'/g, "&#39;");
  }

  function formatNumber(n) {
    return Number(n).toLocaleString("en-US");
  }

  /* إحصاءات حقيقية من خادم الموقع: عدد التحميلات + متوسط التقييم.
     إن لم يتوفر الخادم (مثلاً عند فتح الملفات محلياً) يعيد null فلا يُعرض شيء. */
  var statsPromise = null;

  function loadStats() {
    if (!statsPromise) {
      statsPromise = fetch("/api/stats", { cache: "no-store" })
        .then(function (r) { return r.ok ? r.json() : null; })
        .catch(function () { return null; });
    }
    return statsPromise;
  }

  function getStats(game) {
    return loadStats().then(function (all) { return all && all[game.id] ? all[game.id] : null; });
  }

  function sendRating(game, stars) {
    return fetch("/api/rate", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ id: game.id, stars: stars })
    }).then(function (r) { return r.ok ? r.json() : null; }).catch(function () { return null; });
  }

  var icons = {
    download: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3v12m0 0l-5-5m5 5l5-5M5 21h14"/></svg>',
    book: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2 5.5A2.5 2.5 0 0 1 4.5 3H11v16H4.5A2.5 2.5 0 0 0 2 21.5zM22 5.5A2.5 2.5 0 0 0 19.5 3H13v16h6.5a2.5 2.5 0 0 1 2.5 2.5z"/></svg>',
    star: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.5l2.9 6.1 6.6.8-4.9 4.6 1.3 6.6L12 17.3 6.1 20.6l1.3-6.6L2.5 9.4l6.6-.8z"/></svg>',
    play: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 4.5l12 7.5-12 7.5z"/></svg>',
    check: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>'
  };

  window.VPLAY = { esc: esc, formatNumber: formatNumber, getStats: getStats, sendRating: sendRating, icons: icons };
})();
