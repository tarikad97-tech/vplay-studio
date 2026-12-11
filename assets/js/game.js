/* VPLAY — قالب صفحة تفاصيل اللعبة (game.html?id=...)
   يقرأ بيانات اللعبة من games-data.js ويبنيها في قالب موحد. */
(function () {
  "use strict";

  var U = window.VPLAY;
  var e = U.esc;
  var root = document.getElementById("gamePage");
  var id = new URLSearchParams(location.search).get("id");
  var game = (window.VPLAY_GAMES || []).filter(function (g) { return g.id === id; })[0];

  function setMeta(selector, value) {
    var el = document.querySelector(selector);
    if (el) el.setAttribute("content", value);
  }

  if (!game) {
    document.title = "اللعبة غير موجودة | VPLAY";
    root.innerHTML =
      '<div class="gd-missing"><h1>لم نجد هذه اللعبة</h1>' +
      "<p>قد يكون الرابط غير صحيح. تصفّح كل منتجاتنا من الصفحة الرئيسية.</p>" +
      '<a class="btn-secondary" href="index.html#apps">كل الألعاب والتطبيقات</a></div>';
    return;
  }

  /* ---------- العنوان والوصف وبيانات SEO ---------- */
  var pageTitle = game.name + " - " + game.label + " " + game.genre + " لأجهزة " + game.platform + " | VPLAY";
  document.title = pageTitle;
  setMeta('meta[name="description"]', game.summary);
  setMeta('meta[property="og:title"]', pageTitle);
  setMeta('meta[property="og:description"]', game.summary);

  var ld = {
    "@context": "https://schema.org",
    "@type": "SoftwareApplication",
    name: game.name,
    description: game.summary,
    applicationCategory: game.category === "game" ? "GameApplication" : "MobileApplication",
    operatingSystem: game.platform,
    softwareVersion: String(game.version || "").replace(/^V/i, ""),
    inLanguage: "ar",
    author: { "@type": "Organization", name: "VPLAY Studio" }
  };
  if (game.downloadUrl) ld.downloadUrl = game.downloadUrl;
  var ldEl = document.createElement("script");
  ldEl.type = "application/ld+json";
  ldEl.textContent = JSON.stringify(ld);
  document.head.appendChild(ldEl);

  /* ---------- الأجزاء ---------- */
  var cover = game.cover
    ? '<img src="' + e(game.cover) + '" alt="غلاف ' + e(game.name) + '" width="' + game.coverSize[0] + '" height="' + game.coverSize[1] + '" decoding="async">'
    : "";
  var ratingChip = game.rating && game.rating.value
    ? '<span class="stat-chip stat-rating">' + U.icons.star + "<b>" + e(game.rating.value) + "</b></span>" : "";

  var stats = [
    '<div data-stat-downloads hidden><dt>التحميلات</dt><dd></dd></div>',
    game.rating && game.rating.value
      ? "<div><dt>التقييم</dt><dd>" + e(game.rating.value) + (game.rating.count ? " (" + e(game.rating.count) + ")" : "") + "</dd></div>" : "",
    game.version ? "<div><dt>الإصدار</dt><dd><bdi>" + e(game.version) + "</bdi></dd></div>" : "",
    game.platform ? "<div><dt>المنصة</dt><dd><bdi>" + e(game.platform) + "</bdi></dd></div>" : "",
    game.size ? "<div><dt>حجم الملف</dt><dd><bdi>" + e(game.size) + "</bdi></dd></div>" : ""
  ].join("");

  var downloadBtn = game.downloadUrl
    ? '<a class="btn-download" href="' + e(game.downloadUrl) + '" rel="noopener" download>' + U.icons.download +
      "<span>تحميل الآن" + (game.size ? " <bdi>(" + e(game.fileType || "APK") + " · " + e(game.size) + ")</bdi>" : "") + "</span></a>"
    : '<span class="btn-download is-disabled" aria-disabled="true"><span>قريباً</span></span>';
  var releaseBtn = game.releaseUrl
    ? '<a class="btn-secondary" href="' + e(game.releaseUrl) + '" target="_blank" rel="noopener"><span>تفاصيل الإصدار على GitHub</span></a>' : "";

  var about = (game.description || []).map(function (t) { return "<p>" + e(t) + "</p>"; }).join("");
  var features = (game.features || []).map(function (t) { return "<li>" + U.icons.check + "<span>" + e(t) + "</span></li>"; }).join("");
  var modes = (game.modes || []).map(function (m) {
    return '<div class="mode-card"><h3>' + e(m.title) + "</h3><p>" + e(m.text) + "</p></div>";
  }).join("");
  var shots = (game.screenshots || []).map(function (s) {
    var size = game.screenshotSize || [585, 1266];
    return '<figure><img src="' + e(s.src) + '" alt="' + e(s.alt) + '" width="' + size[0] + '" height="' + size[1] + '" loading="lazy" decoding="async"></figure>';
  }).join("");
  var info = (game.info || []).map(function (r) { return "<div><dt>" + e(r[0]) + "</dt><dd><bdi>" + e(r[1]) + "</bdi></dd></div>"; }).join("");

  function section(title, html, extra) {
    return html ? '<section class="gd-section"><h2>' + title + "</h2>" + html + (extra || "") + "</section>" : "";
  }

  root.innerHTML =
    '<nav aria-label="مسار التنقل"><ol class="breadcrumb">' +
      '<li><a href="index.html">الرئيسية</a></li>' +
      '<li><a href="index.html#apps">التطبيقات والألعاب</a></li>' +
      '<li><span aria-current="page">' + e(game.name) + "</span></li></ol></nav>" +

    '<section class="gd-hero">' +
      '<div class="gd-info">' +
        '<div class="gd-head">' +
          (game.icon ? '<img class="gd-icon" src="' + e(game.icon) + '" alt="شعار ' + e(game.name) + '" width="96" height="96" decoding="async">' : "") +
          "<div><h1>" + e(game.name) + "</h1>" +
          '<p class="game-sub">' + [game.label, game.genre, game.platform, game.version].filter(Boolean)
            .map(function (t) { return "<span>" + e(t) + "</span>"; }).join("") + "</p></div>" +
        "</div>" +
        (game.tagline ? '<p class="gd-tagline">' + e(game.tagline) + "</p>" : "") +
        '<dl class="gd-stats">' + stats + "</dl>" +
        '<div class="gd-actions">' + downloadBtn + releaseBtn + "</div>" +
        (game.downloadUrl ? '<p class="game-note">ملف ' + e(game.fileType || "APK") + " رسمي مباشر وليس من متجر تطبيقات، وسيطلب منك Android السماح بالتثبيت من المتصفح.</p>" : "") +
      "</div>" +
      '<div class="gd-cover">' + cover +
        '<span class="stat-chip stat-downloads" data-downloads hidden>' + U.icons.download + "<b></b><span>تحميل</span></span>" + ratingChip +
      "</div>" +
    "</section>" +

    section("عن اللعبة", '<div class="gd-text">' + about + "</div>") +
    section("مميزات اللعبة", '<ul class="check-list">' + features + "</ul>") +
    section("أطوار اللعب", '<div class="mode-grid">' + modes + "</div>") +
    section("صور من داخل اللعبة", '<div class="shots" role="region" aria-label="لقطات من داخل اللعبة" tabindex="0">' + shots + "</div>",
            '<p class="shots-note">لقطات حقيقية من داخل اللعبة.</p>') +
    section("معلومات اللعبة", '<dl class="info-list">' + info + "</dl>") +
    (game.downloadUrl
      ? '<section class="gd-section gd-install"><h2>قبل التثبيت</h2>' +
        "<p>هذا الملف رسمي من مستودعنا على GitHub. عند فتحه قد يطلب Android السماح للمتصفح بتثبيت التطبيقات، فاسمح بذلك مرة واحدة، وأعد إيقاف الخيار بعد انتهاء التثبيت. لمعرفة كيف تفحص أي تطبيق قبل تثبيته، اقرأ " +
        '<a href="articles/app-installation-safety.html">ما الذي يجب الانتباه إليه قبل تثبيت تطبيق أو لعبة؟</a></p></section>' : "") +
    '<div class="gd-bottom">' + downloadBtn +
      '<a class="btn-secondary" href="index.html#apps"><span>كل الألعاب والتطبيقات</span></a></div>';

  /* عدد التحميلات الحقيقي: يظهر فقط عند نجاح الاستعلام */
  U.getDownloadCount(game).then(function (n) {
    if (!n) return;
    var text = U.formatNumber(n);
    var chip = root.querySelector("[data-downloads]");
    chip.querySelector("b").textContent = text;
    chip.removeAttribute("hidden");
    var stat = root.querySelector("[data-stat-downloads]");
    stat.querySelector("dd").textContent = text;
    stat.removeAttribute("hidden");
  });
})();
