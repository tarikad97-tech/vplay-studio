/* VPLAY — أدوات مشتركة لبطاقات الألعاب وصفحة التفاصيل */
(function () {
  "use strict";

  var cache = {};

  function esc(value) {
    return String(value == null ? "" : value)
      .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;").replace(/'/g, "&#39;");
  }

  function formatNumber(n) {
    return Number(n).toLocaleString("en-US");
  }

  /* عدد التحميلات الحقيقي من GitHub (واجهة عامة بلا مفاتيح).
     يعيد رقماً أكبر من صفر، أو null إن لم يتوفر لأي سبب فلا يُعرض شيء. */
  function getDownloadCount(game) {
    var s = game && game.githubStats;
    if (!s || !s.repo || !s.tag || !s.asset) return Promise.resolve(null);
    var key = s.repo + "@" + s.tag;
    if (!cache[key]) {
      cache[key] = fetch("https://api.github.com/repos/" + s.repo + "/releases/tags/" + encodeURIComponent(s.tag))
        .then(function (r) { return r.ok ? r.json() : null; })
        .catch(function () { return null; });
    }
    return cache[key].then(function (release) {
      if (!release || !Array.isArray(release.assets)) return null;
      var asset = release.assets.filter(function (a) { return a.name === s.asset; })[0];
      return asset && typeof asset.download_count === "number" && asset.download_count > 0
        ? asset.download_count : null;
    });
  }

  var icons = {
    download: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3v12m0 0l-5-5m5 5l5-5M5 21h14"/></svg>',
    book: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2 5.5A2.5 2.5 0 0 1 4.5 3H11v16H4.5A2.5 2.5 0 0 0 2 21.5zM22 5.5A2.5 2.5 0 0 0 19.5 3H13v16h6.5a2.5 2.5 0 0 1 2.5 2.5z"/></svg>',
    star: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.5l2.9 6.1 6.6.8-4.9 4.6 1.3 6.6L12 17.3 6.1 20.6l1.3-6.6L2.5 9.4l6.6-.8z"/></svg>',
    check: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>'
  };

  window.VPLAY = { esc: esc, formatNumber: formatNumber, getDownloadCount: getDownloadCount, icons: icons };
})();
