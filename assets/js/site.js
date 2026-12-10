/* VPLAY — site.js : قائمة الهاتف + السلايدر + السنة (يعمل في كل الصفحات) */
(function () {
  "use strict";

  /* ---------- السنة في التذييل ---------- */
  var year = document.getElementById("year");
  if (year) year.textContent = new Date().getFullYear();

  /* ---------- قائمة الهاتف ---------- */
  var header = document.getElementById("siteHeader");
  var toggle = header && header.querySelector(".nav-toggle");
  var nav = document.getElementById("siteNav");

  if (header && toggle && nav) {
    var setOpen = function (open) {
      header.classList.toggle("open", open);
      toggle.setAttribute("aria-expanded", String(open));
      toggle.setAttribute("aria-label", open ? "إغلاق القائمة" : "فتح القائمة");
    };
    var isOpen = function () { return header.classList.contains("open"); };

    toggle.addEventListener("click", function () { setOpen(!isOpen()); });
    nav.addEventListener("click", function (e) { if (e.target.closest("a")) setOpen(false); });
    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape" && isOpen()) { setOpen(false); toggle.focus(); }
    });
    document.addEventListener("click", function (e) {
      if (isOpen() && !header.contains(e.target)) setOpen(false);
    });
    window.matchMedia("(min-width: 900px)").addEventListener("change", function (e) {
      if (e.matches) setOpen(false);
    });
  }

  /* ---------- السلايدر (في الصفحة الرئيسية فقط) ---------- */
  var slider = document.querySelector("[data-slider]");
  if (!slider) return;

  var INTERVAL = 6500; // مدة بقاء كل شريحة بالمللي ثانية (6.5 ثانية)
  var slides = Array.prototype.slice.call(slider.querySelectorAll(".slide"));
  var live = slider.querySelector(".slides");
  var dotsBox = slider.querySelector(".slider-dots");
  var prevBtn = slider.querySelector(".slider-prev");
  var nextBtn = slider.querySelector(".slider-next");
  var pauseBtn = slider.querySelector(".slider-pause");
  var reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  var index = 0, timer = null, leaveTimer = null;
  var userPaused = reduced, hoverPaused = false;

  /* النقاط تُبنى تلقائياً حسب عدد الشرائح */
  var dots = slides.map(function (_, i) {
    var b = document.createElement("button");
    b.type = "button";
    b.className = "dot";
    b.setAttribute("aria-label", "الانتقال إلى الشريحة " + (i + 1) + " من " + slides.length);
    b.addEventListener("click", function () { go(i, i > index ? 1 : -1, true); });
    dotsBox.appendChild(b);
    return b;
  });

  function schedule() {
    clearTimeout(timer);
    if (userPaused || hoverPaused || document.hidden || slides.length < 2) return;
    timer = setTimeout(function () { go(index + 1, 1, false); }, INTERVAL);
  }

  function go(n, dir, manual) {
    var next = (n + slides.length) % slides.length;
    if (next === index) { schedule(); return; }
    live.setAttribute("aria-live", manual || userPaused ? "polite" : "off");
    slider.style.setProperty("--dir", dir);

    var old = slides[index];
    clearTimeout(leaveTimer);
    slides.forEach(function (s) { s.classList.remove("is-leaving"); });
    old.classList.remove("is-active");
    old.classList.add("is-leaving");
    leaveTimer = setTimeout(function () { old.classList.remove("is-leaving"); }, 650);

    index = next;
    slides[index].classList.add("is-active");
    dots.forEach(function (d, i) { d.setAttribute("aria-current", String(i === index)); });
    schedule();
  }

  function updatePause() {
    pauseBtn.classList.toggle("is-paused", userPaused);
    pauseBtn.setAttribute("aria-label", userPaused ? "تشغيل التبديل التلقائي" : "إيقاف التبديل التلقائي");
    live.setAttribute("aria-live", userPaused ? "polite" : "off");
  }

  /* RTL: السهم الأيمن = السابق، السهم الأيسر = التالي */
  prevBtn.addEventListener("click", function () { go(index - 1, -1, true); });
  nextBtn.addEventListener("click", function () { go(index + 1, 1, true); });
  pauseBtn.addEventListener("click", function () { userPaused = !userPaused; updatePause(); schedule(); });

  slider.addEventListener("keydown", function (e) {
    if (e.key === "ArrowLeft") { go(index + 1, 1, true); }
    else if (e.key === "ArrowRight") { go(index - 1, -1, true); }
  });

  /* إيقاف مؤقت أثناء مرور الماوس أو التنقل بلوحة المفاتيح */
  slider.addEventListener("pointerenter", function (e) {
    if (e.pointerType === "mouse") { hoverPaused = true; clearTimeout(timer); }
  });
  slider.addEventListener("pointerleave", function (e) {
    if (e.pointerType === "mouse") { hoverPaused = false; schedule(); }
  });
  slider.addEventListener("focusin", function (e) {
    if (e.target.matches(":focus-visible")) { hoverPaused = true; clearTimeout(timer); }
  });
  slider.addEventListener("focusout", function () { hoverPaused = false; schedule(); });
  document.addEventListener("visibilitychange", schedule);

  /* السحب باللمس: السحب لليمين = التالي (اتجاه RTL) */
  var sx = 0, sy = 0;
  live.addEventListener("touchstart", function (e) {
    sx = e.touches[0].clientX; sy = e.touches[0].clientY; clearTimeout(timer);
  }, { passive: true });
  live.addEventListener("touchend", function (e) {
    var dx = e.changedTouches[0].clientX - sx;
    var dy = e.changedTouches[0].clientY - sy;
    if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.3) {
      go(index + (dx > 0 ? 1 : -1), dx > 0 ? 1 : -1, true);
    } else { schedule(); }
  }, { passive: true });

  slides.forEach(function (s, i) { s.setAttribute("aria-label", (i + 1) + " من " + slides.length); });
  dots.forEach(function (d, i) { d.setAttribute("aria-current", String(i === 0)); });
  updatePause();
  schedule();
})();
