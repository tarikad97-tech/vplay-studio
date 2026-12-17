/* VPLAY — عرض بطاقات الألعاب والتطبيقات + البحث والتصفية
   البيانات في games-data.js والأدوات المشتركة في game-utils.js */
(function () {
  "use strict";

  var U = window.VPLAY;
  var products = window.VPLAY_GAMES || [];

  var grid = document.getElementById("productsGrid");
  var search = document.getElementById("searchInput");
  var count = document.getElementById("productCount");
  var filters = document.querySelectorAll(".filter");
  var activeFilter = "all";

  function detailsUrl(p) { return "game.html?id=" + encodeURIComponent(p.id); }

  function card(p) {
    var e = U.esc;
    var cover = p.cover
      ? '<img src="' + e(p.cover) + '" alt="غلاف ' + e(p.name) + '" width="' + (p.coverSize ? p.coverSize[0] : 1200) + '" height="' + (p.coverSize ? p.coverSize[1] : 750) + '" loading="lazy" decoding="async">'
      : '<span class="game-cover-fallback" aria-hidden="true">' + e(p.name.charAt(0)) + "</span>";
    var sub = [p.label, p.genre, p.platform, p.version].filter(Boolean)
      .map(function (t) { return "<span>" + e(t) + "</span>"; }).join("");
    var action = p.installUrl
      ? '<a class="btn-download" href="' + e(p.installUrl) + '">' + U.icons.download + "<span>تنزيل التطبيق</span></a>"
      : p.playUrl
      ? '<a class="btn-download" href="' + e(p.playUrl) + '">' + U.icons.play + "<span>العب الآن</span></a>"
      : p.downloadUrl
      ? '<a class="btn-download" href="' + e(p.downloadUrl) + '" rel="noopener" download>' + U.icons.download + "<span>تحميل الآن</span></a>"
      : '<span class="btn-download is-disabled" aria-disabled="true"><span>قريباً</span></span>';
    var note = p.installUrl
      ? '<small class="game-note">تطبيق يُنزَّل من المتصفح' + (p.size ? " · <bdi>" + e(p.size) + "</bdi>" : "") + "</small>"
      : p.playUrl
      ? '<small class="game-note">تعمل في المتصفح بلا تحميل' + (p.size ? " · <bdi>" + e(p.size) + "</bdi>" : "") + "</small>"
      : p.downloadUrl
      ? '<small class="game-note">ملف ' + e(p.fileType || "APK") + " رسمي مباشر" + (p.size ? " · <bdi>" + e(p.size) + "</bdi>" : "") + "</small>" : "";

    return '<article class="game-card" data-id="' + e(p.id) + '">' +
      '<a class="game-cover" href="' + detailsUrl(p) + '" aria-label="تفاصيل ' + e(p.name) + '">' + cover +
        '<span class="stat-chip stat-downloads" data-downloads hidden>' + U.icons.download + "<b></b><span>تحميل</span></span>" +
        '<span class="stat-chip stat-rating" data-rating hidden>' + U.icons.star + "<b></b></span>" +
      "</a>" +
      '<div class="game-body">' +
        '<h3><a href="' + detailsUrl(p) + '">' + e(p.name) + "</a></h3>" +
        '<p class="game-sub">' + sub + "</p>" +
        '<p class="game-desc">' + e(p.summary || "") + "</p>" +
        '<div class="game-actions">' + action +
          '<a class="btn-secondary" href="' + detailsUrl(p) + '">' + U.icons.book + "<span>اقرأ عن اللعبة</span></a>" +
        "</div>" + note +
      "</div></article>";
  }

  function render() {
    var query = search.value.trim().toLowerCase();
    var visible = products.filter(function (p) {
      var okFilter = activeFilter === "all" || p.category === activeFilter;
      var okSearch = (p.name + " " + (p.summary || "") + " " + (p.genre || "")).toLowerCase().indexOf(query) !== -1;
      return okFilter && okSearch;
    });

    count.textContent = visible.length + " منتج";

    if (!visible.length) {
      grid.innerHTML = '<div class="empty">لا توجد منتجات تطابق بحثك حالياً.</div>';
      return;
    }

    grid.innerHTML = visible.map(card).join("");

    /* أرقام حقيقية من زوار الموقع: لا يظهر شيء حتى تتوفر */
    visible.forEach(function (p) {
      U.getStats(p).then(function (s) {
        if (!s) return;
        var card = grid.querySelector('.game-card[data-id="' + p.id + '"]');
        if (!card) return;
        if (s.downloads > 0) {
          var d = card.querySelector("[data-downloads]");
          d.querySelector("b").textContent = U.formatNumber(s.downloads);
          d.removeAttribute("hidden");
        }
        if (s.rating) {
          var r = card.querySelector("[data-rating]");
          r.querySelector("b").textContent = s.rating.avg;
          r.setAttribute("title", s.rating.count + " تقييم");
          r.removeAttribute("hidden");
        }
      });
    });
  }

  search.addEventListener("input", render);
  filters.forEach(function (button) {
    button.addEventListener("click", function () {
      activeFilter = button.dataset.filter;
      filters.forEach(function (item) { item.classList.toggle("active", item === button); });
      render();
    });
  });

  render();
})();
