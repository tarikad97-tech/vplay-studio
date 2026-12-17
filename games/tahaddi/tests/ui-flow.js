const { chromium } = require("playwright");
const SD = process.env.SD || "/tmp";
(async () => {
  const b = await chromium.launch(); const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, acceptDownloads: true });
  const pg = await ctx.newPage(); const errs = [];
  pg.on("pageerror", e => errs.push("PAGEERR " + e.message)); pg.on("console", m => { if (m.type() === "error") errs.push("CONSOLE " + m.text()); });
  const shot = n => pg.screenshot({ path: `${SD}/${n}.png` });
  const click = async s => { await pg.click(s); await pg.waitForTimeout(120); };
  await pg.goto("http://localhost:8123/index.html"); await pg.waitForTimeout(800);
  await click('[data-act="newCareer"]');
  await pg.fill("#wname", "ياسين تجريبي"); await click('[data-act="wpos"][data-k="FW"]');
  await pg.fill("#wname", "ياسين تجريبي");
  await shot("f1-wiz1");
  await click('[data-act="wnext"]'); await shot("f2-club");
  await pg.fill("#wq", "ريال"); await pg.waitForTimeout(150);
  await click('[data-act="wclub"][data-id="real"]'); await shot("f2b-club-sel");
  await click("#wgo"); await shot("f3-focus");
  await click('[data-act="wstart"]'); await pg.waitForTimeout(400); await shot("f4-pre");
  await click('[data-act="play"]'); await pg.waitForTimeout(300); await shot("f5-report");
  await pg.evaluate(() => window.scrollTo(0, 99999)); await shot("f5b-report-bottom");
  await click('[data-act="toMarket"]'); await shot("f6-market");
  // مفاوضة إن وجد عرض
  const neg = await pg.$('[data-act="neg"]');
  if (neg) { await neg.click(); await pg.waitForTimeout(200); await shot("f7-neg"); await click('[data-act="nstep"][data-f="wage"][data-d="1"]'); await click('[data-act="nsend"]'); await shot("f7b-neg-result"); await click('[data-act="nclose"]'); }
  const stay = await pg.$('[data-act="stay"]');
  if (stay) await stay.click(); else { const s = await pg.$('[data-act="sign"]'); await s.click(); await click('[data-act="doSign"]'); }
  await pg.waitForTimeout(300);
  for (const t of ["player", "stats", "fin", "hist"]) { await click(`[data-act="tab"][data-t="${t}"]`); await shot("f8-" + t); }
  await click('[data-act="tab"][data-t="home"]');
  // محاكاة سريعة عدة مرات حتى الاعتزال
  let guard = 0;
  while (guard++ < 300) {
    if (await pg.$('[data-act="png"]')) break;
    if (await pg.$('[data-act="quick"]')) { await click('[data-act="quick"]'); continue; }
    if (await pg.$('[data-act="toMarket"]')) { await click('[data-act="toMarket"]'); continue; }
    if (await pg.$('[data-act="doRetire"]')) { await click('[data-act="doRetire"]'); continue; }
    const rt = await pg.$('[data-act="retire"]');
    if (await pg.$('[data-act="stay"]')) { if (rt && (await pg.evaluate(() => LG.UI.U.c.age)) >= 38) { await rt.click(); continue; } await click('[data-act="stay"]'); continue; }
    if (await pg.$('[data-act="sign"]')) { await click('[data-act="sign"]'); await click('[data-act="doSign"]'); continue; }
    if (await pg.$('[data-act="declineAll"]')) { await click('[data-act="declineAll"]'); continue; }
    if (rt) { await rt.click(); continue; }
    await pg.waitForTimeout(150);
  }
  await pg.waitForTimeout(500); await shot("f9-final");
  console.log("final screen:", !!(await pg.$('[data-act="png"]')));
  const dl = pg.waitForEvent("download"); await click('[data-act="png"]'); const d = await dl; console.log("png:", d.suggestedFilename());
  await pg.evaluate(() => window.scrollTo(0, 0)); 
  console.log("saved careers:", await pg.evaluate(async () => (await LG.Store.list()).length), "errors:", errs);
  await b.close();
})();
