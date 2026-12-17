"use strict";
/* ==========================================================
   studio.js — بطاقة المسيرة على Canvas: صورة PNG أو فيديو قصير
   (الكاميرا والميكروفون اختياريان تماماً ولا يؤثران في اللعب الأساسي)
   ========================================================== */
(function (G) {
  const LG = G.LG, CL = LG.CL, { fm, num, c01 } = LG;
  const W = 1080, H = 1920, DUR = 14;
  const ease = x => 1 - Math.pow(1 - c01(x), 3);

  const loadImg = src => new Promise(res => { const i = new Image(); i.onload = () => res(i); i.onerror = () => res(null); i.src = src; });
  const avURL = c => "data:image/svg+xml;utf8," + encodeURIComponent(LG.UI.avSVG(c.av, "av").replace("<svg ", '<svg width="300" height="300" '));

  async function assets(c) {
    const ids = [...new Set(c.log.map(l => l.cid))].slice(-8);
    const A = { av: await loadImg(avURL(c)), crests: [] };
    for (const id of ids) A.crests.push(await loadImg("assets/crests/" + id + ".svg"));
    return A;
  }

  function draw(g, c, A, t, cam) {
    const font = getComputedStyle(document.body).fontFamily;
    const T = (s, x, y, z, col, al = "center", wt = 800, mw) => {
      g.direction = /[؀-ۿ]/.test(s) ? "rtl" : "ltr";
      g.font = `${wt} ${z}px ${font}`; g.fillStyle = col; g.textAlign = al; g.textBaseline = "middle";
      g.fillText(s, x, y, mw);
    };
    const show = (t0, f) => { const p = ease((t - t0) / .6); if (p <= 0) return; g.save(); g.globalAlpha = p; g.translate(0, (1 - p) * 50); f(p); g.restore(); };
    // الخلفية
    if (cam) {
      const vw = cam.videoWidth, vh = cam.videoHeight;
      g.fillStyle = "#000"; g.fillRect(0, 0, W, H);
      if (vw) { const k = Math.max(W / vw, H / vh); g.save(); g.translate(W, 0); g.scale(-1, 1); g.drawImage(cam, (W - vw * k) / 2, (H - vh * k) / 2, vw * k, vh * k); g.restore(); }
      g.fillStyle = "#060b1ab8"; g.fillRect(0, 0, W, H);
    } else {
      const k = g.createLinearGradient(0, 0, 0, H); k.addColorStop(0, "#1d3a78"); k.addColorStop(.5, "#0a1432"); k.addColorStop(1, "#060b1a");
      g.fillStyle = k; g.fillRect(0, 0, W, H);
      g.strokeStyle = "#ffd24a44"; g.lineWidth = 5; g.strokeRect(70, 140, W - 140, H - 280); g.beginPath(); g.moveTo(70, H / 2); g.lineTo(W - 70, H / 2); g.stroke();
      g.beginPath(); g.arc(W / 2, H / 2, 170, 0, 7); g.stroke();
    }
    g.strokeStyle = "#ffd21a"; g.lineWidth = 8; g.strokeRect(34, 34, W - 68, H - 68);

    const L = LG.legacy(c), tt = LG.totals(c);
    show(0, () => { T("تحدي الأسطورة", W / 2, 130, 78, "#ffd21a", "center", 900); T("ابنِ مسيرتك. اصنع تاريخك.", W / 2, 205, 38, "#d5e6da", "center", 600); });
    show(.5, () => {
      g.save(); g.beginPath(); g.arc(W / 2, 400, 130, 0, 7); g.clip(); g.fillStyle = "#e8ecf3"; g.fillRect(W / 2 - 130, 270, 260, 260);
      if (A.av) g.drawImage(A.av, W / 2 - 130, 270, 260, 260); g.restore();
      g.lineWidth = 8; g.strokeStyle = "#ffd21a"; g.beginPath(); g.arc(W / 2, 400, 134, 0, 7); g.stroke();
      T(c.name, W / 2, 595, 70, "#fff", "center", 900, 900);
      const N = LG.NATS[c.nat]; T(LG.POS[c.pos] + " · " + (N ? N.ar : ""), W / 2, 665, 38, "#93a89a", "center", 700);
    });
    show(1.6, () => { T(L.t, W / 2, 790, 88, "#ffd21a", "center", 900, 960); T("نقاط الإرث " + num(L.p), W / 2, 870, 40, "#fff", "center", 700); });
    const cells = [["الأهداف", num(tt.g)], ["التمريرات", num(tt.a)], ["المباريات", num(tt.ap)], ["أعلى تقييم", c.peak], ["الكرة الذهبية", c.aw.bo], ["الألقاب", tt.titles],
      ["مع المنتخب", c.caps], ["أعلى قيمة", fm(c.pv)], ["صافي الثروة", fm(c.fin.cash)]];
    cells.forEach((cell, i) => show(2.4 + i * .35, () => {
      const x = 90 + (i % 3) * 312, y = 960 + Math.floor(i / 3) * 210;
      g.fillStyle = "#0d1b13e6"; g.strokeStyle = "#1f3a2a"; g.lineWidth = 3; g.beginPath(); g.roundRect(x, y, 290, 185, 26); g.fill(); g.stroke();
      T(String(cell[1]), x + 145, y + 85, 62, "#ffd21a", "center", 900, 260); T(cell[0], x + 145, y + 148, 32, "#a9c4b3", "center", 700, 260);
    }));
    show(6.2, () => {
      T("الطريق إلى 900 هدف", W / 2, 1625, 42, "#fff", "center", 800);
      g.fillStyle = "#ffffff1c"; g.beginPath(); g.roundRect(120, 1665, 840, 34, 17); g.fill();
      g.fillStyle = tt.g >= 900 ? "#ffd21a" : "#2fcf8a"; g.beginPath(); g.roundRect(120, 1665, Math.max(34, 840 * Math.min(1, tt.g / 900) * ease((t - 6.2) / 1.5)), 34, 17); g.fill();
    });
    show(7, () => { A.crests.forEach((im, i) => { if (!im) return; const n = A.crests.length, x = W / 2 + (i - (n - 1) / 2) * 104; g.drawImage(im, x - 42, 1740, 84, 84); }); });
    show(8, () => T(L.g900 ? "⚽ نادي الـ900 هدف" : "اللعب المحترف يبدأ من هنا", W / 2, 1865, 34, "#d5e6da", "center", 700));
  }

  const mk = () => { const cv = document.createElement("canvas"); cv.width = W; cv.height = H; return cv; };

  const Studio = {
    async png(c) {
      const cv = mk(), g = cv.getContext("2d"), A = await assets(c);
      draw(g, c, A, 99, null);
      return await new Promise((res, rej) => cv.toBlob(b => b ? res(b) : rej(new Error("فشل التحويل")), "image/png"));
    },
    async video(c, o = {}) {
      if (!G.MediaRecorder) throw new Error("المتصفح لا يدعم تسجيل الفيديو");
      const cv = mk(), g = cv.getContext("2d"), A = await assets(c);
      const sc = .6667; const rc = document.createElement("canvas"); rc.width = Math.round(W * sc); rc.height = Math.round(H * sc);
      const rg = rc.getContext("2d");
      let stream = null, cam = null;
      if (o.camera) {
        if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) throw new Error("الكاميرا غير متاحة في هذا المتصفح");
        try { stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "user", width: { ideal: 640 }, height: { ideal: 480 } }, audio: { echoCancellation: true, noiseSuppression: true } }); }
        catch (e) { throw new Error("تعذّر الوصول إلى الكاميرا أو الميكروفون (الإذن مرفوض أو غير متوفر)"); }
        cam = document.createElement("video"); cam.muted = true; cam.playsInline = true; cam.srcObject = stream; await cam.play();
      }
      sfxInit(null);
      if (stream && stream.getAudioTracks().length) AC.createMediaStreamSource(stream).connect(dest);   // الميكروفون للتسجيل فقط
      if (AC.state === "suspended") await AC.resume();
      const vs = rc.captureStream(24);
      const ms = new MediaStream([...vs.getVideoTracks(), ...dest.stream.getAudioTracks()]);
      const mt = ["video/mp4;codecs=avc1,mp4a.40.2", "video/webm;codecs=vp9,opus", "video/webm;codecs=vp8,opus", "video/webm"].find(m => MediaRecorder.isTypeSupported(m));
      const rec = new MediaRecorder(ms, { mimeType: mt, videoBitsPerSecond: 2e6, audioBitsPerSecond: 96e3 }), chunks = [];
      rec.ondataavailable = e => e.data.size && chunks.push(e.data);
      const done = new Promise(res => { rec.onstop = res; });
      rec.start(500);
      const t0 = performance.now(); let fan = [0, 2.4, 6.5], fi = 0;
      await new Promise(res => {
        (function loop() {
          const t = (performance.now() - t0) / 1000;
          draw(g, c, A, t, cam); rg.drawImage(cv, 0, 0, rc.width, rc.height);
          if (fi < fan.length && t >= fan[fi]) { if (LG.soundOn) [() => SFX.swoosh(), () => SFX.impact(), () => SFX.fanfare()][fi](); fi++; }
          if (t < DUR) requestAnimationFrame(loop); else res();
        })();
      });
      rec.stop(); await done;
      if (stream) stream.getTracks().forEach(t => t.stop());
      const type = rec.mimeType || mt || "video/webm";
      return { blob: new Blob(chunks, { type }), ext: type.includes("mp4") ? "mp4" : "webm" };
    }
  };
  LG.Studio = Studio;
})(typeof globalThis !== "undefined" ? globalThis : window);
