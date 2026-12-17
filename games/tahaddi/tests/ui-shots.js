const { chromium } = require("playwright"); const SD = process.env.SD || "/tmp";
(async () => {
  const b = await chromium.launch(); const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, serviceWorkers: "block" });
  const pg = await ctx.newPage(); const errs = []; pg.on("pageerror", e => errs.push(e.message)); pg.on("console", m => { if (m.type() === "error") errs.push(m.text()); });
  const click = async s => { await pg.click(s); await pg.waitForTimeout(150); }; const shot = n => pg.screenshot({ path: `${SD}/n-${n}.png` });
  await pg.goto("http://localhost:8123/index.html"); await pg.waitForTimeout(800); await shot("1-menu");
  await click('[data-act="newCareer"]'); await pg.fill("#wname", "Tarik"); await shot("2-wiz1");
  await click('[data-act="wnext"]'); await shot("3-club"); await click('[data-act="wclub"][data-id="mancity"]').catch(()=>{});
  const ids = await pg.$$eval('[data-act="wclub"]', e => e[0].dataset.id); await click(`[data-act="wclub"][data-id="${ids}"]`);
  await click("#wgo"); await shot("4-focus");
  await click('[data-act="wstart"]'); await pg.waitForTimeout(400); await shot("5-pre");
  await click('[data-act="play"]'); await pg.waitForTimeout(300); await shot("6-report");
  await click('[data-act="toMarket"]'); await shot("7-market");
  for (const t of ["fin"]) { const s = await pg.$('[data-act="stay"]'); if (s) await s.click(); await click(`[data-act="tab"][data-t="${t}"]`); await shot("8-" + t); }
  console.log("errors", errs); await b.close();
})();
