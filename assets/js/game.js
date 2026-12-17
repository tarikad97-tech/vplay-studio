/* VPLAY — قالب صفحة تفاصيل اللعبة (game.html?id=...)
   يقرأ بيانات اللعبة من games-data.js ويبنيها في قالب موحد،
   ويعرض عدد التحميلات والتقييمات الحقيقية ويتيح للزائر أن يقيّم. */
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
    "@type": game.playUrl ? "WebApplication" : "SoftwareApplication",
    name: game.name,
    description: game.summary,
    applicationCategory: game.category === "game" ? "GameApplication" : "MobileApplication",
    operatingSystem: game.platform,
    inLanguage: "ar",
    author: { "@type": "Organization", name: "VPLAY Studio" }
  };
  if (game.version) ld.softwareVersion = String(game.version).replace(/^V/i, "");
  if (game.playUrl) { ld.operatingSystem = "Any"; ld.url = new URL(game.playUrl, location.href).href; }
  if (game.installUrl) ld.installUrl = new URL(game.installUrl, location.href).href;
  if (game.downloadUrl) ld.downloadUrl = location.origin + game.downloadUrl;
  var ldEl = document.createElement("script");
  ldEl.type = "application/ld+json";
  ldEl.textContent = JSON.stringify(ld);
  document.head.appendChild(ldEl);

  /* ---------- الأجزاء ---------- */
  var cover = game.cover
    ? '<img src="' + e(game.cover) + '" alt="غلاف ' + e(game.name) + '" width="' + game.coverSize[0] + '" height="' + game.coverSize[1] + '" decoding="async">'
    : "";

  var stats = [
    '<div data-stat-downloads hidden><dt>التحميلات</dt><dd></dd></div>',
    '<div data-stat-rating hidden><dt>التقييم</dt><dd></dd></div>',
    game.version ? "<div><dt>الإصدار</dt><dd><bdi>" + e(game.version) + "</bdi></dd></div>" : "",
    game.platform ? "<div><dt>المنصة</dt><dd><bdi>" + e(game.platform) + "</bdi></dd></div>" : "",
    game.size ? "<div><dt>" + (game.playUrl ? "حجم اللعبة" : "حجم الملف") + "</dt><dd><bdi>" + e(game.size) + "</bdi></dd></div>" : ""
  ].join("");

  var downloadBtn = game.installUrl
    ? '<a class="btn-download" href="' + e(game.installUrl) + '">' + U.icons.download + "<span>تنزيل التطبيق</span></a>"
    : game.playUrl
    ? '<a class="btn-download" href="' + e(game.playUrl) + '">' + U.icons.play + "<span>العب الآن</span></a>"
    : game.downloadUrl
    ? '<a class="btn-download" href="' + e(game.downloadUrl) + '" rel="noopener" download>' + U.icons.download +
      "<span>تحميل الآن" + (game.size ? " <bdi>(" + e(game.fileType || "APK") + " · " + e(game.size) + ")</bdi>" : "") + "</span></a>"
    : '<span class="btn-download is-disabled" aria-disabled="true"><span>قريباً</span></span>';

  var playBtn = game.installUrl && game.playUrl
    ? '<a class="btn-secondary" href="' + e(game.playUrl) + '"><span>العب في المتصفح بدون تثبيت</span></a>' : "";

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

  var starButtons = [1, 2, 3, 4, 5].map(function (n) {
    return '<button type="button" class="star-btn" data-stars="' + n + '" aria-pressed="false" aria-label="' + n + ' من 5">' + U.icons.star + "</button>";
  }).join("");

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
        '<div class="gd-actions">' + downloadBtn + playBtn + "</div>" +
        (game.installUrl ? '<p class="game-note">تطبيق يُنزَّل من المتصفح بنقرة واحدة، وتظهر أيقونته على شاشتك الرئيسية وتعمل دون إنترنت.</p>'
          : game.playUrl ? '<p class="game-note">تعمل مباشرة في المتصفح على الهاتف والحاسوب، دون تحميل أو تثبيت.</p>' : "") +
        (game.downloadUrl ? '<p class="game-note">ملف ' + e(game.fileType || "APK") + " رسمي مباشر وليس من متجر تطبيقات، وسيطلب منك Android السماح بالتثبيت من المتصفح.</p>" : "") +
      "</div>" +
      '<div class="gd-cover">' + cover +
        '<span class="stat-chip stat-downloads" data-downloads hidden>' + U.icons.download + "<b></b><span>تحميل</span></span>" +
        '<span class="stat-chip stat-rating" data-rating hidden>' + U.icons.star + "<b></b></span>" +
      "</div>" +
    "</section>" +

    section("عن اللعبة", '<div class="gd-text">' + about + "</div>") +
    section("مميزات اللعبة", '<ul class="check-list">' + features + "</ul>") +
    section("أطوار اللعب", '<div class="mode-grid">' + modes + "</div>") +
    section("صور من داخل اللعبة", '<div class="shots" role="region" aria-label="لقطات من داخل اللعبة" tabindex="0">' + shots + "</div>",
            '<p class="shots-note">لقطات حقيقية من داخل اللعبة.</p>') +
    section("معلومات اللعبة", '<dl class="info-list">' + info + "</dl>") +

    '<section class="gd-section gd-rate" id="rateBox" hidden><h2>قيّم اللعبة</h2>' +
      '<p class="rate-hint">جرّبتها؟ اختر عدد النجوم الذي تستحقه من تجربتك.</p>' +
      '<div class="rate-stars" role="group" aria-label="تقييمك للعبة">' + starButtons + "</div>" +
      '<p class="rate-msg" role="status" aria-live="polite"></p></section>' +

    (game.playUrl && game.notes
      ? '<section class="gd-section gd-install"><h2>' + (game.installUrl ? "قبل التنزيل" : "قبل أن تلعب") + '</h2><ul class="gd-notes">' +
        game.notes.map(function (n) { return "<li>" + e(n) + "</li>"; }).join("") + "</ul></section>" : "") +
    (game.downloadUrl
      ? '<section class="gd-section gd-install"><h2>قبل التثبيت</h2>' +
        "<p>عند فتح الملف قد يطلب Android السماح للمتصفح بتثبيت التطبيقات، فاسمح بذلك مرة واحدة، وأعد إيقاف الخيار بعد انتهاء التثبيت. لمعرفة كيف تفحص أي تطبيق قبل تثبيته، اقرأ " +
        '<a href="articles/app-installation-safety.html">ما الذي يجب الانتباه إليه قبل تثبيت تطبيق أو لعبة؟</a></p></section>' : "") +
    '<div class="gd-bottom">' + downloadBtn +
      '<a class="btn-secondary" href="index.html#apps"><span>كل الألعاب والتطبيقات</span></a></div>';

  /* ---------- الأرقام الحقيقية والتقييم ---------- */
  var rateBox = document.getElementById("rateBox");
  var starBtns = Array.prototype.slice.call(rateBox.querySelectorAll(".star-btn"));
  var msg = rateBox.querySelector(".rate-msg");
  var mine = null;

  function paintStars(n) {
    starBtns.forEach(function (b) {
      var on = Number(b.dataset.stars) <= n;
      b.classList.toggle("is-on", on);
    });
  }

  function showSummary(s) {
    if (s.downloads > 0) {
      var text = U.formatNumber(s.downloads);
      var chip = root.querySelector(".gd-cover [data-downloads]");
      chip.querySelector("b").textContent = text;
      chip.removeAttribute("hidden");
      var st = root.querySelector("[data-stat-downloads]");
      st.querySelector("dd").textContent = text;
      st.removeAttribute("hidden");
    }
    var rc = root.querySelector(".gd-cover [data-rating]");
    var rs = root.querySelector("[data-stat-rating]");
    if (s.rating) {
      rc.querySelector("b").textContent = s.rating.avg;
      rc.removeAttribute("hidden");
      rs.querySelector("dd").textContent = s.rating.avg + " من 5 (" + s.rating.count + ")";
      rs.removeAttribute("hidden");
    }
    mine = s.mine;
    paintStars(mine || 0);
    starBtns.forEach(function (b) { b.setAttribute("aria-pressed", String(Number(b.dataset.stars) === mine)); });
    if (mine) msg.textContent = "تقييمك الحالي: " + mine + " من 5. يمكنك تغييره في أي وقت.";
  }

  U.getStats(game).then(function (s) {
    if (!s) return;                       /* الخادم غير متاح: لا نعرض أرقاماً ولا نموذج تقييم */
    rateBox.removeAttribute("hidden");
    showSummary(s);
  });

  starBtns.forEach(function (b) {
    b.addEventListener("mouseenter", function () { paintStars(Number(b.dataset.stars)); });
    b.addEventListener("mouseleave", function () { paintStars(mine || 0); });
    b.addEventListener("click", function () {
      var n = Number(b.dataset.stars);
      var wasRated = !!mine;
      starBtns.forEach(function (x) { x.disabled = true; });
      msg.textContent = "جارٍ الحفظ...";
      U.sendRating(game, n).then(function (s) {
        starBtns.forEach(function (x) { x.disabled = false; });
        if (!s) { msg.textContent = "تعذّر حفظ التقييم الآن، حاول لاحقاً."; paintStars(mine || 0); return; }
        showSummary(s);
        msg.textContent = wasRated ? "تم تحديث تقييمك. شكراً لك!" : "شكراً لتقييمك!";
      });
    });
  });
})();
