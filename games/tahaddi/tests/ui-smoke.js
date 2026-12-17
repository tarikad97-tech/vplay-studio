const { chromium } = require("playwright");
(async () => {
  const b = await chromium.launch(); const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  const pg = await ctx.newPage(); const errs = [];
  pg.on("pageerror", e => errs.push("PAGEERR " + e.message)); pg.on("console", m => { if (m.type() === "error") errs.push("CONSOLE " + m.text()); });
  await pg.goto("http://localhost:8123/index.html"); await pg.waitForTimeout(2500);
  await pg.screenshot({ path: "/tmp/claude-0/-home-claude/04e1c29e-c065-53b1-9a46-5d98db74e7aa/scratchpad/s1-menu.png" });
  console.log("errors:", errs);
  await b.close();
})();
